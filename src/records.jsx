import { useState } from 'react'
import { Database, Plus, Save } from 'lucide-react'
import { columns, write } from './data'
import { marketOptions, quarterOptions } from './analysis'
import { eventStatuses, label, quarter, route, serviceStatuses } from './format'
import { Field, Filter, Heading, Notice, Options, Panel, Table } from './ui'

const catalogs = {
  airport: 'Airports',
  market: 'Markets',
  reporting_quarter: 'Reporting quarters',
  airline: 'Airlines',
  route_quarter_metric: 'Route-quarter metrics',
  carrier_route_quarter_metric: 'Carrier-quarter metrics',
  competition_event: 'Competition events',
}
const required = {
  airport: ['airport_code','country'],
  market: ['airport_a','airport_b','market_type','market_status'],
  reporting_quarter: ['year','quarter_number','start_date','end_date'],
  airline: ['carrier_code','airline_name','carrier_type'],
  route_quarter_metric: ['market_id','quarter_id'],
  carrier_route_quarter_metric: ['route_quarter_metric_id','carrier_code','t100_departures','service_status'],
  competition_event: ['carrier_metric_id','exit_definition','prior_quarter_departures','classification_status'],
}
const lengths = { airport_code:3, airport_name:120, city:80, state:2, country:2, carrier_code:3, airline_name:160, carrier_type:60, market_type:40, market_status:30 }
const enums = {
  quarter_number: [1,2,3,4],
  service_status: serviceStatuses,
  classification_status: eventStatuses,
  exit_definition: ['below_60_departures','zero_departures_after_60'],
}
const routeMetricName = (d, row) => {
  const market = d.markets.get(String(row?.market_id))
  return `${route(market)} · ${quarter(d.quarterIndex.get(String(row?.quarter_id)))}`
}
function foreignOptions(d, table, field) {
  if (field === 'airport_a' || field === 'airport_b') return d.airport.map(a => [a.airport_code, `${a.airport_code} · ${a.city || a.airport_name || a.airport_code}`])
  if (field === 'carrier_code' && table !== 'airline') return d.airline.map(a => [a.carrier_code, `${a.carrier_code} · ${a.airline_name}`])
  if (field === 'market_id') return marketOptions(d)
  if (field === 'quarter_id') return quarterOptions(d)
  if (field === 'route_quarter_metric_id') return d.route_quarter_metric.map(row => [row.route_quarter_metric_id, routeMetricName(d,row)])
  if (field === 'carrier_metric_id') return d.carrier_route_quarter_metric.map(row => [row.carrier_metric_id, `${row.carrier_code} · ${routeMetricName(d,d.routeMetrics.get(String(row.route_quarter_metric_id)))}`])
}

function Editor({ d, table, record, refresh, close }) {
  const [values, setValues] = useState(record || (table === 'airport' ? { country: 'US' } : {}))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fields = columns[table].split(',')
  const primary = fields[0]
  const editable = fields.filter(field => field !== primary || (!record && !primary.endsWith('_id')))
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    let written = false
    try {
      const payload = Object.fromEntries(editable.map(field => [field, String(values[field] ?? '').trim() || null]))
      for (const field of ['airport_code','state','country','carrier_code']) {
        if (payload[field]) payload[field] = payload[field].toUpperCase()
      }
      if (required[table].some(field => editable.includes(field) && payload[field] == null)) throw new Error('Complete all required fields.')
      if (table === 'market' && payload.airport_a >= payload.airport_b) throw new Error('Airport A must sort before Airport B. Select the two codes in alphabetical order.')
      if (table === 'reporting_quarter' && payload.start_date > payload.end_date) throw new Error('The end date must be on or after the start date.')
      await write(table, payload, record?.[primary])
      written = true
      await refresh()
      close()
    } catch (failure) {
      setError(written ? `The record was saved, but the refresh failed. Close this editor and use Refresh data. ${failure.message}` : failure.message)
    } finally {
      setBusy(written)
    }
  }
  return <form onSubmit={save} className="record-form">
    <Notice>{error}</Notice>
    <fieldset disabled={busy}>
      <div className="form-grid">{editable.map(field => {
        const value = values[field] ?? ''
        const choices = enums[field] || foreignOptions(d,table,field)
        const mandatory = required[table].includes(field)
        const numeric = /fare|passengers|seats|load_factor|departures|_count|^year$/.test(field)
        const props = { required: mandatory, value, onChange: event => setValues({ ...values, [field]: event.target.value }) }
        return <Field key={field} label={label(field)}>{choices ? <select {...props}><option value="">Select {label(field).toLowerCase()}</option><Options values={choices}/></select> : field === 'notes' ? <textarea {...props} rows="3"/> : <input {...props}
          type={numeric ? 'number' : field.endsWith('_date') ? 'date' : 'text'} maxLength={lengths[field]}
          minLength={['airport_code','country','state'].includes(field) ? lengths[field] : undefined}
          min={numeric && /passengers|seats|departures|_count/.test(field) ? 0 : field === 'year' ? -32768 : undefined}
          max={['year','active_carrier_count'].includes(field) ? 32767 : undefined}
          step={field.includes('fare') ? '.01' : field === 'estimated_load_factor' ? '.0001' : numeric ? '1' : undefined}/>}</Field>
      })}</div>
      <button className="button primary"><Save size={16}/> Save record</button>
    </fieldset>
  </form>
}

export function Records({ d, refresh }) {
  const [table, setTable] = useState('airport')
  const [edit, setEdit] = useState(null)
  const [search, setSearch] = useState('')
  const fields = columns[table].split(',')
  const primary = fields[0]
  const rows = d[table].filter(row => fields.some(field => String(row[field] ?? '').toLowerCase().includes(search.toLowerCase().trim())))
  return <>
    <Heading eyebrow="Administration" title="Data Records" action={<button className="button primary" onClick={() => setEdit('new')}><Plus size={17}/> Add record</button>}>Maintain market reference data and reported performance records.</Heading>
    <Panel title="Record catalog" action={<Database size={21}/>}>
      <div className="filters"><Filter title="Data table" value={table} onChange={value => { setTable(value); setEdit(null); setSearch('') }} options={Object.entries(catalogs)} all={null}/>
      <Field label="Search records"><input type="search" value={search} onChange={e => setSearch(e.target.value)}/></Field></div>
      <Table key={table + search} rows={rows.map(row => ({ ...row, key: row[primary] }))} columns={[
        { key: 'edit', title: 'Record', render: row => <button className="link-button" onClick={() => setEdit(String(row[primary]))}>Edit {row[primary]}</button> },
        ...fields.slice(1).map(field => ({ key: field, title: label(field), sort: row => row[field], render: row => row[field] ?? '—' })),
      ]}/>
    </Panel>
    {edit && <Panel title={edit === 'new' ? `Add record · ${catalogs[table]}` : `Edit record · ${edit}`} action={<button className="button secondary" onClick={() => setEdit(null)}>Close editor</button>}>
      <Editor key={table + edit} d={d} table={table} record={d[table].find(row => String(row[primary]) === edit)} refresh={refresh} close={() => setEdit(null)}/>
    </Panel>}
  </>
}
