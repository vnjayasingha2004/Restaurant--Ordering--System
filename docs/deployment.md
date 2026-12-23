# Putting the site online

The server can also serve the built website. Run both as **one service on one
address**: the sign-in cookie only works when the website and the API share a site,
and there is only one thing to host.

You need Node.js 24 hosting that allows WebSockets (Render, Railway and Fly all do) and a
MongoDB Atlas cluster. Atlas clusters are replica sets, which the bookings need.

## Settings

| Setting                 | Value on the live site                                      |
|-------------------------|-------------------------------------------------------------|
| `NODE_ENV`              | `production`. Secure cookies, and codes are never printed   |
| `CLIENT_URL`            | The public address, such as `https://lakeside.example.com`  |
| `TRUST_PROXY`           | `1` on Render, Railway and Fly                              |
| `MONGODB_URI`           | The Atlas connection string                                 |
| `ORDER_TRACKING_SECRET` | A long random value of its own                              |
| `OTP_SECRET`            | 64 hex characters, different from your local one            |
| `SMTP_*`                | Your email provider. Without them nobody can sign up        |
| `DELIVERY_FEE_LKR`      | Whole rupees                                                |

`TRUST_PROXY` matters. Without it, all visitors look like one person to the server and
share one limit. Set it to the real number of proxies, never higher, or visitors can
make up their own address.

## Build and start

```bash
cd client && npm ci --include=dev && npm run build
cd ../server && npm ci --include=dev && npm run build
npm start
```

`--include=dev` is needed because the build tools are development packages, which npm
skips when `NODE_ENV` is `production`.

## Check it

1. `/api/health` says the database is connected.
2. Sign up with a real email address and enter the code.
3. Place an order and watch it move on `/staff` in another browser.
4. Book a table and reload `/reserve` to see it taken.

The live order updates and the request limits are kept in the server's memory, so run
one copy of the server. More copies would need a shared store such as Redis.
