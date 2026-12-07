PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  phone         TEXT,
  gender        TEXT CHECK (gender IN ('male','female')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS roles (
  role_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  role_name   TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_role_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  role_id      INTEGER NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
  assigned_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS organizations (
  org_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  org_name       TEXT NOT NULL,
  org_type       TEXT NOT NULL CHECK (org_type IN ('restaurant','bakery','supermarket','hotel','charity','other')),
  description    TEXT,
  address        TEXT,
  city           TEXT,
  phone          TEXT,
  email          TEXT,
  license_number TEXT UNIQUE,
  is_verified    INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0,1)),
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS organization_members (
  member_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id      INTEGER NOT NULL REFERENCES organizations(org_id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'staff' CHECK (member_role IN ('owner','manager','staff')),
  joined_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (org_id, user_id)
);

CREATE TABLE IF NOT EXISTS categories (
  category_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  category_name TEXT NOT NULL UNIQUE,
  description   TEXT,
  icon_url      TEXT
);

CREATE TABLE IF NOT EXISTS food_listings (
  listing_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id             INTEGER NOT NULL REFERENCES organizations(org_id) ON DELETE CASCADE,
  category_id        INTEGER NOT NULL REFERENCES categories(category_id),
  title              TEXT NOT NULL,
  description        TEXT,
  original_price     REAL NOT NULL DEFAULT 0 CHECK (original_price >= 0),
  discounted_price   REAL NOT NULL DEFAULT 0 CHECK (discounted_price >= 0),
  quantity_available INTEGER NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
  is_donation        INTEGER NOT NULL DEFAULT 0 CHECK (is_donation IN (0,1)),
  expiry_date        TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','sold_out','expired','removed')),
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (discounted_price <= original_price),
  CHECK (is_donation = 0 OR discounted_price = 0)
);

CREATE TABLE IF NOT EXISTS food_images (
  image_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id  INTEGER NOT NULL REFERENCES food_listings(listing_id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  is_primary  INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- at most one primary image per listing
CREATE UNIQUE INDEX IF NOT EXISTS ux_food_images_primary ON food_images(listing_id) WHERE is_primary = 1;

CREATE TABLE IF NOT EXISTS pickup_slots (
  slot_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id       INTEGER NOT NULL REFERENCES organizations(org_id) ON DELETE CASCADE,
  slot_date    TEXT NOT NULL,
  start_time   TEXT NOT NULL,
  end_time     TEXT NOT NULL,
  max_capacity INTEGER NOT NULL CHECK (max_capacity > 0),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0,1)),
  CHECK (end_time > start_time),
  UNIQUE (org_id, slot_date, start_time, end_time)
);

CREATE TABLE IF NOT EXISTS reservations (
  reservation_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(user_id),
  org_id         INTEGER NOT NULL REFERENCES organizations(org_id),
  slot_id        INTEGER NOT NULL REFERENCES pickup_slots(slot_id),
  pickup_code    TEXT NOT NULL UNIQUE,
  total_amount   REAL NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','collected','cancelled')),
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reservation_items (
  item_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES reservations(reservation_id) ON DELETE CASCADE,
  listing_id     INTEGER NOT NULL REFERENCES food_listings(listing_id),
  quantity       INTEGER NOT NULL CHECK (quantity > 0),
  unit_price     REAL NOT NULL CHECK (unit_price >= 0),
  UNIQUE (reservation_id, listing_id)
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id  INTEGER NOT NULL REFERENCES reservations(reservation_id) ON DELETE CASCADE,
  amount          REAL NOT NULL CHECK (amount >= 0),
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('card','wallet','cash_on_pickup','free')),
  payment_status  TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','refunded')),
  transaction_ref TEXT UNIQUE,
  paid_at         TEXT
);

CREATE INDEX IF NOT EXISTS ix_listings_org      ON food_listings(org_id);
CREATE INDEX IF NOT EXISTS ix_listings_category ON food_listings(category_id);
CREATE INDEX IF NOT EXISTS ix_listings_expiry   ON food_listings(expiry_date);
CREATE INDEX IF NOT EXISTS ix_listings_status   ON food_listings(status);
CREATE INDEX IF NOT EXISTS ix_slots_org_date    ON pickup_slots(org_id, slot_date);
CREATE INDEX IF NOT EXISTS ix_res_user          ON reservations(user_id);
CREATE INDEX IF NOT EXISTS ix_res_slot          ON reservations(slot_id);
CREATE INDEX IF NOT EXISTS ix_res_org           ON reservations(org_id);
CREATE INDEX IF NOT EXISTS ix_items_listing     ON reservation_items(listing_id);
CREATE INDEX IF NOT EXISTS ix_pay_res           ON payments(reservation_id);
CREATE INDEX IF NOT EXISTS ix_members_user      ON organization_members(user_id);
