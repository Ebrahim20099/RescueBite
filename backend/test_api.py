import os, tempfile
os.environ["RB_AUTO_VERIFY"] = "0"
os.environ["RB_DB"] = os.path.join(tempfile.mkdtemp(), "t.db")
import app as A, seed  # seed uses A.DB_PATH
c = A.app.test_client()
def tok(e, p="password123"): return {"Authorization": "Bearer " + c.post("/api/auth/login", json={"email": e, "password": p}).json["token"]}
ahmed, sara, admin = tok("ahmed@example.com"), tok("sara@bakery.com"), tok("admin@rescuebite.com")
ls = c.get("/api/listings").json; assert len(ls) == 6, len(ls)          # pending org's hidden / only verified
slots = c.get("/api/organizations/1/slots").json; assert slots
sid = slots[0]["slot_id"]
# BR-5 wrong org item
r = c.post("/api/reservations", json={"slot_id": sid, "items": [{"listing_id": 4, "quantity": 1}]}, headers=ahmed); assert r.status_code == 409, r.json
# BR-1 over quantity
r = c.post("/api/reservations", json={"slot_id": sid, "items": [{"listing_id": 1, "quantity": 99}]}, headers=ahmed); assert r.status_code == 409
# ok + merge duplicates (FR-11)
r = c.post("/api/reservations", json={"slot_id": sid, "items": [{"listing_id": 1, "quantity": 1}, {"listing_id": 1, "quantity": 2}, {"listing_id": 3, "quantity": 1}]}, headers=ahmed)
assert r.status_code == 201, r.json; j = r.json; assert j["total_amount"] == 150 and len(j["items"]) == 2 and len(j["pickup_code"]) == 6
assert c.get("/api/listings/1").json["quantity_available"] == 5
# collect by org
assert c.post("/api/org/reservations/collect", json={"pickup_code": j["pickup_code"]}, headers=sara).json["status"] == "collected"
# cancel restores stock
r2 = c.post("/api/reservations", json={"slot_id": sid, "items": [{"listing_id": 2, "quantity": 5}]}, headers=ahmed).json
assert c.get("/api/listings/2").json["status"] == "sold_out"
c.post(f"/api/reservations/{r2['reservation_id']}/cancel", headers=ahmed)
l2 = c.get("/api/listings/2").json; assert l2["quantity_available"] == 5 and l2["status"] == "available"
# BR-6 unverified org can't publish; verify then can
omar = tok("omar@resto.com")
# role/permission
assert c.post("/api/categories", json={"category_name": "X"}, headers=ahmed).status_code == 403
assert c.post("/api/categories", json={"category_name": "X"}, headers=admin).status_code == 201
# BR-4
r = c.post("/api/listings", json={"org_id": 1, "category_id": 1, "title": "t", "original_price": 10, "discounted_price": 20, "quantity_available": 1, "expiry_date": "2099-01-01"}, headers=sara); assert r.status_code == 400
# register + become member + unverified publish blocked
t = c.post("/api/auth/register", json={"full_name": "New", "email": "n@n.com", "password": "secret1"}).json["token"]; h = {"Authorization": "Bearer " + t}
o = c.post("/api/organizations", json={"org_name": "N", "org_type": "bakery"}, headers=h).json
r = c.post("/api/listings", json={"org_id": o["org_id"], "category_id": 1, "title": "t", "original_price": 10, "discounted_price": 5, "quantity_available": 1, "expiry_date": "2099-01-01"}, headers=h); assert r.status_code == 403
c.patch(f"/api/admin/organizations/{o['org_id']}/verify", json={}, headers=admin)
r = c.post("/api/listings", json={"org_id": o["org_id"], "category_id": 1, "title": "t", "original_price": 10, "discounted_price": 5, "quantity_available": 1, "expiry_date": "2099-01-01"}, headers=h); assert r.status_code == 201, r.json
# slot capacity BR-3
s = c.post("/api/slots", json={"org_id": o["org_id"], "slot_date": "2099-01-01", "start_time": "10:00", "end_time": "11:00", "max_capacity": 1}, headers=h).json
lid = r.json["listing_id"]
ok = c.post("/api/reservations", json={"slot_id": s["slot_id"], "items": [{"listing_id": lid, "quantity": 1}]}, headers=ahmed); assert ok.status_code == 201, ok.json
full = c.post("/api/reservations", json={"slot_id": s["slot_id"], "items": [{"listing_id": lid, "quantity": 1}]}, headers=ahmed); assert full.status_code == 409
print("ALL TESTS PASSED")

# --- admin manages products ---
adm = tok("admin@rescuebite.com")
r = c.post("/api/listings", json={"org_id": 2, "category_id": 2, "title": "Admin added", "original_price": 100, "discounted_price": 40, "quantity_available": 3, "expiry_date": "2099-01-01"}, headers=adm)
assert r.status_code == 201, r.json
aid = r.json["listing_id"]
assert c.put(f"/api/listings/{aid}", json={"quantity_available": 9}, headers=adm).json["quantity_available"] == 9
assert any(x["listing_id"] == aid for x in c.get("/api/admin/listings", headers=adm).json)
assert c.get("/api/admin/listings", headers=ahmed).status_code == 403
assert c.delete(f"/api/listings/{aid}", headers=adm).status_code == 200
# admin still can't publish for an unverified org (BR-6)
r = c.post("/api/listings", json={"org_id": 3, "category_id": 2, "title": "x", "original_price": 10, "discounted_price": 5, "quantity_available": 1, "expiry_date": "2099-01-01"}, headers=adm); assert r.status_code == 403
print("ADMIN TESTS PASSED")

# --- two kinds of admin ---
os.environ["RB_AUTO_VERIFY"] = "1"
t2 = c.post("/api/auth/register", json={"full_name": "Chef", "email": "chef@x.com", "password": "secret1"}).json["token"]; h2 = {"Authorization": "Bearer " + t2}
o2 = c.post("/api/organizations", json={"org_name": "Chef Place", "org_type": "restaurant"}, headers=h2).json
assert o2["is_verified"] == 1
me = c.get("/api/auth/me", headers=h2).json; assert "org_admin" in me["roles"] and "admin" not in me["roles"]
r = c.post("/api/listings", json={"org_id": o2["org_id"], "category_id": 1, "title": "Soup", "original_price": 30, "discounted_price": 10, "quantity_available": 4, "expiry_date": "2099-01-01"}, headers=h2); assert r.status_code == 201, r.json
# restaurant admin cannot touch another org, nor site-admin endpoints
assert c.post("/api/listings", json={"org_id": 1, "category_id": 1, "title": "x", "original_price": 3, "discounted_price": 1, "quantity_available": 1, "expiry_date": "2099-01-01"}, headers=h2).status_code == 403
assert c.get("/api/admin/listings", headers=h2).status_code == 403
assert c.patch(f"/api/admin/organizations/{o2['org_id']}/verify", json={}, headers=h2).status_code == 403
# site owner can revoke -> publishing blocked again
c.patch(f"/api/admin/organizations/{o2['org_id']}/verify", json={"is_verified": False}, headers=adm)
assert c.post("/api/listings", json={"org_id": o2["org_id"], "category_id": 1, "title": "Soup2", "original_price": 30, "discounted_price": 10, "quantity_available": 4, "expiry_date": "2099-01-01"}, headers=h2).status_code == 403
print("TWO-ADMIN TESTS PASSED")
