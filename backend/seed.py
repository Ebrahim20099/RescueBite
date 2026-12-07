"""Creates demo data: python seed.py"""
import os, sqlite3, datetime as dt
from werkzeug.security import generate_password_hash
import app as A

if os.path.exists(A.DB_PATH):
    os.remove(A.DB_PATH)
A.init_db()
c = sqlite3.connect(A.DB_PATH); c.execute("PRAGMA foreign_keys=ON")
today = dt.date.today()
def day(n): return (today + dt.timedelta(days=n)).isoformat()

def user(name, email, roles):
    cur = c.execute("INSERT INTO users(full_name,email,password_hash,phone) VALUES(?,?,?,?)",
                    (name, email, generate_password_hash("password123"), "01000000000"))
    for r in roles:
        c.execute("INSERT INTO user_roles(user_id,role_id) SELECT ?,role_id FROM roles WHERE role_name=?", (cur.lastrowid, r))
    return cur.lastrowid

admin = user("Site Owner", "admin@rescuebite.com", ["user", "admin"])
owner1 = user("Sara Hassan", "sara@bakery.com", ["user", "org_admin"])
owner2 = user("Omar Khaled", "omar@resto.com", ["user", "org_admin"])
user("Ahmed Ali", "ahmed@example.com", ["user"])

for n, d, i in [("Bakery", "Breads, pastries and cakes", "🥐"), ("Meals", "Cooked ready meals", "🍲"),
                ("Fruits & Veg", "Fresh produce", "🥦"), ("Dairy", "Milk, cheese, yogurt", "🧀"),
                ("Drinks", "Juices and beverages", "🥤"), ("Desserts", "Sweet treats", "🍰")]:
    c.execute("INSERT INTO categories(category_name,description,icon_url) VALUES(?,?,?)", (n, d, i))

def org(name, typ, city, lic, owner, verified=1):
    cur = c.execute("INSERT INTO organizations(org_name,org_type,description,address,city,phone,email,license_number,is_verified) VALUES(?,?,?,?,?,?,?,?,?)",
                    (name, typ, f"{name} — surplus food at a fair price", "12 Main St", city, "0223456789", "info@x.com", lic, verified))
    c.execute("INSERT INTO organization_members(org_id,user_id,member_role) VALUES(?,?,'owner')", (cur.lastrowid, owner))
    return cur.lastrowid

o1 = org("Golden Crust Bakery", "bakery", "Cairo", "LIC-1001", owner1)
o2 = org("Nile Kitchen", "restaurant", "Giza", "LIC-1002", owner2)
org("Pending Cafe", "other", "Cairo", "LIC-1003", owner2, 0)

L = [(o1, 1, "Assorted bread box", "10 mixed loaves from today's bake", 120, 50, 8, 0, 1, "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600"),
     (o1, 6, "Chocolate cake slices", "Box of 6 slices", 180, 70, 5, 0, 2, "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600"),
     (o1, 1, "Free day-old croissants", "Donation — come pick up!", 60, 0, 12, 1, 1, "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600"),
     (o2, 2, "Grilled chicken meal", "Rice, chicken and salad", 150, 60, 10, 0, 1, "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600"),
     (o2, 2, "Pasta tray", "Serves 4", 200, 80, 4, 0, 2, "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600"),
     (o2, 3, "Fresh veggie crate", "Mixed seasonal vegetables", 90, 0, 6, 1, 3, "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600")]
for o, cat, t, d, op, dp, q, don, exp, img in L:
    cur = c.execute("INSERT INTO food_listings(org_id,category_id,title,description,original_price,discounted_price,quantity_available,is_donation,expiry_date) VALUES(?,?,?,?,?,?,?,?,?)",
                    (o, cat, t, d, op, dp, q, don, day(exp)))
    c.execute("INSERT INTO food_images(listing_id,image_url,is_primary) VALUES(?,?,1)", (cur.lastrowid, img))

for o in (o1, o2):
    for n in (0, 1, 2):
        c.execute("INSERT INTO pickup_slots(org_id,slot_date,start_time,end_time,max_capacity) VALUES(?,?,?,?,?)", (o, day(n), "17:00", "19:00", 10))
        c.execute("INSERT INTO pickup_slots(org_id,slot_date,start_time,end_time,max_capacity) VALUES(?,?,?,?,?)", (o, day(n), "20:00", "21:30", 5))
c.commit(); c.close()
print("Seeded. Logins (password: password123): admin@rescuebite.com | sara@bakery.com | omar@resto.com | ahmed@example.com")
