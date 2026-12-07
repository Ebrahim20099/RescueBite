import { useEffect, useState } from 'react'
import { api } from '../api'
import ListingCard from '../components/ListingCard.jsx'

export default function Listings() {
  const [cats, setCats] = useState([])
  const [items, setItems] = useState([])
  const [f, setF] = useState({ search: '', category_id: '', donation: '', max_price: '', sort: 'expiry' })
  const [loading, setLoading] = useState(true)

  useEffect(() => { api('/categories').then(setCats) }, [])
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '')).toString()
    setLoading(true)
    const t = setTimeout(() => api('/listings?' + qs).then(setItems).finally(() => setLoading(false)), 250)
    return () => clearTimeout(t)
  }, [f])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  return (
    <>
      <h1>Browse food</h1>
      <div className="filters">
        <input placeholder="Search…" value={f.search} onChange={set('search')} />
        <select value={f.category_id} onChange={set('category_id')}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c.category_id} value={c.category_id}>{c.icon_url} {c.category_name}</option>)}
        </select>
        <select value={f.donation} onChange={set('donation')}>
          <option value="">Paid & free</option><option value="1">Free only</option><option value="0">Paid only</option>
        </select>
        <input type="number" min="0" placeholder="Max price" value={f.max_price} onChange={set('max_price')} />
        <select value={f.sort} onChange={set('sort')}>
          <option value="expiry">Expiring soon</option><option value="price">Lowest price</option><option value="new">Newest</option>
        </select>
      </div>
      {loading ? <p className="center">Loading…</p> : items.length === 0 ? <p className="center">No listings match.</p> :
        <div className="grid">{items.map((l) => <ListingCard key={l.listing_id} l={l} />)}</div>}
    </>
  )
}
