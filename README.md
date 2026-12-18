# Vehicle Reviews

A React catalogue backed by an Express REST API and MongoDB. Browse 30 sample cars, create a reviewer profile and rate a vehicle. The API also ranks cars and calculates price statistics by brand.

**[React interface](frontend/) · [API and cluster guide](backend/) · [Postman collection](backend/ADAD.postman_collection.json) · [Integration test](backend/test.mjs)**

## How the data stays consistent

- **One review per user and car.** A unique compound index on `userId` and `carroId` enforces the rule even when requests arrive together. A duplicate returns HTTP 409.
- **Ratings reflect current reviews.** The [aggregation pipeline](backend/routes/carros.js) joins cars to reviews and computes the mean, total count and five-star count on read.
- **Deletion is transactional.** Removing a user or car also removes its reviews within the same MongoDB transaction.
- **Two deployment modes.** The original coursework distributes users across two shards using a partition key and zones. The local demo uses a single-node replica set to support transactions without a full cluster. It does not exercise sharding or the cluster's schema validators.

## Run locally

Tested with Node.js 26, npm 11 and MongoDB Community Server 9 on Windows. The commands below use PowerShell from the repository root. Install Node.js and MongoDB first. No MongoDB service needs to be running.

**Terminal 1 — install dependencies and start the API**

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
Copy-Item frontend/.env.example frontend/.env
# Skip this line if mongod is on PATH. Adjust the version to your installation.
$env:MONGOD = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
npm.cmd run demo --prefix backend
```

Wait for the [API](http://localhost:3000/carros) to respond. The demo starts its own MongoDB process on loopback port 27941, stores data in `backend/.demo-db/` and loads the sample catalogue if the collection is empty. Press Ctrl+C to stop it. Only use synthetic profiles locally. This teaching app has no authentication.

**Terminal 2 — start React**

```powershell
npm.cmd start --prefix frontend
```

Open [localhost:5050](http://localhost:5050). Select **Utilizadores → Criar Utilizadores**, create a test profile, then open **Carros** and select a vehicle to rate. Refresh the detail page to verify the updated average.

For the original two-shard setup, follow the [Portuguese deployment guide](backend/README.md) instead of running the demo. Both modes use HTTP port 3000.

## Explore the API

| Method and path | Purpose |
| --- | --- |
| `GET /carros?page=1&limit=10` | Read the first ten cars and pagination metadata |
| `GET /carros/estatisticas` | Compare counts and minimum, mean and maximum prices by brand |
| `GET /carros/top/5` | Rank rated cars by average score, then review count |
| `POST /users` | Create a profile with `nome` and `email` |
| `POST /users/:id/review/:dataset_id` | Submit a score from 1 to 5 and an optional `comentario` |
| `DELETE /users/:id` | Remove a profile and its reviews |

Use MongoDB `_id` values for both path parameters. The original API calls the car identifier `dataset_id`. The numeric catalogue field `id` is used for sorting.

## Verify

Run in a separate terminal with the same `MONGOD` setting as Terminal 1.

```powershell
npm.cmd test --prefix backend
npm.cmd test --prefix frontend -- --watchAll=false --runInBand
npm.cmd run build --prefix frontend
```

The backend test starts a separate replica set on port 27942 in a temporary directory. It exercises pagination, invalid scores, duplicate reviews, ratings and deletion. The 50 frontend tests use mocked API responses. The development proxy is separate from the production build.

## Credits

Developed by David Machuqueiro and Mariana Andrade for Armazenamento de Dados em Ambientes Descentralizados (ADAD), MSc in Artificial Intelligence at ISCTE. The React interface builds on the course starter project. This edition combines both deliveries and adds a local demo and an API integration test.
