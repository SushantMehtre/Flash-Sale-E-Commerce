# Flashkart • Flash sale store

![Desktop screenshot of the flash sale catalogue](preview.png)

## Start locally on Windows

Start Docker Desktop with Linux containers. Open PowerShell in this folder and run

```powershell
docker compose up -d --build --wait
Invoke-RestMethod http://127.0.0.1:5172/health
```

Check that the response shows postgresql and redis. Open [the app](http://127.0.0.1:5172).
Nginx serves HTML, CSS and JavaScript and forwards API requests to the Python container. PostgreSQL uses a named volume and Redis holds short-lived data. The API requires both services. Only automated tests enable local substitutes.

1. Search for Sony or choose Audio. Add headphones and open Cart.
2. Adjust the quantity and place a demo order. Check My orders for the total and reference.
3. Try adding a second product and removing it before checkout.

GET /products caches the catalogue for two seconds. Each edit creates a 30-minute cart snapshot in Redis. The browser saves its token and calls POST /restore after refresh. POST /checkout checks that snapshot and updates stock and orders atomically in PostgreSQL. The same token cannot place two orders. Compose runs a worker that logs mock confirmations from the Redis confirmations list. Delivery is best effort. The Render template only deploys the web app and data services. Set ENABLE_WORKER=1 on the API and add a separate worker with the same REDIS_URL and command python worker.py to drain the queue there.

This is a learning project with sample data. History lives in this browser. There are no accounts, payments or real purchases. Use a production web server and add authentication and rate limits before accepting real traffic.

## Run the full stack

Use these commands to rebuild or inspect the stack.

```powershell
docker compose up --build -d
docker compose ps
Invoke-RestMethod http://127.0.0.1:5172/health
docker compose logs -f
```

Visit the same address as before. Ctrl+C stops the logs. Run `docker compose down` to stop containers and retain database records. The Compose credentials are for local use only.

## Deploy on Render

1. Push the contents of this folder to its own GitHub repository with render.yaml at the root. Exclude .env and database files.
2. In Render select New → Blueprint and connect that repository.
3. Review the web service, PostgreSQL and Key Value plans before applying. If a free resource is unavailable, check the price before choosing another plan.
4. The blueprint wires DATABASE_URL and REDIS_URL. The API creates its tables at startup. Check the deploy logs and open /health on the generated URL, then repeat the steps above.

## Test and practise scaling

Run `python -m unittest` for isolated SQLite tests. To regenerate preview.png with Chrome installed, run `python -m pip install playwright` followed by `python browser_test.py`.

Run `k6 run load.js` against your local practice instance. It ramps to 200 virtual users in two minutes. Adding `-e WRITE=1` before load.js creates real demo records and reduces demo stock. Use disposable data.

For Kubernetes, enable Metrics Server and make separate PostgreSQL and Redis instances reachable from your cluster. Build with `docker build -t flash-sale:v1 .` and import that image into your cluster or update k8s.yaml with your registry image. Put DATABASE_URL and REDIS_URL on separate KEY=value lines in an untracked .env file.

```powershell
kubectl create secret generic flash-sale-connections --from-env-file=.env
kubectl apply -f k8s.yaml
kubectl get hpa -w
```

The API scales from 1 to 10 replicas at 50% CPU utilization. Check /live for process health and /health for database and cache readiness. Stop Compose before using `kubectl port-forward service/flash-sale 5172:80` for a single-pod smoke test. For distributed load, use a local ingress backed by the Service on the same port. Port forwarding targets one pod. Scaling depends on actual CPU usage.


## Assistant and photos

Use the guide at the bottom right or ask about a specific listing. Answers use demo availability and prices. On-device generation runs only when the browser reports an available LanguageModel. Otherwise the guide uses a small offline naive Bayes classifier trained on example keywords, local search and comparison logic. No account or API key is required. Check the mode shown above the conversation. The assistant cannot place orders or book tickets.

[Photo source links](PHOTOS.md). Confirm reuse rights before public deployment.


## More deals

Use the arrows or numbered buttons above the products to browse 24 different items. Search and category filters cover all three slides.

![Tech and gaming](slide-2.png)

![Home, kitchen and sports](slide-3.png)
