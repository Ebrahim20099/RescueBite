import { Link } from 'react-router-dom'

export default function ListingCard({ l }) {
  const off = l.original_price > 0 ? Math.round((1 - l.discounted_price / l.original_price) * 100) : 0
  return (
    <Link to={`/listings/${l.listing_id}`} className="card">
      <div className="img" style={{ backgroundImage: l.image_url ? `url(${l.image_url})` : 'none' }}>
        {l.is_donation ? <span className="badge free">FREE</span> : off > 0 && <span className="badge">-{off}%</span>}
      </div>
      <div className="card-body">
        <small className="muted">{l.category_name} · {l.org_name}</small>
        <h3>{l.title}</h3>
        <div className="price">
          {l.is_donation ? <b>Free</b> : <><b>{l.discounted_price} EGP</b> <s>{l.original_price}</s></>}
        </div>
        <small className="muted">{l.quantity_available} left · expires {l.expiry_date}</small>
      </div>
    </Link>
  )
}
