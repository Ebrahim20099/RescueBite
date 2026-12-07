import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import ListingCard from '../components/ListingCard.jsx'
import HeroSlider from '../components/heroSlider.jsx'
import TrustedPartners from '../components/trus.jsx'

export default function Home() {
  const [stats, setStats] = useState(null)
  const [items, setItems] = useState([])
  useEffect(() => {
    api('/stats').then(setStats).catch(() => {})
    api('/listings?sort=expiry').then((d) => setItems(d.slice(0, 4))).catch(() => {})
  }, [])
  return (
    <>
        <HeroSlider/>
      {stats && (
        <section className="stats">
          <div><b>{stats.meals_rescued}</b><span>items rescued</span></div>
          <div><b>{stats.organizations}</b><span>partner organizations</span></div>
          <div><b>{stats.users}</b><span>members</span></div>
        </section>
      )}
      <TrustedPartners/>
      <h2>Ending soon</h2>
      <div className="grid">{items.map((l) => <ListingCard key={l.listing_id} l={l} />)}</div>
      <section className="steps">
        <div><span>1</span><h4>Browse</h4><p>Find discounted or free surplus food.</p></div>
        <div><span>2</span><h4>Reserve</h4><p>Pick a pickup slot and pay online.</p></div>
        <div><span>3</span><h4>Collect</h4><p>Show your pickup code and enjoy.</p></div>
      </section>
    </>
  )
}
