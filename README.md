# Flashkart

![Website preview](preview.png)

## Run locally

Open a terminal in this folder with Python 3.11 or newer and run `python server.py`.
Visit [the website](http://127.0.0.1:5172). Press Ctrl+C to stop it.

Local mode uses the Python standard library. SQLite saves records in demo.db. Temporary carts or seat holds expire when the server restarts. The app only listens on this computer. All transactions are simulations.

To use existing PostgreSQL and Redis services instead, install `python -m pip install -r requirements.txt` and set both DATABASE_URL and REDIS_URL before starting. Local and external databases have independent records.

## Try it

1. Search for Sony or choose Audio. Add headphones and open Cart.
2. Adjust the quantity and place a demo order. Check My orders for the total and reference.
3. Try adding a second product and removing it before checkout.

GET /products caches the catalogue for two seconds. Each edit creates a 30-minute cart snapshot in the cache. The browser saves its token and calls POST /restore after refresh. POST /checkout checks that snapshot and updates stock and orders in one database transaction. The same token cannot place two orders.

## Assistant and photos

Use the guide at the bottom right or ask about a specific listing. Answers use demo availability and prices. On-device generation runs only when the browser reports an available LanguageModel. Otherwise the guide uses a small offline naive Bayes classifier trained on example keywords, local search and comparison logic. No account or API key is required. Check the mode shown above the conversation. The assistant cannot place orders or book tickets.

[Photo source links](PHOTOS.md). Confirm reuse rights before public deployment.


## More deals

Use the arrows or numbered buttons above the products to browse 24 different items. Search and category filters cover all three slides.

![Tech and gaming](slide-2.png)

![Home, kitchen and sports](slide-3.png)


