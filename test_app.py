import os, tempfile, unittest
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
os.environ.pop("DATABASE_URL",None)
os.environ["APP_TEST_MODE"]="1"
import server

class Test(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        server.ROOT=Path(tmp.name)
        server.memory.clear()
        server.init()

    def call(self,path,**data):
        with server.database() as q:
            return server.api(q,"POST /"+path,data)

    def test_checkout(self):
        data=self.call("cart",cart={"0":2})
        order=self.call("checkout",cart={"0":2},**data)
        self.assertEqual(order["total"],6998)
        with self.assertRaises(ValueError):
            self.call("checkout",cart={"0":2},**data)
        with server.database() as q:
            self.assertEqual(q("SELECT stock FROM products WHERE id=0").fetchone()[0],498)

    def test_bad_quantity(self):
        with self.assertRaises(ValueError):
            self.call("cart",cart={"1":-1})

    def test_stock(self):
        with server.database() as q:
            q("UPDATE products SET stock=0")
        with self.assertRaises(ValueError):
            self.call("checkout",cart={"1":1},**self.call("cart",cart={"1":1}))
