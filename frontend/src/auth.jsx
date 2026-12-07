import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  const refresh = async () => {
    if (!localStorage.getItem('rb_token')) { setUser(null); setReady(true); return }
    try { setUser(await api('/auth/me')) } catch { localStorage.removeItem('rb_token'); setUser(null) }
    setReady(true)
  }
  useEffect(() => { refresh() }, [])

  const login = async (email, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { email, password } })
    localStorage.setItem('rb_token', r.token); setUser(r.user)
  }
  const register = async (form) => {
    const r = await api('/auth/register', { method: 'POST', body: form })
    localStorage.setItem('rb_token', r.token); setUser(r.user)
  }
  const logout = () => { localStorage.removeItem('rb_token'); setUser(null) }
  const has = (role) => !!user && user.roles.includes(role)
  const isOrg = !!user && (has('org_admin') || has('member'))   // restaurant admin or staff

  return <Ctx.Provider value={{ user, ready, login, register, logout, refresh, has, isOrg }}>{children}</Ctx.Provider>
}
