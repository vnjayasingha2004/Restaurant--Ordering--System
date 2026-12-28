# Architecture

```
 Browser (React)  ──HTTP /api──►  Express API  ──Mongoose──►  MongoDB
        ▲                              │
        └───────── Socket.IO ◄─────────┘
```

## Client (`client/`)

- React with React Router. Pages live in `src/pages`, shared pieces in
  `src/components`.
- All API calls go through `src/services/api.ts`, which uses `/api` in
  development (Vite proxies it to the server). On the live site the server also
  sends the built client, so `/api` works there too.
- Styling is plain CSS with design tokens in `src/styles/tokens.css`.
  Animation uses GSAP. The 3D dining room on the reserve page uses three.js.

## Server (`server/`)

- `src/app.ts` sets up Express and mounts each module's routes under `/api`.
- `src/modules/<name>/` holds one feature each: its model, service, controller,
  routes and validation.
- `src/sockets/socket.ts` runs Socket.IO: live order updates for the kitchen
  screen, the rider screen and the customer's tracking page, including the
  rider's position while an order is out for delivery. It checks every minute that
  each connection still belongs to someone signed in.
- `src/modules/payments/` talks to PayHere. Card details are typed on PayHere's own
  page and never reach our server. An online order stays hidden from the kitchen until
  PayHere's signed message says it is paid.
- `src/middleware/` has request validation, role checks and the error handler.
- Tests are in `server/tests`. They run against a separate test database.

## Database

MongoDB 7 running as a replica set, so bookings and orders can use
transactions. See [`database/README.md`](../database/README.md) for how to run
it locally.

## CI/CD

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every
  push to `main`. It lints, tests and builds the client, then lints, type checks,
  builds and tests the server against a real MongoDB, with test coverage.
- **Release** (`.github/workflows/release.yml`) runs when a `v*` tag is
  pushed. It runs CI, then publishes the built client and server as a
  GitHub release.
- **Dependabot** opens a weekly pull request for package updates.
