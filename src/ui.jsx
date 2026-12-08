import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Compass, Inbox } from 'lucide-react'
import { label, num, fare, quarter, same } from './format'

export function Brand() {
  return <div className="brand"><span className="brand-icon"><Compass size={24}/></span><span><strong>Northstar Air</strong><small>Market Review Workbench</small></span></div>
}
export function Heading({ eyebrow, title, children, action }) {
  return <header className="heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{children && <p>{children}</p>}</div>{action}</header>
}
export function Panel({ title, description, action, children }) {
  return <section className="panel"><header className="panel-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</header>{children}</section>
}
export function Badge({ value }) {
  return value ? <span className={'badge ' + value}>{label(value)}</span> : '—'
}
export function Empty({ children = 'No matching records.' }) {
  return <div className="empty"><Inbox size={26}/><p>{children}</p></div>
}
export function Notice({ children, type = 'error' }) {
  return children ? <div className={'notice ' + type} role={type === 'error' ? 'alert' : 'status'}>{children}</div> : null
}
export function Field({ label: title, children }) {
  return <label className="field"><span>{title}</span>{children}</label>
}
export function Options({ values }) {
  return values.map(item => Array.isArray(item) ? <option key={item[0]} value={item[0]}>{item[1]}</option> : <option key={item} value={item}>{label(item)}</option>)
}
export function Filter({ title, value, onChange, options, all = 'All' }) {
  return <Field label={title}><select value={value} onChange={event => onChange(event.target.value)}>{all && <option value="">{all}</option>}<Options values={options}/></select></Field>
}
export function Table({ columns, rows, empty, pageSize = 12 }) {
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState(null)
  const active = columns.find(column => column.key === sort?.key)
  const sorted = active ? [...rows].sort((a, b) => {
    const left = active.sort(a), right = active.sort(b)
    if (left == null || right == null) return Number(left == null) - Number(right == null)
    return sort.direction * (typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true }))
  }) : rows
  const pages = Math.ceil(sorted.length / pageSize)
  const visiblePage = Math.min(page, Math.max(0, pages - 1))
  if (!rows.length) return <Empty>{empty}</Empty>
  return <><div className="table-scroll" tabIndex="0" role="region" aria-label="Scrollable results table"><table><thead><tr>{columns.map(column =>
    <th key={column.key} scope="col" aria-sort={sort?.key === column.key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>{column.sort ? <button className="sort" onClick={() => { setSort({ key: column.key, direction: sort?.key === column.key ? -sort.direction : 1 }); setPage(0) }}>{column.title} {sort?.key === column.key && (sort.direction === 1 ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</button> : column.title}</th>
  )}</tr></thead><tbody>{sorted.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(row =>
    <tr key={row.key}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>
  )}</tbody></table></div>{rows.length > pageSize && <div className="pagination"><span>{num(visiblePage * pageSize + 1)}–{num(Math.min(rows.length, (visiblePage + 1) * pageSize))} of {num(rows.length)}</span><button className="icon-button" aria-label="Previous page" disabled={!visiblePage} onClick={() => setPage(visiblePage - 1)}><ChevronLeft size={18}/></button><button className="icon-button" aria-label="Next page" disabled={visiblePage + 1 >= pages} onClick={() => setPage(visiblePage + 1)}><ChevronRight size={18}/></button></div>}</>
}

const series = [
  ['average_fare', 'Average fare (USD)', fare, '#356ceb'],
  ['db1b_sampled_passengers', 'DB1B sampled passengers', num, '#397aca'],
  ['t100_passengers', 'T-100 passengers', num, '#058278'],
  ['available_seats', 'Available seats', num, '#625cc2'],
]
export function Trends({ d, marketId, endQuarter }) {
  const end = endQuarter ? d.quarters.findIndex(q => same(q.quarter_id, endQuarter)) : 0
  const quarters = d.quarters.slice(Math.max(0, end), Math.max(0, end) + 8).reverse()
  const metrics = marketId ? d.route_quarter_metric.filter(row => same(row.market_id, marketId)) : d.route_quarter_metric
  return <div className="trend-grid">{series.map(([key, title, format, color]) => {
    const values = quarters.map(q => {
      const records = metrics.filter(row => same(row.quarter_id, q.quarter_id) && row[key] != null)
      if (!records.length) return null
      const total = records.reduce((sum, row) => sum + Number(row[key]), 0)
      return key === 'average_fare' ? total / records.length : total
    })
    const observed = values.filter(value => value != null)
    const high = Math.max(...observed, 0), low = Math.min(...observed, 0)
    return <section className="trend" key={key}><h3>{title}</h3>{observed.length ? <>
      <strong>{format(values.at(-1))}</strong>
      <div className="bars" aria-hidden="true">{values.map((value, index) => <div key={quarters[index].quarter_id} title={`${quarter(quarters[index])}: ${format(value)}`}>
        <i style={{ height: value == null ? '0%' : `${Math.max(3, (value - low) / (high - low || 1) * 100)}%`, background: color, opacity: index === values.length - 1 ? 1 : .47 }}/>
      </div>)}</div><div className="chart-axis"><span>{quarter(quarters[0])}</span><span>{quarters.length > 1 && quarter(quarters.at(-1))}</span></div>
      <details><summary>Quarterly values</summary><dl>{values.map((value, index) => <div key={quarters[index].quarter_id}><dt>{quarter(quarters[index])}</dt><dd>{format(value)}</dd></div>)}</dl></details>
    </> : <p className="muted">No reported values for this period.</p>}</section>
  })}</div>
}
