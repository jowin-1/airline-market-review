import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ClipboardList, Clock3, Plane, Route, Search } from 'lucide-react'
import { Badge, Empty, Field, Filter, Heading, Panel, Table, Trends } from './ui'
import { date, eventStatuses, fare, label, num, percent, quarter, route, routeCities, same, serviceStatuses, statuses, decisionOptions } from './format'

export function marketOptions(d) {
  return [...d.market].sort((a, b) => route(a).localeCompare(route(b))).map(m => [m.market_id, `${route(m)} · ${routeCities(d, m)}`])
}
export const quarterOptions = d => d.quarters.map(q => [q.quarter_id, quarter(q)])
export const peopleOptions = people => [...people].sort((a, b) => a.name.localeCompare(b.name)).map(p => [p.user_id, `${p.name} · ${p.email}`])
const recent = (a, b, dateKey, idKey) => b[dateKey].localeCompare(a[dateKey]) || String(b[idKey]).localeCompare(String(a[idKey]), undefined, { numeric: true })

function ReviewTable({ d, reviews }) {
  const latestDecision = row => [...(d.decisionsByReview.get(String(row.market_review_id)) || [])].sort((a, b) => recent(a, b, 'decision_date', 'review_decision_id'))[0]
  return <Table rows={reviews.map(row => ({ ...row, key: row.market_review_id }))} columns={[
    { key: 'title', title: 'Review', sort: row => row.title, render: row => <a className="table-link" href={`#/reviews/${row.market_review_id}`}>{row.title}</a> },
    { key: 'route', title: 'Route', sort: row => route(d.markets.get(String(row.market_id))), render: row => route(d.markets.get(String(row.market_id))) },
    { key: 'analyst', title: 'Analyst', sort: row => d.people.get(String(row.analyst_id))?.name, render: row => d.people.get(String(row.analyst_id))?.name || '—' },
    { key: 'date', title: 'Created', sort: row => row.created_date, render: row => date(row.created_date) },
    { key: 'status', title: 'Status', sort: row => row.status, render: row => <Badge value={row.status}/> },
    { key: 'decision', title: 'Latest decision', render: row => <Badge value={latestDecision(row)?.decision}/> },
  ]}/>
}

export function Dashboard({ d }) {
  const [period, setPeriod] = useState(d.quarters[0]?.quarter_id ?? '')
  const selected = d.quarterIndex.get(String(period))
  const counts = [
    ['Route markets', d.market.length, Route, '#/markets'],
    ['Airlines', d.airline.length, Plane, '#/markets'],
    ['Market reviews', d.market_review.length, ClipboardList, '#/reviews'],
    ['Awaiting decision', d.market_review.filter(r => r.status === 'submitted').length, Clock3, '#/reviews?status=submitted'],
  ]
  const decisions = [...d.review_decision].sort((a, b) => recent(a, b, 'decision_date', 'review_decision_id')).slice(0, 5)
  return <>
    <Heading eyebrow="Market intelligence" title="Dashboard" action={<Filter title="Reporting quarter" value={period} onChange={setPeriod} options={quarterOptions(d)} all={d.quarters.length ? null : 'No reporting quarters'}/>}>Monitor route performance and track market reviews through decision.</Heading>
    <div className="stats">{counts.map(([title, value, Icon, href]) => <a className="stat" href={href} key={title}><span className="stat-icon"><Icon size={21}/></span><ArrowRight className="stat-arrow" size={17}/><span>{title}</span><strong>{num(value)}</strong></a>)}</div>
    <Panel title="Quarterly market trends" description={selected ? `Through ${quarter(selected)} · ${date(selected.start_date)} to ${date(selected.end_date)}. Fares are unweighted averages across reporting markets. Counts are sums of reported values.` : 'No reporting quarters are available.'}><Trends d={d} endQuarter={period}/></Panel>
    <div className="two-panels">
      <Panel title="Reviews by status" description="All review periods"><ul className="breakdown">{statuses.map(status => <li key={status}><a href={`#/reviews?status=${status}`}><Badge value={status}/></a><strong>{num(d.market_review.filter(row => row.status === status).length)}</strong></li>)}</ul></Panel>
      <Panel title="Competition events" description={selected ? `Classification in ${quarter(selected)}` : 'No reporting quarter selected'}><ul className="breakdown">{eventStatuses.map(status => <li key={status}><a href={`#/markets?quarter=${period}&competition=${status}`}><Badge value={status}/></a><strong>{selected ? num(d.competition_event.filter(event => {
        const carrier = d.carrierMetrics.get(String(event.carrier_metric_id))
        return event.classification_status === status && same(d.routeMetrics.get(String(carrier?.route_quarter_metric_id))?.quarter_id, period)
      }).length) : '—'}</strong></li>)}</ul></Panel>
    </div>
    <Panel title="Recent reviews" action={<a className="button secondary" href="#/reviews">Review queue <ArrowRight size={16}/></a>}><ReviewTable d={d} reviews={[...d.market_review].sort((a,b) => recent(a,b,'created_date','market_review_id')).slice(0, 5)}/></Panel>
    <Panel title="Recent decisions">{decisions.length ? <ul className="breakdown">{decisions.map(row => <li key={row.review_decision_id}><div><a className="table-link" href={`#/reviews/${row.market_review_id}`}>{d.reviews.get(String(row.market_review_id))?.title || 'Review'}</a><small>{date(row.decision_date)} · {d.people.get(String(row.reviewer_id))?.name || '—'}</small></div><Badge value={row.decision}/></li>)}</ul> : <Empty>No decisions have been recorded.</Empty>}</Panel>
  </>
}

const numericCol = (key, title, source, format = num) => ({ key: source + key, title, sort: row => row[source]?.[key] == null ? null : Number(row[source][key]), render: row => format(row[source]?.[key]) })
export function performanceRows(d) {
  return d.route_quarter_metric.flatMap(metric => {
    const carriers = d.carriersByRouteMetric.get(String(metric.route_quarter_metric_id)) || [null]
    return carriers.map(carrier => ({
      key: carrier ? `carrier-${carrier.carrier_metric_id}` : `route-${metric.route_quarter_metric_id}`, metric, carrier,
      market: d.markets.get(String(metric.market_id)), q: d.quarterIndex.get(String(metric.quarter_id)),
      events: d.eventsByCarrier.get(String(carrier?.carrier_metric_id)) || [],
    }))
  })
}

export function PerformanceTable({ d, rows, showRoute = true }) {
  return <Table rows={rows} columns={[
    ...(showRoute ? [{ key: 'route', title: 'Route', sort: row => route(row.market), render: row => <div className="route-cell"><a className="table-link" href={`#/markets/${row.market.market_id}`}>{route(row.market)}</a><small>{routeCities(d, row.market)}</small></div> }] : []),
    { key: 'quarter', title: 'Quarter', sort: row => row.q?.start_date, render: row => quarter(row.q) },
    { key: 'carrier', title: 'Carrier', sort: row => row.carrier?.carrier_code, render: row => row.carrier ? <div className="route-cell"><strong>{row.carrier.carrier_code}</strong><small>{d.airlines.get(row.carrier.carrier_code)?.airline_name || '—'}</small></div> : '—' },
    numericCol('average_fare', 'Market fare (USD)', 'metric', fare),
    numericCol('average_fare', 'Carrier fare (USD)', 'carrier', fare),
    numericCol('average_incumbent_fare', 'Incumbent fare (USD)', 'metric', fare),
    numericCol('db1b_sampled_passengers', 'Carrier DB1B sample', 'carrier'),
    numericCol('t100_passengers', 'Carrier T-100 passengers', 'carrier'),
    numericCol('t100_departures', 'Carrier T-100 departures', 'carrier'),
    numericCol('available_seats', 'Carrier seats', 'carrier'),
    numericCol('estimated_load_factor', 'Carrier load factor', 'carrier', percent),
    numericCol('active_carrier_count', 'Active carrier count', 'metric'),
    { key: 'service', title: 'Service', sort: row => row.carrier?.service_status, render: row => <Badge value={row.carrier?.service_status}/> },
    { key: 'events', title: 'Competition events', render: row => row.events.length ? row.events.map(e => <div className="event" key={e.competition_event_id}><Badge value={e.classification_status}/><small>{label(e.exit_definition)} · {num(e.prior_quarter_departures)} prior departures</small></div>) : '—' },
    numericCol('db1b_sampled_passengers', 'Market DB1B sample', 'metric'),
    numericCol('t100_passengers', 'Market T-100 passengers', 'metric'),
    numericCol('available_seats', 'Market seats', 'metric'),
    numericCol('estimated_load_factor', 'Market load factor', 'metric', percent),
  ]}/>
}

export function Explorer({ d, id, params }) {
  const [search, setSearch] = useState('')
  const [market, setMarket] = useState(id || '')
  const [period, setPeriod] = useState(params.get('quarter') || (id ? '' : String(d.quarters[0]?.quarter_id ?? '')))
  const [carrier, setCarrier] = useState('')
  const [service, setService] = useState('')
  const [competition, setCompetition] = useState(params.get('competition') || '')
  const selected = id && d.markets.get(id)
  const rows = useMemo(() => performanceRows(d), [d])
  const query = search.trim().toLowerCase()
  const filtered = rows.filter(row => (!market || same(row.metric.market_id, market))
    && (!period || same(row.metric.quarter_id, period)) && (!carrier || row.carrier?.carrier_code === carrier)
    && (!service || row.carrier?.service_status === service) && (!competition || row.events.some(event => event.classification_status === competition))
    && (!query || `${route(row.market)} ${row.market?.airport_a} ${row.market?.airport_b} ${routeCities(d, row.market)} ${d.airports.get(row.market?.airport_a)?.airport_name || ''} ${d.airports.get(row.market?.airport_b)?.airport_name || ''} ${row.carrier?.carrier_code || ''} ${d.airlines.get(row.carrier?.carrier_code)?.airline_name || ''}`.toLowerCase().includes(query)))
    .sort((a,b) => (b.q?.start_date || '').localeCompare(a.q?.start_date || '') || route(a.market).localeCompare(route(b.market)))
  if (id && !selected) return <><Heading title="Market unavailable"/><Empty>This route could not be found.</Empty></>
  return <>
    {selected && <a className="back" href="#/markets"><ArrowLeft size={16}/> Market Explorer</a>}
    <Heading eyebrow="Route intelligence" title={selected ? route(selected) : 'Market Explorer'}>{selected ? routeCities(d, selected) : 'Compare fare, traffic, capacity, and competition across airport-pair markets.'}</Heading>
    {selected && <><Panel title="Market overview"><div className="overview"><div><small>Market type</small><strong>{label(selected.market_type)}</strong></div><div><small>Status</small><Badge value={selected.market_status}/></div><div><small>Notes</small><strong>{selected.notes || '—'}</strong></div></div></Panel><Panel title="Quarterly route trends" description="Reported route totals and average fare. DB1B figures are sampled passengers."><Trends d={d} marketId={id} endQuarter={period}/></Panel></>}
    <Panel title={selected ? 'Carrier performance' : 'Market and carrier performance'} description={`${num(filtered.length)} matching rows. DB1B columns show sampled passengers. Scroll to see all metrics.`}>
      <div className="filters">
        <Field label="Search"><div className="search"><Search size={17}/><input type="search" placeholder="Airport, city, or carrier" value={search} onChange={e => setSearch(e.target.value)}/></div></Field>
        {!selected && <Filter title="Route" value={market} onChange={setMarket} options={marketOptions(d)}/>}
        <Filter title="Quarter" value={period} onChange={setPeriod} options={quarterOptions(d)}/>
        <Filter title="Carrier" value={carrier} onChange={setCarrier} options={[...d.airline].sort((a,b) => a.carrier_code.localeCompare(b.carrier_code)).map(a => [a.carrier_code, `${a.carrier_code} · ${a.airline_name}`])}/>
        <Filter title="Service status" value={service} onChange={setService} options={serviceStatuses}/>
        <Filter title="Competition status" value={competition} onChange={setCompetition} options={eventStatuses}/>
      </div>
      {!selected && market && <div className="inline-action"><a className="table-link" href={`#/markets/${market}`}>Open route detail <ArrowRight size={15}/></a></div>}
      <PerformanceTable key={[search, market, period, carrier, service, competition].join('|')} d={d} rows={filtered} showRoute={!selected}/>
    </Panel>
    {!selected && <Panel title="Route directory" description="All airport pairs, including markets without reported quarterly metrics."><Table rows={d.market.filter(row => (!market || same(market, row.market_id)) && (!query || `${route(row)} ${routeCities(d,row)}`.toLowerCase().includes(query))).map(row => ({ ...row, key: row.market_id }))} columns={[
      { key:'route', title:'Route', sort:route, render:row => <a className="table-link" href={`#/markets/${row.market_id}`}>{route(row)}</a> },
      { key:'cities', title:'Airport cities', render:row => routeCities(d,row) },
      { key:'type', title:'Market type', render:row => label(row.market_type) },
      { key:'status', title:'Market status', render:row => <Badge value={row.market_status}/> },
    ]}/></Panel>}
  </>
}

export function Queue({ d, role, params }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(params.get('status') || '')
  const [market, setMarket] = useState('')
  const [analyst, setAnalyst] = useState('')
  const [decision, setDecision] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const query = search.trim().toLowerCase()
  const reviews = d.market_review.filter(row => (!status || row.status === status) && (!market || same(row.market_id, market))
    && (!analyst || same(row.analyst_id, analyst)) && (!decision || (d.decisionsByReview.get(String(row.market_review_id)) || []).some(item => item.decision === decision))
    && (!from || row.created_date >= from) && (!to || row.created_date <= to)
    && `${row.title} ${route(d.markets.get(String(row.market_id)))} ${d.people.get(String(row.analyst_id))?.name || ''}`.toLowerCase().includes(query))
    .sort((a,b) => recent(a,b,'created_date','market_review_id'))
  return <>
    <Heading eyebrow="Review operations" title="Review Queue" action={role !== 'reviewer' && <a className="button primary" href="#/reviews/new">New review <ArrowRight size={16}/></a>}>Find market reviews and follow their decisions.</Heading>
    <Panel title="Market reviews" description={`${num(reviews.length)} matching reviews`}>
      <div className="filters">
        <Field label="Search"><div className="search"><Search size={17}/><input type="search" placeholder="Title, route, or analyst" value={search} onChange={e => setSearch(e.target.value)}/></div></Field>
        <Filter title="Status" value={status} onChange={setStatus} options={statuses}/>
        <Filter title="Route" value={market} onChange={setMarket} options={marketOptions(d)}/>
        <Filter title="Analyst" value={analyst} onChange={setAnalyst} options={peopleOptions(d.workbench_user.filter(p => p.role === 'analyst'))}/>
        <Filter title="Decision history" value={decision} onChange={setDecision} options={decisionOptions}/>
        <Field label="Created from"><input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)}/></Field>
        <Field label="Created through"><input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)}/></Field>
      </div>
      <ReviewTable key={[search,status,market,analyst,decision,from,to].join('|')} d={d} reviews={reviews}/>
    </Panel>
  </>
}
