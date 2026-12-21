import json, os, sqlite3, time, uuid
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parent
TESTING = os.getenv("APP_TEST_MODE") == "1"
URL = None if TESTING else os.getenv("DATABASE_URL")
if not TESTING and not (URL and os.getenv("REDIS_URL")):
    raise SystemExit("Run docker compose up --build in this folder. DATABASE_URL and REDIS_URL are required.")
cache = None
if URL:
    import psycopg
    import redis
    cache = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True, socket_timeout=3)
memory = {}

@contextmanager
def database():
    db = psycopg.connect(URL, connect_timeout=5) if URL else sqlite3.connect(ROOT/"demo.db", timeout=10)
    try:
        if not URL:
            db.execute("BEGIN IMMEDIATE")
        yield lambda sql, args=(): db.execute(sql.replace("?", "%s") if URL else sql, args)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

def get(key):
    if cache:
        return cache.get(key)
    value, expiry = memory.get(key, (None, 0))
    return value if expiry > time.time() else None

def put(key, value, ttl, nx=False):
    if cache:
        return cache.set(key, value, ex=ttl, nx=nx)
    if nx and get(key):
        return False
    memory[key] = value, time.time()+ttl
    return True

def require(ok, message="Invalid selection"):
    if not ok:
        raise ValueError(message)

products = [
 ("Sony WH-CH520","Audio",3499,5990,"🎧"),("Samsung Galaxy A16","Mobiles",14999,19999,"📱"),
 ("Nike Revolution 7","Fashion",2499,3695,"👟"),("Fastrack Limitless","Watches",1699,3999,"⌚"),
 ("Canon EOS R50","Cameras",57990,75995,"📷"),("Lenovo IdeaPad Slim 3","Computers",39990,56990,"💻"),
 ("Wildcraft 30 L","Fashion",1199,2499,"🎒"),("JBL Go 4","Audio",2899,3999,"🔊")]

products.extend([('Apple AirPods Pro 2', 'Audio', 17999, 24900, ''), ('Logitech MX Master 3S mouse', 'Computers', 7499, 10995, ''), ('Kindle Paperwhite', 'Electronics', 12999, 15999, ''), ('PlayStation 5 Slim', 'Gaming', 44990, 54990, ''), ('Samsung Galaxy Tab S9 FE', 'Mobiles', 28999, 36999, ''), ('SanDisk Extreme Portable SSD', 'Computers', 8499, 11499, ''), ('Keychron K2 keyboard', 'Computers', 6999, 8999, ''), ('LG UltraGear 24 inch monitor', 'Gaming', 10999, 15999, ''), ('Philips air fryer HD9200', 'Kitchen', 6999, 9995, ''), ('Pigeon electric kettle', 'Kitchen', 649, 1199, ''), ('Milton thermosteel bottle', 'Home', 999, 1499, ''), ('Borosil lunch box', 'Kitchen', 1250, 1899, ''), ('Prestige induction cooktop', 'Kitchen', 2299, 3299, ''), ('Havells steam iron', 'Home', 1499, 2199, ''), ('Decathlon yoga mat', 'Sports', 899, 1299, ''), ('Yonex badminton racket', 'Sports', 1699, 2299, '')])

def init():
    with database() as q:
        q("CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,category TEXT,price INTEGER,mrp INTEGER,icon TEXT,stock INTEGER CHECK(stock>=0))")
        q("CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,items TEXT,total INTEGER)")
        for i,p in enumerate(products):
            q("INSERT INTO products VALUES(?,?,?,?,?,?,500) ON CONFLICT DO NOTHING",(i,*p))

def api(q,path,b):
    if path=="GET /products":
        saved=get("catalog")
        if saved:
            return json.loads(saved)
        rows=q("SELECT * FROM products ORDER BY id").fetchall()
        put("catalog",json.dumps(rows),2)
        return rows
    if path=="POST /restore":
        token=uuid.UUID(b["token"]).hex
        saved=get("cart:"+token)
        if not saved or q("SELECT id FROM orders WHERE id=?",(token,)).fetchone():
            return {}
        return json.loads(saved)
    cart=b["cart"]
    require(isinstance(cart,dict) and 0<len(cart)<=len(products))
    total=0
    for key,n in sorted(cart.items()):
        require(key in map(str,range(len(products))) and type(n) is int and 1<=n<=20)
        if path=="POST /checkout":
            row=q("UPDATE products SET stock=stock-? WHERE id=? AND stock>=? RETURNING price",(n,int(key),n)).fetchone()
            require(row,"Insufficient stock. Reduce the quantity.")
            total+=row[0]*n
    if path=="POST /cart":
        token=uuid.uuid4().hex
        put("cart:"+token,json.dumps(cart),1800)
        return {"token":token}
    require(path=="POST /checkout")
    token=uuid.UUID(b["token"]).hex
    require(json.loads(get("cart:"+token) or "null")==cart,"Refresh your cart")
    require(q("INSERT INTO orders VALUES(?,?,?) ON CONFLICT DO NOTHING RETURNING id",(token,json.dumps(cart),total)).fetchone(),"Already ordered")
    return {"id":token,"total":total}

class Handler(BaseHTTPRequestHandler):
    def handle_request(self):
        status = 200
        mime = "application/json"
        try:
            path = self.path.split("?")[0]
            if path in ("/", "/app.js", "/style.css", "/hero.svg", '/listing0.jpeg', '/listing1.png', '/listing2.png', '/listing3.png', '/listing4.jpeg', '/listing5.jpeg', '/listing6.webp', '/listing7.webp', '/listing8.jpeg', '/listing9.png', '/listing10.jpeg', '/listing11.jpeg', '/listing12.jpeg', '/listing13.png', '/listing14.jpeg', '/listing15.jpeg', "/guide.js", '/photo0.jpeg', '/photo1.png', '/photo2.jpeg', '/photo3.jpeg', '/photo4.jpeg', '/photo5.webp', '/photo6.jpeg', '/photo7.jpeg'):
                file = ROOT/"frontend"/(path[1:] or "index.html")
                data = file.read_bytes()
                mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".svg":"image/svg+xml",".jpeg":"image/jpeg",".webp":"image/webp",".png":"image/png"}[file.suffix]
            else:
                size = int(self.headers.get("Content-Length",0))
                require(0 <= size <= 8192)
                body = json.loads(self.rfile.read(size)) if size else {}
                require(isinstance(body,dict))
                if path == "/live":
                    result = {"alive":True}
                else:
                    with database() as query:
                        if path == "/health":
                            query("SELECT 1")
                            result = {"ready": cache.ping() if cache else True,
                                      "database": "postgresql" if URL else "test",
                                      "cache": "redis" if cache else "test"}
                        else:
                            result = api(query,self.command+" "+path,body)
                data = json.dumps(result).encode()
                if cache and path == "/checkout" and os.getenv("ENABLE_WORKER") == "1":
                    try:
                        cache.lpush("confirmations", result["id"])
                    except redis.RedisError:
                        self.log_error("Could not queue confirmation for %s", result["id"])
        except (ValueError, TypeError, KeyError, IndexError) as error:
            status = 409
            data = json.dumps({"error":str(error) if type(error) is ValueError else "Invalid request"}).encode()
        except Exception as error:
            self.log_error("%s",type(error).__name__)
            status, data = 503, b'{"error":"Service unavailable. Refresh and check your history."}'
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_GET = do_POST = handle_request

if __name__ == "__main__":
    init()
    ThreadingHTTPServer(("0.0.0.0" if URL else "127.0.0.1",int(os.getenv("PORT",5172))),Handler).serve_forever()
