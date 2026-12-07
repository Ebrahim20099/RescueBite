import { useEffect, useState } from 'react'
import { api } from '../api'

export default function MyReservations() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const load = () => api('/my/reservations').then(setList).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])
  const cancel = async (id) => {
    if (!confirm('Cancel this reservation?')) return
    try { await api(`/reservations/${id}/cancel`, { method: 'POST' }); load() } catch (e) { setError(e.message) }
  }
  if (!list) return <p className="center">{error || 'Loading…'}</p>
  return (
    <>
      <h1>My orders</h1>
      {error && <p className="err">{error}</p>}
      {list.length === 0 && <p className="center">No orders yet.</p>}
      {list.map((r) => (
        <div className="panel row" key={r.reservation_id}>
          <div>
            <h3>{r.org_name} <span className={'tag ' + r.status}>{r.status}</span></h3>
            <p className="muted">{r.slot_date} · {r.start_time}–{r.end_time} · {r.address}, {r.city}</p>
            <ul>{r.items.map((i) => <li key={i.item_id}>{i.quantity} × {i.title} @ {i.unit_price} EGP</li>)}</ul>
            <p>Total <b>{r.total_amount} EGP</b> · payment: {r.payment?.payment_method} ({r.payment?.payment_status})</p>
          </div>
          <div className="right">
            <div className="code small">{r.pickup_code}</div>
            {['pending', 'confirmed'].includes(r.status) && <button className="btn ghost" onClick={() => cancel(r.reservation_id)}>Cancel</button>}
          </div>
        </div>
      ))}
    </>
  )
}
