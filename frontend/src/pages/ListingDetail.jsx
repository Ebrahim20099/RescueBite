import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth.jsx'

export default function ListingDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const [l, setL] = useState(null)
  const [slots, setSlots] = useState([])
  const [slot, setSlot] = useState('')
  const [qty, setQty] = useState(1)
  const [method, setMethod] = useState('card')
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [done, setDone] = useState(null)

  useEffect(() => {
    api('/listings/' + id).then((d) => {
      setL(d)
      api(`/organizations/${d.org_id}/slots`).then((s) => { setSlots(s); if (s[0]) setSlot(String(s[0].slot_id)) })
    }).catch((e) => setMsg({ type: 'err', text: e.message }))
  }, [id])

  if (!l) return <p className="center">{msg.text || 'Loading…'}</p>
  const unit = l.is_donation ? 0 : l.discounted_price
  const total = unit * qty

  const reserve = async () => {
    setMsg({ type: '', text: '' })
    try {
      setDone(await api('/reservations', { method: 'POST', body: {
        slot_id: Number(slot), payment_method: total === 0 ? 'free' : method, items: [{ listing_id: l.listing_id, quantity: Number(qty) }] } }))
    } catch (e) { setMsg({ type: 'err', text: e.message }) }
  }

  if (done) return (
    <div className="panel center">
      <h1>✅ Reserved!</h1>
      <p>Show this code when you pick up:</p>
      <div className="code">{done.pickup_code}</div>
      <p>{done.org_name} · {done.slot_date} · {done.start_time}–{done.end_time}</p>
      <p>Total: <b>{done.total_amount} EGP</b> ({done.payment.payment_status})</p>
      <button className="btn" onClick={() => nav('/reservations')}>View my orders</button>
    </div>
  )

  return (
    <div className="detail">
      <div className="img big" style={{ backgroundImage: l.image_url ? `url(${l.image_url})` : 'none' }} />
      <div className="panel">
        <small className="muted">{l.category_name} · {l.org_name}, {l.city}</small>
        <h1>{l.title}</h1>
        <p>{l.description}</p>
        <p className="price big">{l.is_donation ? <b>Free</b> : <><b>{l.discounted_price} EGP</b> <s>{l.original_price}</s></>}</p>
        <p className="muted">{l.quantity_available} available · expires {l.expiry_date}</p>
        {!user ? <p><a href="/login">Log in</a> to reserve.</p> : slots.length === 0 ? <p className="err">No pickup slots available right now.</p> : (
          <>
            <label>Pickup slot
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((s) => <option key={s.slot_id} value={s.slot_id}>{s.slot_date} · {s.start_time}–{s.end_time} ({s.spots_left} spots left)</option>)}
              </select>
            </label>
            <label>Quantity
              <input type="number" min="1" max={l.quantity_available} value={qty} onChange={(e) => setQty(e.target.value)} />
            </label>
            {total > 0 && (
              <label>Payment
                <select value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="card">Card</option><option value="wallet">Wallet</option><option value="cash_on_pickup">Cash on pickup</option>
                </select>
              </label>
            )}
            <p><b>Total: {total} EGP</b></p>
            {msg.text && <p className="err">{msg.text}</p>}
            <button className="btn big" onClick={reserve}>Reserve</button>
            {total > 0 && method !== 'cash_on_pickup' && <p className="muted small">Demo: payment is simulated, no card data is stored.</p>}
          </>
        )}
      </div>
    </div>
  )
}
