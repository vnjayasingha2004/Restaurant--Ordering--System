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
| `PAYHERE_MERCHANT_ID`   | From PayHere. Leave empty to offer only cash and card       |
| `PAYHERE_MERCHANT_SECRET` | From PayHere, made for this site's domain                 |
| `PAYHERE_MODE`          | `sandbox` for test payments, `live` for real money          |

`TRUST_PROXY` matters. Without it, all visitors look like one person to the server and
share one limit. Set it to the real number of proxies, never higher, or visitors can
make up their own address.

## Paying online

1. Make a PayHere account. For tests, use a sandbox one: https://sandbox.payhere.lk
2. Add the site's domain there. PayHere then gives you a merchant secret for it.
3. Put the merchant ID and secret in the settings above and restart the server.

An online order waits as `awaiting_payment` until PayHere sends a signed message to
`/api/payments/payhere/notify`. The server checks the signature, the amount and the
currency, and only then does the kitchen see the order. Coming back from PayHere's page
proves nothing by itself. Unpaid orders are cancelled after 20 minutes.

Refunds are made in PayHere by a manager. The kitchen screen lists who is owed one, and
an admin marks it there once the money is on its way.

PayHere can't reach `localhost`. On your own computer, start a payment on the website, then
run `npm run pay:test` in `server` to send the same signed message yourself. Use
`npm run pay:test -- failed` for a payment that fails.

To try the real sandbox from your own computer, add `localhost` as the domain in PayHere,
run `ngrok http 5173`, and put the ngrok address in `PAYHERE_CALLBACK_URL`. Leave
`CLIENT_URL` as `http://localhost:5173` and open the site there, not through ngrok.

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
4. Pay for an order online with a PayHere test card and see it reach the kitchen.
5. Book a table and reload `/reserve` to see it taken.

The live order updates and the request limits are kept in the server's memory, so run
one copy of the server. More copies would need a shared store such as Redis.
