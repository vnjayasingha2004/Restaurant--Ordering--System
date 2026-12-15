# Database

The app uses MongoDB 7 through Mongoose. The schemas live with the server code
in `server/src/modules/*/*.model.ts`, because the server imports them directly.
This folder only holds what you need to run the database locally.

## Running it locally

```bash
docker compose up -d
```

This starts MongoDB on port 27017 as a one-node replica set called `rs0`. It
takes a few seconds the first time. Check it is ready with:

```bash
docker compose ps        # STATUS should say "healthy"
```

Then use these in `server/.env`:

```
MONGODB_URI=mongodb://127.0.0.1:27017/restaurant_dev?directConnection=true
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/restaurant_ordering_test?directConnection=true
```

`directConnection=true` makes the driver talk straight to this one server
instead of looking for other replica set members.

## Why a replica set?

Booking a table and placing an order each change more than one document, so
they run inside a transaction. MongoDB only supports transactions on a replica
set, even if that set has a single member.

## Using Atlas instead

A MongoDB Atlas cluster is already a replica set, so it works without Docker.
Put its connection string in `MONGODB_URI`, and use a separate database called
`restaurant_ordering_test` for `MONGODB_TEST_URI`.
