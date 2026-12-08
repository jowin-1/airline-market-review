import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ChartNoAxesCombined, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { sessionRole, supabase } from './data'
import { Brand, Field, Notice } from './ui'
import './styles.css'

const Workspace = lazy(() => import('./workspace'))

function FlightArtwork() {
  const canvas = useRef(null)
  useEffect(() => {
    const surface = canvas.current
    const c = surface.getContext('2d')
    const draw = () => {
      const w = surface.clientWidth, h = surface.clientHeight, scale = Math.min(devicePixelRatio, 2)
      if (!w || !h) return
      surface.width = w * scale
      surface.height = h * scale
      c.setTransform(scale, 0, 0, scale, 0, 0)
      const x = w * .56, y = h * .87, radius = Math.min(w * .66, h * .55)
      const glow = c.createRadialGradient(x, y, 0, x, y, radius * 1.2)
      glow.addColorStop(0, '#123f67')
      glow.addColorStop(1, '#0c1b3100')
      c.fillStyle = glow
      c.fillRect(0, 0, w, h)
      for (let step = 1; step < 8; step++) {
        c.beginPath()
        c.arc(x, y, radius * step / 7, 0, Math.PI * 2)
        c.strokeStyle = '#7ac9ff21'
        c.stroke()
      }
      for (let index = 0; index < 16; index++) {
        const angle = index * Math.PI / 8
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
        c.strokeStyle = '#7ac9ff16'
        c.stroke()
      }
      for (let row = 0; row < h; row += 9) {
        for (let col = 0; col < w; col += 9) {
          const distance = Math.hypot((col - x) / (radius * 1.35), (row - y) / radius)
          const texture = Math.sin(col * .039 + Math.sin(row * .018) * 3) + Math.cos(row * .05 - col * .013)
          if (distance < 1.08 && texture > -.8) {
            c.fillStyle = `rgba(118, 185, 235, ${(1.1 - distance) * .22})`
            c.fillRect(col, row, 1.5, 1.5)
          }
        }
      }
      const points = [[-.76,-.25],[-.41,-.64],[.22,-.72],[.7,-.39],[.92,.13],[-.54,.26]]
      points.forEach(([dx, dy], index) => {
        const a = x + dx * radius, b = y + dy * radius
        const line = c.createLinearGradient(x, y, a, b)
        line.addColorStop(0, '#46d3f6')
        line.addColorStop(1, index % 2 ? '#9cdbff88' : '#489cff77')
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo((x + a) / 2, Math.min(b, y) - radius * .26, a, b)
        c.lineWidth = 1.2
        c.strokeStyle = line
        c.stroke()
        c.beginPath()
        c.arc(a, b, 3, 0, Math.PI * 2)
        c.fillStyle = '#9adeff'
        c.fill()
      })
      c.beginPath()
      c.arc(x, y, 6, 0, Math.PI * 2)
      c.shadowColor = '#54dbff'
      c.shadowBlur = 18
      c.fillStyle = '#b5f4ff'
      c.fill()
      c.shadowBlur = 0
    }
    const observer = new ResizeObserver(draw)
    observer.observe(surface)
    return () => observer.disconnect()
  }, [])
  return <canvas className="flight-art" ref={canvas} aria-hidden="true"/>
}

function SignIn({ initializing, sessionError }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (busy || !supabase) return
    setError('')
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (authError) setError(authError.message)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }
  return <main className="signin">
    <section className="signin-cover" aria-label="Northstar Air">
      <FlightArtwork/>
      <div className="cover-content">
        <Brand/>
        <div className="cover-copy"><div className="cover-kicker"><span/> AIRLINE MARKET INTELLIGENCE</div><h1>Market Review<br/>Workbench<span>.</span></h1><p>Analyze route performance, build evidence-based recommendations, and track decisions across reporting quarters.</p></div>
        <div className="cover-footer"><ChartNoAxesCombined size={17}/> Route analysis <span/> Quarterly reviews <span/> Decision tracking</div>
      </div>
    </section>
    <section className="signin-main" aria-labelledby="sign-in-title">
      <div className="signin-card">
        <div className="lock-icon"><LockKeyhole size={22}/></div>
        <h2 id="sign-in-title">Sign in to Northstar Air</h2>
        <p>Use your workbench account to continue.</p>
        <Notice>{error || sessionError || (!supabase && 'Supabase is not configured. Add the settings from .env.example to .env.local.')}</Notice>
        <form onSubmit={submit}>
          <Field label="Email address"><input autoComplete="username" required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com"/></Field>
          <Field label="Password"><div className="password"><input autoComplete="current-password" required type={revealed ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" aria-label={revealed ? 'Hide password' : 'Show password'} aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>{revealed ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></Field>
          <button className="button primary signin-submit" disabled={initializing || busy || !supabase}>{initializing ? 'Checking session…' : busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={18}/></button>
        </form>
        <div className="signin-foot"><LockKeyhole size={14}/> Access is limited to authorized workbench users.</div>
      </div>
    </section>
  </main>
}

function App() {
  const [session, setSession] = useState(null)
  const [initializing, setInitializing] = useState(Boolean(supabase))
  const [sessionError, setSessionError] = useState('')
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, activeSession) => {
      setSession(activeSession)
      setInitializing(false)
    })
    let active = true
    supabase.auth.getSession().then(({ error }) => {
      if (active && error) { setSessionError(error.message); setInitializing(false) }
    }).catch(error => {
      if (active) { setSessionError(error.message); setInitializing(false) }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])
  const role = sessionRole(session)
  return session ? <Suspense fallback={<main className="loading" role="status">Opening workbench…</main>}><Workspace key={`${session.user.id}-${role}`} session={session} role={role}/></Suspense> : <SignIn initializing={initializing} sessionError={sessionError}/>
}

createRoot(document.getElementById('root')).render(<App/>)
