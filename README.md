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
- **Testing:** Jest and Supertest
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

2. Start the server (runs on http://localhost:5000):

   ```bash
   cd server
   cp .env.example .env    # then fill in the values
   npm install
   npm run dev
   ```

3. Start the client (runs on http://localhost:5173):

   ```bash
   cd client
   npm install
   npm run dev
   ```

   In development the client sends `/api` requests to the server through the
   Vite proxy, so no extra setup is needed. For a deployed build, set
   `VITE_API_URL` to the server's address.

## Useful scripts

| Folder   | Command             | What it does                          |
|----------|---------------------|---------------------------------------|
| `client` | `npm run dev`       | Start the dev server                  |
| `client` | `npm run lint`      | Lint the code                         |
| `client` | `npm run build`     | Type check and build for production   |
| `server` | `npm run dev`       | Start the API with auto-reload        |
| `server` | `npm run typecheck` | Type check only                       |
| `server` | `npm test`          | Build, then run the Jest tests        |

The server tests need `MONGODB_TEST_URI` to point at a database called
`restaurant_ordering_test`. They refuse to run against any other database.

## Working on the project

Every change goes through a branch and a pull request into `main`, and CI has to
pass before it is merged. See [docs/git-workflow.md](docs/git-workflow.md).
