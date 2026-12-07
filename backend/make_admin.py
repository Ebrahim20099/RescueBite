"""Make an existing account the site owner (super admin):  python make_admin.py you@email.com"""
import sqlite3, sys
import app as A
if len(sys.argv) != 2:
    sys.exit("usage: python make_admin.py <email>")
A.init_db()
c = sqlite3.connect(A.DB_PATH)
u = c.execute("SELECT user_id FROM users WHERE email=? COLLATE NOCASE", (sys.argv[1],)).fetchone()
if not u:
    sys.exit("No user with that email. Register on the site first.")
c.execute("INSERT OR IGNORE INTO user_roles(user_id,role_id) SELECT ?,role_id FROM roles WHERE role_name='admin'", (u[0],))
c.commit()
print(sys.argv[1], "is now a site admin.")
