import { Routes, Route, Navigate } from 'react-router-dom'
import Header from './components/Header.jsx'
import { useAuth } from './auth.jsx'
import Home from './pages/Home.jsx'
import Listings from './pages/Listings.jsx'
import ListingDetail from './pages/ListingDetail.jsx'
import Login from './pages/Login.jsx'
import MyReservations from './pages/MyReservations.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Admin from './pages/Admin.jsx'

function Guard({ role, children }) {
  const { ready, user, has } = useAuth()
  if (!ready) return <p className="center">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (role && !has(role)) return <p className="center">You don't have access to this page.</p>
  return children
}

export default function App() {
  return (
    <>
      <Header />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/listings" element={<Listings />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reservations" element={<Guard><MyReservations /></Guard>} />
          <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
          <Route path="/admin" element={<Guard role="admin"><Admin /></Guard>} />
          <Route path="*" element={<p className="center">Page not found.</p>} />
        </Routes>
      </main>
      <footer className="footer">RescueBite · Database course project</footer>
    </>
  )
}
