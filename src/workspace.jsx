import { useCallback, useEffect, useRef, useState } from 'react'
import { ClipboardList, LayoutDashboard, LogOut, RefreshCw, Route, Settings2 } from 'lucide-react'
import { loadData, model, supabase } from './data'
import { Dashboard, Explorer, Queue } from './analysis'
import { ReviewDetail, ReviewForm } from './reviews'
import { Records } from './records'
import { Brand, Heading, Notice } from './ui'
import { label } from './format'

function useLocation() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const change = () => { setHash(location.hash); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [path, search] = hash.slice(1).split('?')
  return { hash, parts: path.split('/').filter(Boolean), params: new URLSearchParams(search) }
}

const navigation = [['dashboard', 'Dashboard', LayoutDashboard], ['markets', 'Market Explorer', Route], ['reviews', 'Review Queue', ClipboardList], ['records', 'Data Records', Settings2]]
export default function Workspace({ session, role }) {
  const { hash, parts, params } = useLocation()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef(null)
  const main = useRef(null)
  const [page = 'dashboard', id, mode] = parts
  const refresh = useCallback(async () => {
    controller.current?.abort()
    const request = new AbortController()
    controller.current = request
    setBusy(true)
    setError('')
    try {
      const records = await loadData(request.signal)
      if (!request.signal.aborted) setData(model(records))
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure.message)
        throw failure
      }
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }, [])
  useEffect(() => {
    if (role) refresh().catch(() => {})
    return () => controller.current?.abort()
  }, [role, refresh])
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [hash])
  async function signOut() {
    try {
      const { error: failure } = await supabase.auth.signOut({ scope: 'local' })
      if (failure) throw failure
    } catch (failure) {
      setError(`Sign-out failed. ${failure.message}`)
    }
  }
  let screen
  if (!role) screen = <><Heading title="Workbench access unavailable"/><Notice>Your access token lacks a recognized airline role. Contact your administrator to verify your account configuration.</Notice></>
  else if (!data) screen = <><Heading title={navigation.find(item => item[0] === page)?.[1] || 'Workbench'}/>{!error && <div className="loading" role="status"><RefreshCw size={19}/> Loading workbench data…</div>}</>
  else if (page === 'dashboard' && !id) screen = <Dashboard d={data}/>
  else if (page === 'markets' && !mode) screen = <Explorer d={data} id={id} params={params}/>
  else if (page === 'reviews' && !id) screen = <Queue d={data} role={role} params={params}/>
  else if (page === 'reviews' && (id === 'new' || mode === 'edit')) screen = <ReviewForm id={id === 'new' ? undefined : id} d={data} role={role} session={session} refresh={refresh}/>
  else if (page === 'reviews' && !mode) screen = <ReviewDetail id={id} d={data} role={role} session={session} refresh={refresh}/>
  else if (page === 'records' && role === 'admin') screen = <Records d={data} refresh={refresh}/>
  else screen = <><Heading title="Page unavailable"/><a className="button secondary" href="#/dashboard">Back to dashboard</a></>
  return <div className="workspace">
    <a href="#workbench-main" className="skip" onClick={event => { event.preventDefault(); main.current?.focus() }}>Skip to content</a>
    <aside className="sidebar"><a className="home-link" href="#/dashboard" aria-label="Northstar Air dashboard"><Brand/></a>
      {role && <nav aria-label="Main navigation">{navigation.filter(([route]) => route !== 'records' || role === 'admin').map(([route, title, Icon]) => <a key={route} href={`#/${route}`} aria-current={route === page ? 'page' : undefined}><Icon size={19}/><span>{title}</span></a>)}</nav>}
    </aside>
    <div className="workspace-body">
      <header className="topbar"><span className="workspace-label">Market Review Workbench</span><div className="account">
        {role && <button className="icon-button" title="Refresh data" aria-label="Refresh data" disabled={busy} onClick={() => refresh().catch(() => {})}><RefreshCw size={17}/></button>}
        {role && <BadgeRole role={role}/>}<span className="account-email">{session.user.email}</span>
        <button className="button secondary" onClick={signOut}><LogOut size={16}/> Sign out</button>
      </div></header>
      <main id="workbench-main" tabIndex="-1" ref={main} className="main-content">
        {error && <Notice>{error} {role && <button className="link-button" onClick={() => refresh().catch(() => {})}>Retry loading data</button>}</Notice>}
        <div key={hash} className="screen">{screen}</div>
      </main>
    </div>
  </div>
}
function BadgeRole({ role }) {
  return <span className="role">{label(role)}</span>
}

