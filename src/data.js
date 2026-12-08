import { createClient } from '@supabase/supabase-js'

export const columns = {
  airport: 'airport_code,airport_name,city,state,country',
  market: 'market_id,airport_a,airport_b,market_type,market_status,notes',
  reporting_quarter: 'quarter_id,year,quarter_number,start_date,end_date',
  airline: 'carrier_code,airline_name,carrier_type',
  route_quarter_metric: 'route_quarter_metric_id,market_id,quarter_id,average_fare,db1b_sampled_passengers,t100_passengers,available_seats,estimated_load_factor,active_carrier_count,average_incumbent_fare',
  carrier_route_quarter_metric: 'carrier_metric_id,route_quarter_metric_id,carrier_code,average_fare,db1b_sampled_passengers,t100_departures,t100_passengers,available_seats,estimated_load_factor,service_status',
  competition_event: 'competition_event_id,carrier_metric_id,exit_definition,prior_quarter_departures,classification_status',
  workbench_user: 'user_id,name,email,role,active_status',
  market_review: 'market_review_id,market_id,analyst_id,title,created_date,status,analyst_summary,period_start,period_end',
  review_evidence: 'review_evidence_id,market_review_id,carrier_metric_id,evidence_note,highlighted_measure,flagged_status',
  recommendation: 'recommendation_id,market_review_id,analyst_id,recommendation_type,rationale,created_date',
  review_decision: 'review_decision_id,market_review_id,reviewer_id,decision,decision_date,reviewer_comments',
}

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env
const schema = 'airline_market_workbench'

export const supabase = url && key ? createClient(url, key, {
  db: { schema },
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
}) : null

export function sessionRole(session) {
  try {
    const segment = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { role } = JSON.parse(atob(segment))
    return { airline_admin: 'admin', airline_analyst: 'analyst', airline_reviewer: 'reviewer' }[role]
  } catch {
    return undefined
  }
}

async function readTable(table, signal) {
  const id = columns[table].split(',')[0]
  const records = []
  let offset = 0
  let expectedTotal
  while (true) {
    const { data, error, count } = await supabase.from(table)
      .select(columns[table], { count: offset === 0 ? 'exact' : undefined })
      .order(id).range(offset, offset + 999).abortSignal(signal)
    if (error?.code === 'PGRST106') {
      throw new Error(`Supabase Data API does not expose the ${schema} schema. Ask a Supabase project administrator to add it to Exposed schemas in the Data API settings, then retry loading data.`)
    }
    if (error) throw new Error(`${table}: ${error.message}`)
    expectedTotal ??= count
    records.push(...data)
    if (!data.length || (expectedTotal != null && records.length >= expectedTotal)) return records
    offset += data.length
  }
}

export async function loadData(signal) {
  return Object.fromEntries(await Promise.all(Object.keys(columns).map(async table => [table, await readTable(table, signal)])))
}

export async function write(table, values, id, conditions = {}) {
  const primary = columns[table].split(',')[0]
  let query = id == null ? supabase.from(table).insert(values) : supabase.from(table).update(values).eq(primary, id)
  for (const [column, value] of Object.entries(conditions)) query = query.eq(column, value)
  const { data, error } = await query.select(primary)
  if (error) {
    if (error.code === '23505' && table === 'review_evidence') {
      throw new Error('This carrier-quarter metric is already attached to the review. Refresh the workbench and edit the existing evidence.')
    }
    throw new Error(error.message)
  }
  if (!data?.length) throw new Error('No record was saved. Refresh to check whether another user changed it.')
  return data[0][primary]
}

export function model(data) {
  const index = table => new Map(data[table].map(row => [String(row[columns[table].split(',')[0]]), row]))
  const by = (table, key) => data[table].reduce((map, row) => {
    const id = String(row[key])
    if (!map.has(id)) map.set(id, [])
    map.get(id).push(row)
    return map
  }, new Map())
  const airports = index('airport'), markets = index('market'), airlines = index('airline')
  const quarterIndex = index('reporting_quarter'), routeMetrics = index('route_quarter_metric')
  return {
    ...data, airports, markets, airlines, quarterIndex, routeMetrics,
    people: index('workbench_user'), reviews: index('market_review'), carrierMetrics: index('carrier_route_quarter_metric'),
    quarters: [...data.reporting_quarter].sort((a, b) => b.year - a.year || b.quarter_number - a.quarter_number),
    carriersByRouteMetric: by('carrier_route_quarter_metric', 'route_quarter_metric_id'),
    eventsByCarrier: by('competition_event', 'carrier_metric_id'),
    evidenceByReview: by('review_evidence', 'market_review_id'),
    recommendationsByReview: by('recommendation', 'market_review_id'),
    decisionsByReview: by('review_decision', 'market_review_id'),
  }
}
