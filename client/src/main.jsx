import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import { api } from './api'

export function Brand() {
  return <div className="brand"><img src="/drop.svg" alt="" width="34" />Sweety</div>
}

function Login({ onLogin }) {
  const [register, setRegister] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const details = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      onLogin(await api(register ? '/auth/register' : '/auth/login', 'POST', details))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return <main className="welcome">
    <section className="login card">
      <Brand />
      <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
      <p>{register ? 'Start keeping a daily record of your blood glucose.' : 'Log in to view your blood glucose readings.'}</p>
      <form onSubmit={submit} key={register}>
        {register && <label>Name<input required name="name" autoComplete="name" maxLength={80} /></label>}
        <label>Email<input required name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label>
        <label>Password
          <span className="input-wrap">
            <input required name="password" type={show ? 'text' : 'password'}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'At least 8 characters' : 'Enter your password'} />
            <button className="icon" type="button" aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
          </span>
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="primary" disabled={busy}>{register ? 'Create account' : 'Log in'} <ArrowRight /></button>
      </form>
      <footer>{register ? 'Already have an account?' : 'New to Sweety?'}{' '}
        <button className="link" onClick={() => {
          setRegister(!register)
          setShow(false)
          setError('')
        }}>{register ? 'Log in' : 'Create an account'}</button>
      </footer>
    </section>
  </main>
}

function App() {
  const [user, setUser] = useState()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api('/auth/me').then(setUser).catch(() => setFailed(true))
    const expire = () => setUser(null)
    window.addEventListener('session-expired', expire)
    return () => window.removeEventListener('session-expired', expire)
  }, [])

  if (failed) return <main className="welcome"><p>Couldn’t reach Sweety. <button className="link"
    onClick={() => location.reload()}>Try again</button></p></main>
  if (user === undefined) return <main className="welcome"><Brand /></main>
  if (!user) return <Login onLogin={setUser} />
  return <main className="welcome"><section className="card login"><Brand />
    <h1>Hello, {user.name}</h1>
    <button className="link" onClick={async () => {
      await api('/auth/logout', 'POST')
      setUser(null)
    }}>Log out</button></section></main>
}

createRoot(document.getElementById('root')).render(<App />)
