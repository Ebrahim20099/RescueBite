import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Login() {
  const { login, register } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ full_name: '', email: '', password: '', phone: '', gender: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault(); setError('')
    try {
      if (mode === 'login') await login(f.email, f.password)
      else await register(f)
      nav('/listings')
    } catch (err) { setError(err.message) }
  }
  return (
    <form className="panel narrow" onSubmit={submit}>
      <h1>{mode === 'login' ? 'Welcome back' : 'Create account'}</h1>
      {mode === 'register' && <>
        <label>Full name<input value={f.full_name} onChange={set('full_name')} required /></label>
        <label>Phone<input value={f.phone} onChange={set('phone')} /></label>
        <label>Gender<select value={f.gender} onChange={set('gender')}><option value="">—</option><option value="male">Male</option><option value="female">Female</option></select></label>
      </>}
      <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
      <label>Password<input type="password" value={f.password} onChange={set('password')} minLength={6} required /></label>
      {error && <p className="err">{error}</p>}
      <button className="btn big">{mode === 'login' ? 'Login' : 'Sign up'}</button>
      <p className="muted">
        {mode === 'login' ? 'New here? ' : 'Have an account? '}
        <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
          {mode === 'login' ? 'Create an account' : 'Login'}
        </a>
      </p>
    </form>
  )
}
