import { useEffect, useState } from 'react'
import { api } from '../api'
import ListingForm from '../components/ListingForm.jsx'

export default function Admin() {
  const [tab, setTab] = useState('products')
  const [orgs, setOrgs] = useState([])
  const [cats, setCats] = useState([])
  const [products, setProducts] = useState([])
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = () => {
    api('/admin/organizations').then(setOrgs)
    api('/categories').then(setCats)
    api('/admin/listings').then(setProducts)
  }
  useEffect(load, [])
  const run = async (fn) => { setError(''); try { await fn(); load() } catch (e) { setError(e.message) } }

  const toggle = (o) => run(() => api(`/admin/organizations/${o.org_id}/verify`, { method: 'PATCH', body: { is_verified: !o.is_verified } }))
  const addCat = (e) => { e.preventDefault(); run(async () => { await api('/categories', { method: 'POST', body: { category_name: name } }); setName('') }) }
  const setQty = (p) => {
    const v = prompt(`New quantity for "${p.title}"`, p.quantity_available)
    if (v === null || v === '' || isNaN(v) || Number(v) < 0) return
    run(() => api('/listings/' + p.listing_id, { method: 'PUT', body: { quantity_available: Number(v) } }))
  }
  const remove = (p) => confirm(`Remove "${p.title}"?`) && run(() => api('/listings/' + p.listing_id, { method: 'DELETE' }))

  const verified = orgs.filter((o) => o.is_verified)

  return (
    <>
      <h1>Admin</h1>
      <div className="tabs">
        {['products', 'organizations', 'categories'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {error && <p className="err">{error}</p>}

      {tab === 'products' && <>
        {verified.length === 0 || cats.length === 0
          ? <p className="warn">You need at least one verified organization and one category before adding products.</p>
          : <ListingForm key={products.length} orgs={verified} cats={cats} onDone={load} />}
        <h2>All products ({products.length})</h2>
        <table>
          <thead><tr><th>Product</th><th>Organization</th><th>Category</th><th>Price</th><th>Qty</th><th>Expiry</th><th>Status</th><th></th></tr></thead>
          <tbody>{products.map((p) => (
            <tr key={p.listing_id}>
              <td>{p.title}</td><td>{p.org_name}</td><td>{p.category_name}</td>
              <td>{p.is_donation ? 'Free' : `${p.discounted_price} / ${p.original_price}`}</td>
              <td>{p.quantity_available}</td><td>{p.expiry_date}</td>
              <td><span className={'tag ' + p.status}>{p.status}</span></td>
              <td>
                <button className="btn ghost" onClick={() => setQty(p)}>Qty</button>{' '}
                <button className="btn ghost" onClick={() => remove(p)}>Remove</button>
              </td>
            </tr>))}
          </tbody>
        </table>
      </>}

      {tab === 'organizations' && (
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>City</th><th>License</th><th>Verified</th><th></th></tr></thead>
          <tbody>{orgs.map((o) => (
            <tr key={o.org_id}><td>{o.org_name}</td><td>{o.org_type}</td><td>{o.city}</td><td>{o.license_number}</td>
              <td>{o.is_verified ? '✅' : '⏳'}</td>
              <td><button className="btn ghost" onClick={() => toggle(o)}>{o.is_verified ? 'Revoke' : 'Verify'}</button></td></tr>))}
          </tbody>
        </table>
      )}

      {tab === 'categories' && <>
        <p>{cats.map((c) => <span className="tag" key={c.category_id}>{c.icon_url} {c.category_name}</span>)}</p>
        <form className="inline" onSubmit={addCat}>
          <input placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn">Add</button>
        </form>
      </>}
    </>
  )
}
