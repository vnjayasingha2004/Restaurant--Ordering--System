# Lakeside Restaurant: ordering and reservations

PUSL3120 Full-Stack Development, Assessment 2 (group project).

A website for Lakeside, a Sri Lankan restaurant beside the lake in Colombo.
Customers can browse the menu, order food for takeaway or delivery and book a
table. Staff get live updates over WebSockets when bookings and orders change.

## Project structure

```
.
├── client/      React + TypeScript site (Vite, GSAP, three.js)
├── server/      Express API, Socket.IO, Mongoose models and tests
├── database/    Local MongoDB (replica set) for development
├── docs/        Architecture notes and the team Git workflow
└── .github/     CI, release workflow, Dependabot, PR template
```

## Tech stack

- **Client:** React, React Router, TypeScript, Vite, plain CSS, GSAP
- **Server:** Node.js, Express, Socket.IO, zod
- **Database:** MongoDB 7 with Mongoose
- **Testing:** Jest and Supertest (server), Node's test runner (client)
- **CI/CD:** GitHub Actions

## Getting started

You need **Node.js 24** and **MongoDB 7 running as a replica set** (bookings and
orders use transactions). The easiest way to get the database is Docker, or you
can use a MongoDB Atlas cluster instead.

1. Start the database:

   ```bash
   cd database
   docker compose up -d
   ```

2. Set up the server:

   ```bash
   cd server
   npm install
   npm run setup           # makes .env with its own secrets
   ```

   The defaults in `.env` already match the Docker database. Before the next step,
   set `SEED_ACCOUNT_PASSWORD` in `server/.env` to a password with 8 or more
   characters, including a capital letter, a small letter, a number and a special character.
   If you use Atlas, also put your database's name in the three
   `..._SEED_DATABASE` lines: the seed refuses to touch any other database.

3. Fill the empty database and start the server (http://localhost:5000):

   ```bash
   npm run seed            # the menu, the nine tables and the test accounts
   npm run dev
   ```

4. Start the client (http://localhost:5173) in a second terminal:

   ```bash
   cd client
   npm install
   npm run dev
   ```

   In development the client sends `/api` requests to the server through the
   Vite proxy, so no extra setup is needed. To put the site
   online, see [docs/deployment.md](docs/deployment.md).

### Signing in

`npm run seed` makes one account for each role. They all use the password you set in
`SEED_ACCOUNT_PASSWORD`.

| Username        | Opens                                     |
|-----------------|-------------------------------------------|
| `test_customer` | My bookings, orders kept with the account |
| `test_staff`    | `/staff` (kitchen) and `/staff/bookings`  |
| `test_courier`  | `/rider`, signs in at `/rider/sign-in`    |
| `test_admin`    | All team screens and `/admin`             |

New customers get a six-digit code by email. Without the `SMTP_*` settings the server
prints the code in its own console instead, so sign-up still works on your computer.
After filling them in, `npm run mail:check` tells you if they work.

"Pay online" shows at checkout once the `PAYHERE_*` settings are filled in. See
[docs/deployment.md](docs/deployment.md#paying-online) for how to get them.

## Useful scripts

| Folder   | Command             | What it does                          |
|----------|---------------------|---------------------------------------|
| `client` | `npm run dev`       | Start the dev server                  |
| `client` | `npm run lint`      | Lint the code                         |
| `client` | `npm run build`     | Type check and build for production   |
| `client` | `npm test`          | Run the client unit tests             |
| `server` | `npm run setup`     | Make `.env` with new secrets          |
| `server` | `npm run seed`      | Add the menu, tables and accounts     |
| `server` | `npm run mail:check`| Test the email settings               |
| `server` | `npm run pay:test`  | Pretend PayHere took a payment        |
| `server` | `npm run dev`       | Start the API with auto-reload        |
| `server` | `npm run lint`      | Lint the code                         |
| `server` | `npm run typecheck` | Type check only                       |
| `server` | `npm test`          | Build, then run the Jest tests        |
| `server` | `npm run coverage`  | The same tests, plus how much of the code they reach |

The server tests need `MONGODB_TEST_URI` to point at a database called
`restaurant_ordering_test`. They refuse to run against any other database.

## Working on the project

Every change goes through a branch and a pull request into `main`, and CI has to
pass before it is merged. See [docs/git-workflow.md](docs/git-workflow.md).
