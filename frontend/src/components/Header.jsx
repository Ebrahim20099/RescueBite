import { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import ScrollLinked from './scroll.jsx'
import './Header.css'

export default function Header() {
  const { user, logout, has, isOrg } = useAuth()
  const nav = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false) // حالة فتح وقفل قائمة الموبايل

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 15)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const roleBadge = has('admin')
    ? 'Site Owner'
    : isOrg
    ? 'Partner'
    : null

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container header-in">
        {/* اللوجو */}
        <Link to="/" className="logo" onClick={closeMenu}>
          <span className="logo-icon">RB</span>
          <span className="logo-text">
            Rescue<b>Bite</b>
          </span>
        </Link>

        {/* روابط التنقل (ديسكتوب) */}
        <nav className="nav-links">
          <NavLink to="/listings">Browse food</NavLink>
          {user && <NavLink to="/reservations">My orders</NavLink>}
          {user && (
            <NavLink to="/dashboard">
              {isOrg ? 'Restaurant admin' : 'Become a partner'}
            </NavLink>
          )}
          {has('admin') && <NavLink to="/admin">Site admin</NavLink>}
        </nav>

        {/* بيانات المستخدم والأزرار (ديسكتوب) */}
        <div className="auth-section">
          {user ? (
            <div className="user-box-desktop">
              <div className="user-pill">
                <span className="user-avatar">{user.full_name.charAt(0)}</span>
                <span className="hello">
                  Hi, <b>{user.full_name.split(' ')[0]}</b>
                </span>
                {roleBadge && <span className="role-badge">{roleBadge}</span>}
              </div>
              <button
                className="btn ghost logout-btn"
                onClick={() => {
                  logout()
                  nav('/')
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <Link className="btn primary-btn" to="/login">
              Login / Sign up
            </Link>
          )}
        </div>

        {/* زر الهامبورج للموبايل */}
        <button
          className="hamburger-btn"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle Menu"
        >
          <span className={menuOpen ? 'bar open' : 'bar'}></span>
          <span className={menuOpen ? 'bar open' : 'bar'}></span>
          <span className={menuOpen ? 'bar open' : 'bar'}></span>
        </button>
      </div>

      {/* قائمة الموبايل المنسدلة */}
      {menuOpen && (
        <div className="mobile-menu">
          <nav className="mobile-nav" onClick={closeMenu}>
            <NavLink to="/listings">Browse food</NavLink>
            {user && <NavLink to="/reservations">My orders</NavLink>}
            {user && (
              <NavLink to="/dashboard">
                {isOrg ? 'Restaurant admin' : 'Become a partner'}
              </NavLink>
            )}
            {has('admin') && <NavLink to="/admin">Site admin</NavLink>}
          </nav>

          <div className="mobile-auth">
            {user ? (
              <div className="mobile-user-panel">
                <div className="user-info">
                  <span className="user-avatar">{user.full_name.charAt(0)}</span>
                  <span>{user.full_name}</span>
                  {roleBadge && <span className="role-badge">{roleBadge}</span>}
                </div>
                <button
                  className="btn ghost logout-btn w-full"
                  onClick={() => {
                    logout()
                    nav('/')
                    closeMenu()
                  }}
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link className="btn primary-btn w-full text-center" to="/login" onClick={closeMenu}>
                Login / Sign up
              </Link>
            )}
          </div>
        </div>
      )}

      <ScrollLinked />
    </header>
  )
}