import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Pencil, Save } from 'lucide-react'
import { write } from './data'
import { marketOptions, peopleOptions, PerformanceTable, performanceRows, quarterOptions } from './analysis'
import { Badge, Empty, Field, Filter, Heading, Notice, Options, Panel } from './ui'
import { date, decisionOptions, quarter, recommendations, route, same, statuses, today } from './format'

export function identity(d, email, kind) {
  return d.workbench_user.find(person => person.active_status && person.role === kind && email && person.email.toLowerCase() === email.toLowerCase())
}
const eligible = (d, kind) => peopleOptions(d.workbench_user.filter(person => person.active_status && person.role === kind))
const ownReview = (review, person) => person && same(review.analyst_id, person.user_id)
const editable = (review, role, person) => role === 'admin' || (role === 'analyst' && ownReview(review, person) && ['draft', 'returned'].includes(review.status))
const missingPerson = kind => `Your sign-in email does not match an active ${kind} in the workbench. Contact your administrator before saving records.`

function FormActions({ busy, children }) {
  return <div className="form-actions">{children}{busy && <span role="status" className="muted">Saving…</span>}</div>
}

function useSave(refresh) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const lock = useRef(false)
  async function run(operation) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setMessage(null)
    try {
      const success = await operation()
      setMessage({ type: 'success', text: success })
    } catch (error) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function reload() {
    try {
      await refresh()
    } catch (error) {
      throw new Error(`The record was saved, but refreshing failed. Use Refresh data in the header to reload it. ${error.message}`)
    }
  }
  return { busy, run, reload, notice: <Notice type={message?.type}>{message?.text}</Notice> }
}

export function ReviewForm({ d, role, session, id, refresh }) {
  const review = id && d.reviews.get(id)
  const analyst = identity(d, session.user.email, 'analyst')
  const admin = role === 'admin'
  const [title, setTitle] = useState(review?.title || '')
  const [market, setMarket] = useState(review?.market_id || '')
  const [person, setPerson] = useState(review?.analyst_id || '')
  const [start, setStart] = useState(review?.period_start || d.quarters[0]?.start_date || '')
  const [end, setEnd] = useState(review?.period_end || d.quarters[0]?.end_date || '')
  const [summary, setSummary] = useState(review?.analyst_summary || '')
  const [status, setStatus] = useState(review?.status || 'draft')
  const [savedId, setSavedId] = useState(null)
  const save = useSave(refresh)
  const existingRecommendations = d.recommendationsByReview.get(String(id)) || []
  if (role === 'reviewer' || (id && (!review || !editable(review, role, analyst)))) {
    return <><Heading title="Review editing unavailable"/><Notice>{role === 'analyst' && !analyst ? missingPerson('analyst') : 'You do not have access to edit this review in its current state.'}</Notice><a className="button secondary" href={id ? `#/reviews/${id}` : '#/reviews'}>Back to reviews</a></>
  }
  function submit(event) {
    event.preventDefault()
    const next = event.nativeEvent.submitter?.value === 'submit' ? 'submitted' : status
    save.run(async () => {
      if (!title.trim()) throw new Error('Enter a review title.')
      if (start > end) throw new Error('The review period end must be on or after its start.')
      if (next === 'submitted' && !existingRecommendations.some(row => row.rationale.trim())) {
        throw new Error('Save the review as a draft and add a recommendation with a written rationale before submitting.')
      }
      const updates = { title: title.trim(), period_start: start, period_end: end, analyst_summary: summary.trim() || null, status: next }
      if (!review || admin) Object.assign(updates, { market_id: market, analyst_id: admin ? person : analyst.user_id })
      const resultId = await write('market_review', review ? updates : { ...updates, created_date: today() }, review?.market_review_id, review ? { status: review.status } : {})
      setSavedId(resultId)
      await save.reload()
      location.hash = `/reviews/${resultId}`
      return 'Review saved.'
    })
  }
  return <>
    <a className="back" href={id ? `#/reviews/${id}` : '#/reviews'}><ArrowLeft size={16}/> {id ? 'Review detail' : 'Review Queue'}</a>
    <Heading eyebrow="Review workspace" title={review ? 'Edit market review' : 'New market review'}>{review ? 'Update the review scope and analyst summary.' : 'Save a draft to add evidence and a recommendation before submitting.'}</Heading>
    <Panel title="Review details">
      {!admin && !analyst && <Notice>{missingPerson('analyst')}</Notice>}
      <form className="record-form" onSubmit={submit}>
        {save.notice}
        {savedId && <a className="table-link" href={`#/reviews/${savedId}`}>Open saved review</a>}
        <fieldset disabled={save.busy || Boolean(savedId) || (!admin && !analyst)}>
          <Field label="Review title"><input required maxLength={160} value={title} onChange={e => setTitle(e.target.value)}/></Field>
          {review && !admin ? <div className="overview"><div><small>Market</small><strong>{route(d.markets.get(String(review.market_id)))}</strong></div><div><small>Analyst</small><strong>{d.people.get(String(review.analyst_id))?.name || '—'}</strong></div><div><small>Created</small><strong>{date(review.created_date)}</strong></div></div> :
            <Filter title="Market" value={market} onChange={setMarket} options={marketOptions(d)} all="Select a market"/>}
          {admin && <Field label="Analyst"><select required value={person} onChange={e => setPerson(e.target.value)}><option value="">Select an eligible analyst</option><Options values={eligible(d, 'analyst')}/></select></Field>}
          <div className="form-grid"><Field label="Period start"><input type="date" required max={end || undefined} value={start} onChange={e => setStart(e.target.value)}/></Field><Field label="Period end"><input type="date" required min={start || undefined} value={end} onChange={e => setEnd(e.target.value)}/></Field></div>
          <Field label="Analyst summary"><textarea value={summary} onChange={e => setSummary(e.target.value)} rows="5" placeholder="Describe the market context and key observations."/></Field>
          {admin && review && <Filter title="Status" value={status} onChange={setStatus} options={statuses} all={null}/>}
          <FormActions busy={save.busy}>
            <button className="button primary" disabled={!market || (admin && !person)} value="save"><Save size={16}/>{review ? 'Save changes' : 'Save draft'}</button>
            {review && ['draft','returned'].includes(review.status) && <button className="button secondary" value="submit">Submit for review <ArrowRight size={16}/></button>}
          </FormActions>
        </fieldset>
      </form>
    </Panel>
  </>
}

function EvidenceForm({ d, review, record, refresh, close }) {
  const [metric, setMetric] = useState(record?.carrier_metric_id || '')
  const [measure, setMeasure] = useState(record?.highlighted_measure || '')
  const [note, setNote] = useState(record?.evidence_note || '')
  const [flag, setFlag] = useState(record?.flagged_status || false)
  const [period, setPeriod] = useState('')
  const [createdId, setCreatedId] = useState(null)
  const id = String(review.market_review_id)
  const save = useSave(refresh)
  const attached = d.evidenceByReview.get(id) || []
  const options = d.carrier_route_quarter_metric.flatMap(row => {
    const routeMetric = d.routeMetrics.get(String(row.route_quarter_metric_id))
    if (!same(routeMetric?.market_id, review.market_id) || (period && !same(routeMetric?.quarter_id, period))) return []
    const q = d.quarterIndex.get(String(routeMetric.quarter_id))
    const taken = attached.some(item => same(item.carrier_metric_id, row.carrier_metric_id))
    return [{ id: row.carrier_metric_id, text: `${quarter(q)} · ${row.carrier_code} · ${d.airlines.get(row.carrier_code)?.airline_name || row.carrier_code}${taken ? ' (already attached)' : ''}`, taken, start: q?.start_date || '' }]
  }).sort((a,b) => b.start.localeCompare(a.start) || a.text.localeCompare(b.text))
  function submit(event) {
    event.preventDefault()
    save.run(async () => {
      if (!measure.trim()) throw new Error('Enter the highlighted measure.')
      if (!record && attached.some(item => same(item.carrier_metric_id, metric))) throw new Error('That metric is already attached. Edit the existing evidence.')
      const payload = { highlighted_measure: measure.trim(), evidence_note: note.trim() || null, flagged_status: flag }
      if (!record && !createdId) Object.assign(payload, { market_review_id: review.market_review_id, carrier_metric_id: metric })
      const saved = await write('review_evidence', payload, record?.review_evidence_id || createdId)
      setCreatedId(saved)
      await save.reload()
      close()
      return 'Evidence saved.'
    })
  }
  return <form className="record-form inset" onSubmit={submit}>{save.notice}<fieldset disabled={save.busy}>
    {!record && !createdId && <>
      <Filter title="Filter metrics by quarter" value={period} onChange={value => { setPeriod(value); setMetric('') }} options={quarterOptions(d)}/>
      <Field label="Carrier-quarter metric"><select required value={metric} onChange={e => setMetric(e.target.value)}><option value="">Select a metric</option>{options.map(row => <option disabled={row.taken} key={row.id} value={row.id}>{row.text}</option>)}</select></Field>
      {!options.length && <p className="muted">No carrier metrics are available for this route and quarter.</p>}
    </>}
    <Field label="Highlighted measure"><input required maxLength={100} value={measure} onChange={e => setMeasure(e.target.value)} placeholder="e.g. T-100 departures"/></Field>
    <Field label="Evidence note"><textarea rows="3" value={note} onChange={e => setNote(e.target.value)}/></Field>
    <label className="checkbox"><input type="checkbox" checked={flag} onChange={e => setFlag(e.target.checked)}/> Flag this evidence for the reviewer</label>
    <FormActions busy={save.busy}><button className="button primary">Save evidence</button><button type="button" className="button secondary" onClick={close}>Close</button></FormActions>
  </fieldset></form>
}

function RecommendationForm({ d, role, analyst, review, record, refresh, close }) {
  const [person, setPerson] = useState(record?.analyst_id || '')
  const [type, setType] = useState(record?.recommendation_type || '')
  const [rationale, setRationale] = useState(record?.rationale || '')
  const [createdId, setCreatedId] = useState(null)
  const save = useSave(refresh)
  function submit(event) {
    event.preventDefault()
    save.run(async () => {
      if (!rationale.trim()) throw new Error('Write a specific rationale for this recommendation.')
      const payload = { recommendation_type: type, rationale: rationale.trim(), created_date: record?.created_date || today() }
      if (!record && !createdId) Object.assign(payload, { market_review_id: review.market_review_id, analyst_id: role === 'admin' ? person : analyst.user_id })
      if (role === 'admin' && (record || createdId)) payload.analyst_id = person
      const saved = await write('recommendation', payload, record?.recommendation_id || createdId)
      if (!record && !createdId && role !== 'admin') setPerson(analyst.user_id)
      setCreatedId(saved)
      await save.reload()
      close()
      return 'Recommendation saved.'
    })
  }
  return <form className="record-form inset" onSubmit={submit}>{save.notice}<fieldset disabled={save.busy}>
    {role === 'admin' && <Field label="Analyst"><select required value={person} onChange={e => setPerson(e.target.value)}><option value="">Select an eligible analyst</option><Options values={eligible(d, 'analyst')}/></select></Field>}
    <Field label="Recommendation type"><select value={type} required onChange={e => setType(e.target.value)}><option value="">Choose a recommendation</option><Options values={Object.entries(recommendations)}/></select></Field>
    <Field label="Written rationale"><textarea required rows="4" value={rationale} onChange={e => setRationale(e.target.value)} placeholder="Explain how the evidence supports your recommendation. Include any proposed fare or capacity action here."/></Field>
    <FormActions busy={save.busy}><button className="button primary">Save recommendation</button><button className="button secondary" type="button" onClick={close}>Close</button></FormActions>
  </fieldset></form>
}

function DecisionForm({ d, role, reviewer, review, refresh }) {
  const [person, setPerson] = useState('')
  const [decision, setDecision] = useState('')
  const [comments, setComments] = useState('')
  const [partial, setPartial] = useState(null)
  const [complete, setComplete] = useState(false)
  const save = useSave(refresh)
  const history = d.decisionsByReview.get(String(review.market_review_id)) || []
  const latest = history.reduce((last, row) => !last || row.decision_date > last.decision_date || (row.decision_date === last.decision_date && BigInt(row.review_decision_id) > BigInt(last.review_decision_id)) ? row : last, null)
  const canSync = latest && !same(latest.decision, review.status) && (role === 'admin' || same(latest.reviewer_id, reviewer?.user_id))
  async function syncStatus(target, expectedStatus) {
    try {
      await write('market_review', { status: target }, review.market_review_id, { status: expectedStatus })
    } catch (error) {
      try { await refresh() } catch { /* Report the write error below. */ }
      throw new Error(`The decision was recorded, but the review status could not be updated. ${error.message} Check the decision history before retrying.`)
    }
    setPartial(null)
    setComplete(true)
    await save.reload()
    return `Review marked ${target}.`
  }
  function submit(event) {
    event.preventDefault()
    save.run(async () => {
      if (partial) {
        if (review.status === partial.target) {
          setPartial(null)
          setComplete(true)
          return `Review already marked ${partial.target}.`
        }
        if (review.status !== partial.expectedStatus || (latest && BigInt(latest.review_decision_id) > BigInt(partial.id))) {
          throw new Error('This review changed after your decision was saved. Check its latest decision and status before continuing.')
        }
        return syncStatus(partial.target, partial.expectedStatus)
      }
      const saved = await write('review_decision', { market_review_id: review.market_review_id, reviewer_id: role === 'admin' ? person : reviewer.user_id, decision, decision_date: today(), reviewer_comments: comments.trim() || null })
      const state = { id: saved, target: decision, expectedStatus: review.status }
      setPartial(state)
      return syncStatus(state.target, state.expectedStatus)
    })
  }
  if (role === 'reviewer' && !reviewer) return <Panel title="Review decision"><Notice>{missingPerson('reviewer')}</Notice></Panel>
  const decisionAllowed = role === 'admin' || review.status === 'submitted'
  if (!decisionAllowed && !canSync && !partial && !complete) return null
  return <Panel title="Review decision" description="Record a decision and apply it to the review status.">
    <form className="record-form" onSubmit={submit}>{save.notice}
      {decisionAllowed && !complete && <fieldset disabled={save.busy || Boolean(partial)}>
        {role === 'admin' && <Field label="Reviewer"><select required value={person} onChange={e => setPerson(e.target.value)}><option value="">Select an eligible reviewer</option><Options values={eligible(d, 'reviewer')}/></select></Field>}
        <Field label="Decision"><select required value={decision} onChange={e => setDecision(e.target.value)}><option value="">Select a decision</option><Options values={decisionOptions}/></select></Field>
        <Field label="Reviewer comments"><textarea rows="4" value={comments} onChange={e => setComments(e.target.value)}/></Field>
      </fieldset>}
      {partial && <Notice type="info">Decision saved. Only the review status update is pending.</Notice>}
      {!complete && <FormActions busy={save.busy}>
        {(decisionAllowed || partial) && <button className="button primary" disabled={save.busy}><Check size={16}/>{partial ? 'Retry status update' : 'Record decision'}</button>}
        {canSync && !partial && <button type="button" className="button secondary" disabled={save.busy} onClick={() => save.run(() => syncStatus(latest.decision, review.status))}>Apply latest recorded decision</button>}
      </FormActions>}
      {canSync && !partial && !complete && <p className="muted">Apply the latest recorded decision only if the status update is still pending. A resubmitted review may need a new decision.</p>}
    </form>
  </Panel>
}

export function ReviewDetail({ d, id, role, session, refresh }) {
  const [evidenceEditor, setEvidenceEditor] = useState(null)
  const [recommendationEditor, setRecommendationEditor] = useState(null)
  const review = d.reviews.get(id)
  const analyst = identity(d, session.user.email, 'analyst')
  const reviewer = identity(d, session.user.email, 'reviewer')
  const submit = useSave(refresh)
  if (!review) return <><Heading title="Review unavailable"/><Empty>This review could not be found.</Empty></>
  const canEdit = editable(review, role, analyst)
  const market = d.markets.get(String(review.market_id))
  const evidence = d.evidenceByReview.get(id) || []
  const recs = d.recommendationsByReview.get(id) || []
  const decisions = [...(d.decisionsByReview.get(id) || [])].sort((a,b) => b.decision_date.localeCompare(a.decision_date) || String(b.review_decision_id).localeCompare(String(a.review_decision_id), undefined, { numeric: true }))
  const metricIds = new Set(evidence.map(row => String(row.carrier_metric_id)))
  const linked = performanceRows(d).filter(row => metricIds.has(String(row.carrier?.carrier_metric_id)))
  const covered = performanceRows(d).filter(row => row.carrier && same(row.metric.market_id, review.market_id) && row.q?.start_date <= review.period_end && row.q?.end_date >= review.period_start)
  function submitForReview() {
    submit.run(async () => {
      if (!recs.some(row => row.rationale.trim())) throw new Error('Add a recommendation with a written rationale before submitting.')
      await write('market_review', { status: 'submitted' }, review.market_review_id, { status: review.status })
      await submit.reload()
      return 'Review submitted.'
    })
  }
  return <>
    <a className="back" href="#/reviews"><ArrowLeft size={16}/> Review Queue</a>
    <Heading eyebrow="Market review" title={review.title} action={<div className="heading-actions"><Badge value={review.status}/>{canEdit && <a className="button secondary" href={`#/reviews/${id}/edit`}><Pencil size={15}/> Edit review</a>}</div>}/>
    {role === 'analyst' && !analyst && <Notice>{missingPerson('analyst')}</Notice>}
    {submit.notice}
    <Panel title="Review overview" action={canEdit && ['draft','returned'].includes(review.status) && <button className="button primary" disabled={submit.busy} onClick={submitForReview}>Submit for review <ArrowRight size={16}/></button>}>
      <div className="overview"><div><small>Route</small><a className="table-link" href={`#/markets/${review.market_id}`}>{route(market)}</a></div><div><small>Analyst</small><strong>{d.people.get(String(review.analyst_id))?.name || '—'}</strong></div><div><small>Review period</small><strong>{date(review.period_start)} – {date(review.period_end)}</strong></div><div><small>Created</small><strong>{date(review.created_date)}</strong></div></div>
      <div className="body-copy"><h3>Analyst summary</h3><p>{review.analyst_summary || '—'}</p></div>
    </Panel>
    <Panel title="Review evidence" action={canEdit && <button className="button secondary" onClick={() => setEvidenceEditor('new')}>Add evidence</button>}>
      {evidence.length ? <ul className="record-list">{evidence.map(row => {
        const carrier = d.carrierMetrics.get(String(row.carrier_metric_id))
        const metric = d.routeMetrics.get(String(carrier?.route_quarter_metric_id))
        return <li key={row.review_evidence_id}><div><h3>{row.highlighted_measure} {row.flagged_status && <Badge value="flagged"/>}</h3><small>{carrier?.carrier_code || '—'} · {quarter(d.quarterIndex.get(String(metric?.quarter_id)))}</small><p>{row.evidence_note || '—'}</p></div>{canEdit && <button className="button secondary" onClick={() => setEvidenceEditor(String(row.review_evidence_id))}>Edit evidence</button>}</li>
      })}</ul> : <Empty>No evidence has been attached.</Empty>}
      {canEdit && evidenceEditor && <EvidenceForm key={evidenceEditor} d={d} review={review} record={evidence.find(row => same(row.review_evidence_id, evidenceEditor))} refresh={refresh} close={() => setEvidenceEditor(null)}/>}
    </Panel>
    <Panel title="Related carrier metrics" description={linked.length ? 'Carrier-quarter metrics referenced by the attached evidence.' : 'Carrier-quarter metrics within the review period.'}><PerformanceTable d={d} rows={linked.length ? linked : covered} showRoute={false}/></Panel>
    <Panel title="Recommendations" action={canEdit && <button className="button secondary" onClick={() => setRecommendationEditor('new')}>Add recommendation</button>}>
      {recs.length ? <ul className="record-list">{recs.map(row => <li key={row.recommendation_id}><div><h3>{recommendations[row.recommendation_type] || row.recommendation_type}</h3><small>{d.people.get(String(row.analyst_id))?.name || '—'} · {date(row.created_date)}</small><p>{row.rationale}</p></div>{canEdit && (role === 'admin' || same(analyst?.user_id, row.analyst_id)) && <button className="button secondary" onClick={() => setRecommendationEditor(String(row.recommendation_id))}>Edit recommendation</button>}</li>)}</ul> : <Empty>No recommendations have been recorded.</Empty>}
      {canEdit && recommendationEditor && <RecommendationForm key={recommendationEditor} d={d} role={role} analyst={analyst} review={review} record={recs.find(row => same(row.recommendation_id, recommendationEditor))} refresh={refresh} close={() => setRecommendationEditor(null)}/>}
    </Panel>
    {(role === 'admin' || role === 'reviewer') && <DecisionForm d={d} role={role} reviewer={reviewer} review={review} refresh={refresh}/>}
    <Panel title="Decision history">{decisions.length ? <ul className="record-list">{decisions.map(row => <li key={row.review_decision_id}><div><h3>{d.people.get(String(row.reviewer_id))?.name || '—'}</h3><small>{date(row.decision_date)}</small><p>{row.reviewer_comments || '—'}</p></div><Badge value={row.decision}/></li>)}</ul> : <Empty>No decisions have been recorded.</Empty>}</Panel>
  </>
}
