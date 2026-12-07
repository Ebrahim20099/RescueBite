import { useState } from 'react'
import { api } from '../api'

const today = () => new Date().toISOString().slice(0, 10)

export default function ListingForm({ orgs, cats, onDone }) {
  const [f, setF] = useState({ org_id: orgs[0]?.org_id, category_id: cats[0]?.category_id, title: '', description: '', original_price: 100, discounted_price: 50, quantity_available: 5, is_donation: false, expiry_date: today(), image_url: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setError('')
    try { await api('/listings', { method: 'POST', body: f }); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <form className="panel" onSubmit={submit}>
      <h3>New listing</h3>
      <div className="two">
        <label>Organization<select value={f.org_id} onChange={set('org_id')}>{orgs.map((o) => <option key={o.org_id} value={o.org_id}>{o.org_name}</option>)}</select></label>
        <label>Category<select value={f.category_id} onChange={set('category_id')}>{cats.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select></label>
        <label>Title<input value={f.title} onChange={set('title')} required /></label>
        <label>Image URL<input value={f.image_url} onChange={set('image_url')} /></label>
        <label>Original price<input type="number" min="0" value={f.original_price} onChange={set('original_price')} /></label>
        <label>Discounted price<input type="number" min="0" disabled={f.is_donation} value={f.is_donation ? 0 : f.discounted_price} onChange={set('discounted_price')} /></label>
        <label>Quantity<input type="number" min="1" value={f.quantity_available} onChange={set('quantity_available')} /></label>
        <label>Expiry date<input type="date" value={f.expiry_date} onChange={set('expiry_date')} required /></label>
      </div>
      <label>Description<textarea value={f.description} onChange={set('description')} /></label>
      <label className="check"><input type="checkbox" checked={f.is_donation} onChange={set('is_donation')} /> Donation (free)</label>
      {error && <p className="err">{error}</p>}
      <button className="btn">Publish</button>
    </form>
  )
}
