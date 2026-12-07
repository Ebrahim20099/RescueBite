# RescueBite — Flask + React + SQLite

## Run (two terminals)
**Backend**
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate      # Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt
python seed.py        # creates rescuebite.db with demo data
python app.py         # http://127.0.0.1:5000
```
**Frontend**
```bash
cd frontend
npm install
npm run dev           # http://localhost:5173  (proxies /api to :5000)
```
Demo logins (password `password123`): `admin@rescuebite.com`, `sara@bakery.com`, `omar@resto.com`, `ahmed@example.com`.

`python test_api.py` runs the business-rule tests (uses a temp DB).
Production-like: `npm run build` then open http://127.0.0.1:5000 (Flask serves `frontend/dist`).

## Roles
- **Site owner (`admin`)** — manages everything from `/admin`: add products for any organization, verify/revoke organizations, manage categories.
  Make your own account the owner: register on the site, then `cd backend && python make_admin.py you@email.com`.
- **Restaurant admin (`org_admin`)** — anyone who registers an organization. Manages only their own organization from "Restaurant admin": products, pickup slots, orders, pickup-code check-in. New organizations are auto-verified; set `RB_AUTO_VERIFY=0` to require manual verification by the site owner.
- **Staff (`member`)** — added to an organization by its admin.
- **User (`user`)** — everyone; browses and reserves.
