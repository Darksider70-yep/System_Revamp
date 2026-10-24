import sqlite3

con = sqlite3.connect('server_data/fleet.db')
cur = con.cursor()
cur.execute("DELETE FROM latest_version_cache WHERE app_name != 'customapp'")
con.commit()
print("Remaining rows:", cur.execute("SELECT app_name, latest_version FROM latest_version_cache").fetchall())
con.close()
