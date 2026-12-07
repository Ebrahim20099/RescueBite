import os, sqlite3, secrets, string, datetime as dt
from functools import wraps
import jwt
from flask import Flask, g, jsonify, request, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("RB_DB", os.path.join(BASE, "rescuebite.db"))
SCHEMA = os.path.join(BASE, "..", "database", "schema.sql")
SECRET = os.environ.get("RB_SECRET", "dev-secret-change-me-please-32-bytes!!")
DIST = os.path.join(BASE, "..", "frontend", "dist")

app = Flask(__name__, static_folder=None)

ORG_ROLES = ["org_admin", "member"]            # may manage an organization they belong to
MANAGER_ROLES = ORG_ROLES + ["admin"]          # ...or anything, for the site owner


def auto_verify():
    return os.environ.get("RB_AUTO_VERIFY", "1") == "1"


# ---------- db ----------
def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH, timeout=10)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(_):
    d = g.pop("db", None)
    if d:
        d.close()


def init_db():
    c = sqlite3.connect(DB_PATH)
    with open(SCHEMA, encoding="utf-8") as f:
        c.executescript(f.read())
    for r, d in [("user", "Browse, reserve and collect food"),
                 ("member", "Staff of an organization (added by its admin)"),
                 ("org_admin", "Restaurant/organization admin: manages its own listings, slots and orders"),
                 ("admin", "Site owner (super admin): manages everything")]:
        c.execute("INSERT OR IGNORE INTO roles(role_name,description) VALUES(?,?)", (r, d))
    c.commit(); c.close()


def rows(q, a=()):
    return [dict(r) for r in db().execute(q, a).fetchall()]


def one(q, a=()):
    r = db().execute(q, a).fetchone()
    return dict(r) if r else None


def err(msg, code=400):
    return jsonify(error=msg), code


# ---------- auth ----------
def make_token(uid):
    return jwt.encode({"uid": uid, "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=7)},
                      SECRET, algorithm="HS256")


def user_roles(uid):
    return [r["role_name"] for r in rows(
        "SELECT r.role_name FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=?", (uid,))]


def user_orgs(uid):
    return rows("""SELECT o.org_id,o.org_name,o.is_verified,m.member_role FROM organization_members m
                   JOIN organizations o ON o.org_id=m.org_id WHERE m.user_id=?""", (uid,))


def public_user(uid):
    u = one("SELECT user_id,full_name,email,phone,gender FROM users WHERE user_id=?", (uid,))
    u["roles"] = user_roles(uid)
    u["orgs"] = user_orgs(uid)
    return u


def auth(roles=None):
    def deco(fn):
        @wraps(fn)
        def w(*a, **k):
            h = request.headers.get("Authorization", "")
            if not h.startswith("Bearer "):
                return err("Authentication required", 401)
            try:
                uid = jwt.decode(h[7:], SECRET, algorithms=["HS256"])["uid"]
            except jwt.PyJWTError:
                return err("Invalid or expired token", 401)
            if not one("SELECT 1 x FROM users WHERE user_id=?", (uid,)):
                return err("User not found", 401)
            g.uid = uid
            g.roles = user_roles(uid)
            if roles and not set(roles) & set(g.roles):
                return err("Forbidden", 403)
            return fn(*a, **k)
        return w
    return deco


def assign_role(uid, name):
    db().execute("""INSERT OR IGNORE INTO user_roles(user_id,role_id)
                    SELECT ?,role_id FROM roles WHERE role_name=?""", (uid, name))


def is_org_member(uid, org_id):
    return one("SELECT 1 x FROM organization_members WHERE user_id=? AND org_id=?", (uid, org_id)) is not None


def can_manage(org_id):
    """Org members manage their own org; admins manage every org."""
    return "admin" in g.roles or is_org_member(g.uid, org_id)


@app.post("/api/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    name, email, pw = (d.get("full_name") or "").strip(), (d.get("email") or "").strip(), d.get("password") or ""
    if not name or "@" not in email or len(pw) < 6:
        return err("Name, valid email and password (6+ chars) are required")
    if one("SELECT 1 x FROM users WHERE email=?", (email,)):
        return err("Email already registered", 409)
    cur = db().execute("INSERT INTO users(full_name,email,password_hash,phone,gender) VALUES(?,?,?,?,?)",
                       (name, email, generate_password_hash(pw), d.get("phone"), d.get("gender") or None))
    assign_role(cur.lastrowid, "user")
    db().commit()
    return jsonify(token=make_token(cur.lastrowid), user=public_user(cur.lastrowid)), 201


@app.post("/api/auth/login")
def login():
    d = request.get_json(silent=True) or {}
    u = one("SELECT * FROM users WHERE email=?", ((d.get("email") or "").strip(),))
    if not u or not check_password_hash(u["password_hash"], d.get("password") or ""):
        return err("Wrong email or password", 401)
    return jsonify(token=make_token(u["user_id"]), user=public_user(u["user_id"]))


@app.get("/api/auth/me")
@auth()
def me():
    return jsonify(public_user(g.uid))


# ---------- categories ----------
@app.get("/api/categories")
def categories():
    return jsonify(rows("SELECT * FROM categories ORDER BY category_name"))


@app.post("/api/categories")
@auth(["admin"])
def add_category():
    d = request.get_json(silent=True) or {}
    if not d.get("category_name"):
        return err("category_name required")
    try:
        cur = db().execute("INSERT INTO categories(category_name,description,icon_url) VALUES(?,?,?)",
                           (d["category_name"], d.get("description"), d.get("icon_url")))
        db().commit()
    except sqlite3.IntegrityError:
        return err("Category exists", 409)
    return jsonify(one("SELECT * FROM categories WHERE category_id=?", (cur.lastrowid,))), 201


# ---------- organizations ----------
@app.get("/api/organizations")
def orgs():
    return jsonify(rows("""SELECT org_id,org_name,org_type,description,address,city,phone,email,is_verified
                           FROM organizations WHERE is_verified=1 ORDER BY org_name"""))


@app.get("/api/organizations/<int:oid>")
def org_get(oid):
    o = one("SELECT * FROM organizations WHERE org_id=?", (oid,))
    return jsonify(o) if o else err("Not found", 404)


@app.post("/api/organizations")
@auth()
def org_create():
    d = request.get_json(silent=True) or {}
    if not d.get("org_name") or d.get("org_type") not in ("restaurant", "bakery", "supermarket", "hotel", "charity", "other"):
        return err("org_name and valid org_type required")
    try:
        cur = db().execute("""INSERT INTO organizations(org_name,org_type,description,address,city,phone,email,license_number,is_verified)
                              VALUES(?,?,?,?,?,?,?,?,?)""",
                           (d["org_name"], d["org_type"], d.get("description"), d.get("address"), d.get("city"),
                            d.get("phone"), d.get("email"), d.get("license_number") or None, 1 if auto_verify() else 0))
    except sqlite3.IntegrityError:
        return err("License number already used", 409)
    db().execute("INSERT INTO organization_members(org_id,user_id,member_role) VALUES(?,?,'owner')", (cur.lastrowid, g.uid))
    assign_role(g.uid, "org_admin")
    db().commit()
    return jsonify(one("SELECT * FROM organizations WHERE org_id=?", (cur.lastrowid,))), 201


@app.post("/api/organizations/<int:oid>/members")
@auth()
def add_member(oid):
    m = one("SELECT member_role FROM organization_members WHERE org_id=? AND user_id=?", (oid, g.uid))
    if not m or m["member_role"] not in ("owner", "manager"):
        return err("Only owner/manager can add members", 403)
    d = request.get_json(silent=True) or {}
    u = one("SELECT user_id FROM users WHERE email=?", ((d.get("email") or "").strip(),))
    if not u:
        return err("No user with that email", 404)
    role = d.get("member_role", "staff")
    if role not in ("manager", "staff"):
        return err("member_role must be manager or staff")
    try:
        db().execute("INSERT INTO organization_members(org_id,user_id,member_role) VALUES(?,?,?)", (oid, u["user_id"], role))
    except sqlite3.IntegrityError:
        return err("Already a member", 409)
    assign_role(u["user_id"], "member")
    db().commit()
    return jsonify(ok=True), 201


@app.get("/api/admin/organizations")
@auth(["admin"])
def admin_orgs():
    return jsonify(rows("SELECT * FROM organizations ORDER BY is_verified, created_at DESC"))


@app.patch("/api/admin/organizations/<int:oid>/verify")
@auth(["admin"])
def verify(oid):
    v = 1 if (request.get_json(silent=True) or {}).get("is_verified", True) else 0
    db().execute("UPDATE organizations SET is_verified=? WHERE org_id=?", (v, oid))
    db().commit()
    return jsonify(ok=True, is_verified=v)


@app.get("/api/admin/listings")
@auth(["admin"])
def admin_listings():
    return jsonify(rows(f"{LISTING_SELECT} WHERE l.status!='removed' ORDER BY l.created_at DESC, l.listing_id DESC"))


# ---------- listings ----------
def expire_old():
    today = dt.date.today().isoformat()
    db().execute("UPDATE food_listings SET status='expired' WHERE status='available' AND expiry_date < ?", (today,))
    db().commit()


LISTING_SELECT = """SELECT l.*, o.org_name, o.city, c.category_name,
    (SELECT image_url FROM food_images i WHERE i.listing_id=l.listing_id ORDER BY is_primary DESC, image_id LIMIT 1) AS image_url
    FROM food_listings l JOIN organizations o ON o.org_id=l.org_id JOIN categories c ON c.category_id=l.category_id"""


@app.get("/api/listings")
def listings():
    expire_old()
    w, a = ["l.status='available'", "l.quantity_available>0", "o.is_verified=1"], []
    q = request.args
    if q.get("category_id"):
        w.append("l.category_id=?"); a.append(q["category_id"])
    if q.get("org_id"):
        w.append("l.org_id=?"); a.append(q["org_id"])
    if q.get("donation") in ("0", "1"):
        w.append("l.is_donation=?"); a.append(q["donation"])
    if q.get("max_price"):
        w.append("l.discounted_price<=?"); a.append(q["max_price"])
    if q.get("search"):
        w.append("(l.title LIKE ? OR l.description LIKE ?)"); a += [f"%{q['search']}%"] * 2
    order = {"price": "l.discounted_price", "expiry": "l.expiry_date", "new": "l.created_at DESC"}.get(q.get("sort"), "l.expiry_date")
    return jsonify(rows(f"{LISTING_SELECT} WHERE {' AND '.join(w)} ORDER BY {order}", a))


@app.get("/api/listings/<int:lid>")
def listing(lid):
    l = one(f"{LISTING_SELECT} WHERE l.listing_id=?", (lid,))
    if not l:
        return err("Not found", 404)
    l["images"] = rows("SELECT * FROM food_images WHERE listing_id=? ORDER BY is_primary DESC", (lid,))
    return jsonify(l)


def listing_payload(d, partial=False):
    orig = float(d.get("original_price", 0) or 0)
    is_don = 1 if d.get("is_donation") else 0
    disc = 0.0 if is_don else float(d.get("discounted_price", orig) or 0)
    qty = int(d.get("quantity_available", 0) or 0)
    if orig < 0 or disc < 0 or qty < 0:
        raise ValueError("Negative values not allowed")
    if disc > orig:
        raise ValueError("Discounted price cannot exceed original price")
    if not d.get("title") or not d.get("category_id") or not d.get("expiry_date"):
        raise ValueError("title, category_id and expiry_date are required")
    return orig, disc, qty, is_don


@app.post("/api/listings")
@auth(MANAGER_ROLES)
def listing_create():
    d = request.get_json(silent=True) or {}
    oid = d.get("org_id")
    if not oid or not can_manage(oid):
        return err("You are not a member of this organization", 403)
    if not one("SELECT 1 x FROM organizations WHERE org_id=? AND is_verified=1", (oid,)):
        return err("Only verified organizations can publish listings", 403)
    try:
        orig, disc, qty, is_don = listing_payload(d)
    except (ValueError, TypeError) as e:
        return err(str(e))
    cur = db().execute("""INSERT INTO food_listings(org_id,category_id,title,description,original_price,discounted_price,
                          quantity_available,is_donation,expiry_date,status) VALUES(?,?,?,?,?,?,?,?,?,?)""",
                       (oid, d["category_id"], d["title"], d.get("description"), orig, disc, qty, is_don, d["expiry_date"],
                        "available" if qty > 0 else "sold_out"))
    if d.get("image_url"):
        db().execute("INSERT INTO food_images(listing_id,image_url,is_primary) VALUES(?,?,1)", (cur.lastrowid, d["image_url"]))
    db().commit()
    return jsonify(one(f"{LISTING_SELECT} WHERE l.listing_id=?", (cur.lastrowid,))), 201


@app.put("/api/listings/<int:lid>")
@auth(MANAGER_ROLES)
def listing_update(lid):
    cur = one("SELECT * FROM food_listings WHERE listing_id=?", (lid,))
    if not cur:
        return err("Not found", 404)
    if not can_manage(cur["org_id"]):
        return err("Forbidden", 403)
    d = {**cur, **(request.get_json(silent=True) or {})}
    try:
        orig, disc, qty, is_don = listing_payload(d)
    except (ValueError, TypeError) as e:
        return err(str(e))
    status = d.get("status", cur["status"])
    if status not in ("available", "sold_out", "expired", "removed"):
        return err("Invalid status")
    if status == "available" and qty == 0:
        status = "sold_out"
    db().execute("""UPDATE food_listings SET category_id=?,title=?,description=?,original_price=?,discounted_price=?,
                    quantity_available=?,is_donation=?,expiry_date=?,status=? WHERE listing_id=?""",
                 (d["category_id"], d["title"], d.get("description"), orig, disc, qty, is_don, d["expiry_date"], status, lid))
    db().commit()
    return jsonify(one(f"{LISTING_SELECT} WHERE l.listing_id=?", (lid,)))


@app.delete("/api/listings/<int:lid>")
@auth(MANAGER_ROLES)
def listing_delete(lid):
    cur = one("SELECT org_id FROM food_listings WHERE listing_id=?", (lid,))
    if not cur:
        return err("Not found", 404)
    if not can_manage(cur["org_id"]):
        return err("Forbidden", 403)
    db().execute("UPDATE food_listings SET status='removed' WHERE listing_id=?", (lid,))
    db().commit()
    return jsonify(ok=True)


@app.get("/api/my/listings")
@auth(ORG_ROLES)
def my_listings():
    return jsonify(rows(f"""{LISTING_SELECT} WHERE l.org_id IN
        (SELECT org_id FROM organization_members WHERE user_id=?) AND l.status!='removed' ORDER BY l.created_at DESC""", (g.uid,)))


@app.post("/api/listings/<int:lid>/images")
@auth(MANAGER_ROLES)
def add_image(lid):
    cur = one("SELECT org_id FROM food_listings WHERE listing_id=?", (lid,))
    if not cur or not can_manage(cur["org_id"]):
        return err("Forbidden", 403)
    d = request.get_json(silent=True) or {}
    if not d.get("image_url"):
        return err("image_url required")
    primary = 1 if d.get("is_primary") else 0
    if primary:
        db().execute("UPDATE food_images SET is_primary=0 WHERE listing_id=?", (lid,))
    elif not one("SELECT 1 x FROM food_images WHERE listing_id=? AND is_primary=1", (lid,)):
        primary = 1
    db().execute("INSERT INTO food_images(listing_id,image_url,is_primary) VALUES(?,?,?)", (lid, d["image_url"], primary))
    db().commit()
    return jsonify(ok=True), 201


# ---------- pickup slots ----------
@app.get("/api/organizations/<int:oid>/slots")
def slots(oid):
    today = dt.date.today().isoformat()
    return jsonify(rows("""SELECT s.*, s.max_capacity -
        (SELECT COUNT(*) FROM reservations r WHERE r.slot_id=s.slot_id AND r.status!='cancelled') AS spots_left
        FROM pickup_slots s WHERE s.org_id=? AND s.is_available=1 AND s.slot_date>=? ORDER BY slot_date,start_time""",
                       (oid, today)))


@app.post("/api/slots")
@auth(ORG_ROLES)
def slot_create():
    d = request.get_json(silent=True) or {}
    oid = d.get("org_id")
    if not oid or not is_org_member(g.uid, oid):
        return err("Forbidden", 403)
    try:
        cap = int(d.get("max_capacity", 0))
        assert d["slot_date"] and d["start_time"] and d["end_time"] and cap > 0 and d["end_time"] > d["start_time"]
    except Exception:
        return err("slot_date, start_time < end_time and max_capacity > 0 required")
    try:
        cur = db().execute("INSERT INTO pickup_slots(org_id,slot_date,start_time,end_time,max_capacity) VALUES(?,?,?,?,?)",
                           (oid, d["slot_date"], d["start_time"], d["end_time"], cap))
        db().commit()
    except sqlite3.IntegrityError:
        return err("Slot already exists", 409)
    return jsonify(one("SELECT * FROM pickup_slots WHERE slot_id=?", (cur.lastrowid,))), 201


@app.patch("/api/slots/<int:sid>")
@auth(ORG_ROLES)
def slot_toggle(sid):
    s = one("SELECT * FROM pickup_slots WHERE slot_id=?", (sid,))
    if not s or not is_org_member(g.uid, s["org_id"]):
        return err("Forbidden", 403)
    v = 1 if (request.get_json(silent=True) or {}).get("is_available", True) else 0
    db().execute("UPDATE pickup_slots SET is_available=? WHERE slot_id=?", (v, sid))
    db().commit()
    return jsonify(ok=True)


@app.get("/api/my/slots")
@auth(ORG_ROLES)
def my_slots():
    return jsonify(rows("""SELECT s.*, o.org_name FROM pickup_slots s JOIN organizations o ON o.org_id=s.org_id
        WHERE s.org_id IN (SELECT org_id FROM organization_members WHERE user_id=?) ORDER BY slot_date DESC, start_time""", (g.uid,)))


# ---------- reservations ----------
def new_code():
    alpha = string.ascii_uppercase + string.digits
    while True:
        c = "".join(secrets.choice(alpha) for _ in range(6))
        if not one("SELECT 1 x FROM reservations WHERE pickup_code=?", (c,)):
            return c


@app.post("/api/reservations")
@auth()
def reserve():
    d = request.get_json(silent=True) or {}
    items, slot_id = d.get("items") or [], d.get("slot_id")
    method = d.get("payment_method", "card")
    if not items or not slot_id:
        return err("slot_id and items are required")
    merged = {}
    for it in items:                      # FR-11: listing appears once per reservation
        try:
            lid, q = int(it["listing_id"]), int(it["quantity"])
        except Exception:
            return err("Invalid items")
        if q <= 0:
            return err("Quantity must be positive")
        merged[lid] = merged.get(lid, 0) + q
    conn = db()
    try:
        conn.execute("BEGIN IMMEDIATE")   # NFR-3: serialise stock/capacity updates
        slot = conn.execute("SELECT * FROM pickup_slots WHERE slot_id=?", (slot_id,)).fetchone()
        if not slot or not slot["is_available"] or slot["slot_date"] < dt.date.today().isoformat():
            raise ValueError("Pickup slot is not available")
        used = conn.execute("SELECT COUNT(*) FROM reservations WHERE slot_id=? AND status!='cancelled'", (slot_id,)).fetchone()[0]
        if used >= slot["max_capacity"]:
            raise ValueError("Pickup slot is full")
        total, lines = 0.0, []
        for lid, q in merged.items():
            l = conn.execute("SELECT * FROM food_listings WHERE listing_id=?", (lid,)).fetchone()
            if not l:
                raise ValueError(f"Listing {lid} not found")
            if l["org_id"] != slot["org_id"]:
                raise ValueError("All items must belong to the organization of the chosen slot")
            if l["status"] != "available" or l["expiry_date"] < dt.date.today().isoformat():
                raise ValueError(f"'{l['title']}' is expired or unavailable")
            if q > l["quantity_available"]:
                raise ValueError(f"Only {l['quantity_available']} left of '{l['title']}'")
            price = 0.0 if l["is_donation"] else l["discounted_price"]
            total += price * q
            lines.append((lid, q, price))
        cur = conn.execute("INSERT INTO reservations(user_id,org_id,slot_id,pickup_code,total_amount,status) VALUES(?,?,?,?,?,?)",
                           (g.uid, slot["org_id"], slot_id, new_code(), round(total, 2), "confirmed"))
        rid = cur.lastrowid
        for lid, q, price in lines:
            conn.execute("INSERT INTO reservation_items(reservation_id,listing_id,quantity,unit_price) VALUES(?,?,?,?)", (rid, lid, q, price))
            conn.execute("UPDATE food_listings SET quantity_available=quantity_available-?, "
                         "status=CASE WHEN quantity_available-?=0 THEN 'sold_out' ELSE status END WHERE listing_id=?", (q, q, lid))
        if total == 0:
            method, pstatus, paid_at = "free", "paid", dt.datetime.now().isoformat(timespec="seconds")
        elif method == "cash_on_pickup":
            pstatus, paid_at = "pending", None
        elif method in ("card", "wallet"):
            pstatus, paid_at = "paid", dt.datetime.now().isoformat(timespec="seconds")   # simulated gateway
        else:
            raise ValueError("Invalid payment method")
        conn.execute("INSERT INTO payments(reservation_id,amount,payment_method,payment_status,transaction_ref,paid_at) VALUES(?,?,?,?,?,?)",
                     (rid, round(total, 2), method, pstatus, "TXN-" + secrets.token_hex(6).upper() if pstatus == "paid" and method != "free" else None, paid_at))
        conn.commit()
    except ValueError as e:
        conn.rollback()
        return err(str(e), 409)
    except Exception:
        conn.rollback()
        raise
    return jsonify(reservation_detail(rid)), 201


def reservation_detail(rid):
    r = one("""SELECT r.*, o.org_name, o.address, o.city, s.slot_date, s.start_time, s.end_time
               FROM reservations r JOIN organizations o ON o.org_id=r.org_id JOIN pickup_slots s ON s.slot_id=r.slot_id
               WHERE r.reservation_id=?""", (rid,))
    r["items"] = rows("""SELECT ri.*, l.title FROM reservation_items ri JOIN food_listings l ON l.listing_id=ri.listing_id
                         WHERE ri.reservation_id=?""", (rid,))
    r["payment"] = one("SELECT * FROM payments WHERE reservation_id=?", (rid,))
    return r


@app.get("/api/my/reservations")
@auth()
def my_reservations():
    ids = [r["reservation_id"] for r in rows("SELECT reservation_id FROM reservations WHERE user_id=? ORDER BY created_at DESC, reservation_id DESC", (g.uid,))]
    return jsonify([reservation_detail(i) for i in ids])


@app.post("/api/reservations/<int:rid>/cancel")
@auth()
def cancel(rid):
    r = one("SELECT * FROM reservations WHERE reservation_id=?", (rid,))
    if not r or r["user_id"] != g.uid:
        return err("Not found", 404)
    if r["status"] not in ("pending", "confirmed"):
        return err("Reservation cannot be cancelled", 409)
    conn = db()
    conn.execute("BEGIN IMMEDIATE")
    for it in conn.execute("SELECT * FROM reservation_items WHERE reservation_id=?", (rid,)).fetchall():
        conn.execute("UPDATE food_listings SET quantity_available=quantity_available+?, "
                     "status=CASE WHEN status='sold_out' AND expiry_date>=? THEN 'available' ELSE status END WHERE listing_id=?",
                     (it["quantity"], dt.date.today().isoformat(), it["listing_id"]))
    conn.execute("UPDATE reservations SET status='cancelled' WHERE reservation_id=?", (rid,))
    conn.execute("UPDATE payments SET payment_status=CASE WHEN payment_status='paid' THEN 'refunded' ELSE 'failed' END WHERE reservation_id=?", (rid,))
    conn.commit()
    return jsonify(reservation_detail(rid))


@app.get("/api/org/reservations")
@auth(ORG_ROLES)
def org_reservations():
    ids = rows("""SELECT reservation_id FROM reservations WHERE org_id IN
                  (SELECT org_id FROM organization_members WHERE user_id=?) ORDER BY created_at DESC, reservation_id DESC""", (g.uid,))
    out = []
    for i in ids:
        r = reservation_detail(i["reservation_id"])
        r["customer"] = one("SELECT full_name,phone FROM users WHERE user_id=?", (r["user_id"],))
        out.append(r)
    return jsonify(out)


@app.post("/api/org/reservations/collect")
@auth(ORG_ROLES)
def collect():
    code = ((request.get_json(silent=True) or {}).get("pickup_code") or "").strip().upper()
    r = one("SELECT * FROM reservations WHERE pickup_code=?", (code,))
    if not r:
        return err("Invalid pickup code", 404)
    if not is_org_member(g.uid, r["org_id"]):
        return err("Forbidden", 403)
    if r["status"] != "confirmed":
        return err(f"Reservation is {r['status']}", 409)
    db().execute("UPDATE reservations SET status='collected' WHERE reservation_id=?", (r["reservation_id"],))
    db().execute("UPDATE payments SET payment_status='paid', paid_at=COALESCE(paid_at,datetime('now')) WHERE reservation_id=? AND payment_status='pending'",
                 (r["reservation_id"],))
    db().commit()
    return jsonify(reservation_detail(r["reservation_id"]))


# ---------- stats (landing page) ----------
@app.get("/api/stats")
def stats():
    return jsonify(one("""SELECT
        (SELECT COUNT(*) FROM organizations WHERE is_verified=1) AS organizations,
        (SELECT COALESCE(SUM(quantity),0) FROM reservation_items ri JOIN reservations r ON r.reservation_id=ri.reservation_id
            WHERE r.status IN ('confirmed','collected')) AS meals_rescued,
        (SELECT COUNT(*) FROM users) AS users"""))


# ---------- serve built frontend ----------
@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def spa(path):
    if path.startswith("api/"):
        return err("Not found", 404)
    if os.path.isdir(DIST):
        f = os.path.join(DIST, path)
        if path and os.path.isfile(f):
            return send_from_directory(DIST, path)
        return send_from_directory(DIST, "index.html")
    return jsonify(message="API running. Build the frontend (npm run build) or run it with npm run dev.")


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
