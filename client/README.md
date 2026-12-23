# Client

The Lakeside website: React, React Router, TypeScript and Vite, with plain CSS,
GSAP for motion and three.js for the 3D dining room.

```bash
npm install
npm run dev      # http://localhost:5173, sends /api and /socket.io to the server
npm run lint
npm test         # unit tests, run by Node itself
npm run build    # type check, then the production build in dist/
```

| Folder            | What is in it                                             |
|-------------------|-----------------------------------------------------------|
| `src/pages`       | One file or folder per page, including the team screens   |
| `src/components`  | Header, footer, maps, motion and small shared pieces      |
| `src/services`    | Every call to the API, and the live connection            |
| `src/lib`         | Small helpers: prices, order steps, maps, media queries   |
| `src/styles`      | Design tokens and base styles                             |
| `public/models`   | The 3D dining room                                        |

The design decisions are written down in [DESIGN.md](DESIGN.md). While developing,
add `?preview` to `/staff`, `/staff/bookings`, `/admin` or `/rider` to see those
screens with sample data.
