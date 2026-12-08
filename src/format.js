export const label = value => value == null || value === '' ? '—' : String(value).replaceAll('_', ' ').replace(/^./, char => char.toUpperCase())
export const num = value => value == null ? '—' : Number(value).toLocaleString('en-US')
export const fare = value => value == null ? '—' : Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const percent = value => value == null ? '—' : `${Number(value).toLocaleString('en-US', { maximumFractionDigits: 1, style: 'percent' })}`
export const date = value => value ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z')) : '—'
export const today = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const same = (a, b) => String(a) === String(b)
export const route = market => market ? `${market.airport_a}–${market.airport_b}` : '—'
export const routeCities = (d, market) => market ? [market.airport_a, market.airport_b].map(code => d.airports.get(code)?.city || code).join(' / ') : '—'
export const quarter = q => q ? `Q${q.quarter_number} ${q.year}` : '—'
export const statuses = ['draft', 'submitted', 'returned', 'approved', 'rejected']
export const decisionOptions = ['approved', 'rejected', 'returned']
export const eventStatuses = ['provisional', 'verified', 'rejected']
export const serviceStatuses = ['active', 'reduced', 'inactive']
export const recommendations = {
  consider_fare_increase: 'Assess whether a fare increase is supported by fare, demand, and competition trends.',
  consider_fare_decrease_or_match: 'Assess a fare decrease or match when the evidence suggests a need to defend demand.',
  hold_current_fares: 'Keep fares steady while monitoring whether observed changes persist.',
  protect_or_add_capacity: 'Assess protecting or adding capacity when demand and utilization support it.',
  reduce_capacity: 'Assess reducing capacity when weaker demand or utilization persists.',
  no_change: 'Recommend no fare or capacity change based on the current evidence.',
}
