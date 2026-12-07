import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth.jsx'
import ListingForm from '../components/ListingForm.jsx'

const today = () => new Date().toISOString().slice(0, 10)

function RegisterOrg({ onDone }) {
  const [f, setF] = useState({ org_name: '', org_type: 'restaurant', description: '', address: '', city: '', phone: '', email: '', license_number: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setError('')
    try { await api('/organizations', { method: 'POST', body: f }); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <form className="panel narrow" onSubmit={submit}>
      <h1>Register your organization</h1>
      <p className="muted">You'll become the admin of this organization and can start publishing food right away.</p>
      <label>Name<input value={f.org_name} onChange={set('org_name')} required /></label>
      <label>Type<select value={f.org_type} onChange={set('org_type')}>
        {['restaurant', 'bakery', 'supermarket', 'hotel', 'charity', 'other'].map((t) => <option key={t}>{t}</option>)}</select></label>
      <label>Description<textarea value={f.description} onChange={set('description')} /></label>
      <label>Address<input value={f.address} onChange={set('address')} /></label>
      <label>City<input value={f.city} onChange={set('city')} /></label>
      <label>Phone<input value={f.phone} onChange={set('phone')} /></label>
      <label>Email<input type="email" value={f.email} onChange={set('email')} /></label>
      <label>License number<input value={f.license_number} onChange={set('license_number')} /></label>
      {error && <p className="err">{error}</p>}
      <button className="btn big">Register</button>
    </form>
  )
}

export default function Dashboard() {
  const { user, isOrg, refresh } = useAuth()
  const [tab, setTab] = useState('listings')
  const [cats, setCats] = useState([])
  const [listings, setListings] = useState([])
  const [slots, setSlots] = useState([])
  const [res, setRes] = useState([])
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [slot, setSlot] = useState({ slot_date: today(), start_time: '17:00', end_time: '19:00', max_capacity: 10 })

  const member = isOrg && user.orgs.length > 0
  const load = () => {
    api('/categories').then(setCats)
    api('/my/listings').then(setListings)
    api('/my/slots').then(setSlots)
    api('/org/reservations').then(setRes)
  }
  useEffect(() => { if (member) load() }, [member])

  if (!member) return <RegisterOrg onDone={refresh} />
  const orgs = user.orgs
  const run = async (fn) => { setMsg(''); try { await fn(); load() } catch (e) { setMsg(e.message) } }
  const verified = orgs.some((o) => o.is_verified)

  return (
    <>
      <h1>{orgs.map((o) => o.org_name).join(', ')}</h1>
      {!verified && <p className="warn">⏳ Your organization isn't verified (the site owner may have paused it) — you can't publish listings right now.</p>}
      <div className="tabs">
        {['listings', 'slots', 'orders'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {msg && <p className="err">{msg}</p>}

      {tab === 'listings' && <>
        {verified && cats.length > 0 && <ListingForm orgs={orgs.filter((o) => o.is_verified)} cats={cats} onDone={load} />}
        <table><thead><tr><th>Title</th><th>Price</th><th>Qty</th><th>Expiry</th><th>Status</th><th></th></tr></thead>
          <tbody>{listings.map((l) => (
            <tr key={l.listing_id}><td>{l.title}</td><td>{l.is_donation ? 'Free' : l.discounted_price}</td><td>{l.quantity_available}</td>
              <td>{l.expiry_date}</td><td><span className={'tag ' + l.status}>{l.status}</span></td>
              <td><button className="btn ghost" onClick={() => run(() => api('/listings/' + l.listing_id, { method: 'DELETE' }))}>Remove</button></td></tr>))}
          </tbody></table>
      </>}

      {tab === 'slots' && <>
        <form className="panel inline" onSubmit={(e) => { e.preventDefault(); run(() => api('/slots', { method: 'POST', body: { ...slot, org_id: orgs[0].org_id } })) }}>
          <input type="date" value={slot.slot_date} onChange={(e) => setSlot({ ...slot, slot_date: e.target.value })} />
          <input type="time" value={slot.start_time} onChange={(e) => setSlot({ ...slot, start_time: e.target.value })} />
          <input type="time" value={slot.end_time} onChange={(e) => setSlot({ ...slot, end_time: e.target.value })} />
          <input type="number" min="1" value={slot.max_capacity} onChange={(e) => setSlot({ ...slot, max_capacity: e.target.value })} />
          <button className="btn">Add slot</button>
        </form>
        <table><thead><tr><th>Date</th><th>Time</th><th>Capacity</th><th>Available</th></tr></thead>
          <tbody>{slots.map((s) => (
            <tr key={s.slot_id}><td>{s.slot_date}</td><td>{s.start_time}–{s.end_time}</td><td>{s.max_capacity}</td>
              <td><button className="btn ghost" onClick={() => run(() => api('/slots/' + s.slot_id, { method: 'PATCH', body: { is_available: !s.is_available } }))}>{s.is_available ? 'Yes — close' : 'No — open'}</button></td></tr>))}
          </tbody></table>
      </>}

      {tab === 'orders' && <>
        <form className="panel inline" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api('/org/reservations/collect', { method: 'POST', body: { pickup_code: code } }); setMsg(''); setCode(''); alert('Collected ✔ ' + r.pickup_code) }) }}>
          <input placeholder="Enter pickup code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} />
          <button className="btn">Mark collected</button>
        </form>
        <table><thead><tr><th>Code</th><th>Customer</th><th>Slot</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{res.map((r) => (
            <tr key={r.reservation_id}><td><b>{r.pickup_code}</b></td><td>{r.customer?.full_name}<br /><small>{r.customer?.phone}</small></td>
              <td>{r.slot_date} {r.start_time}</td><td>{r.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}</td>
              <td>{r.total_amount}</td><td><span className={'tag ' + r.status}>{r.status}</span></td></tr>))}
          </tbody></table>
      </>}
    </>
  )
}
