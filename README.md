# Logbook · ELD Trip Planner

A full-stack trip planner for property-carrying drivers. Type three locations
and the hours you've already burned this cycle — get a FMCSA-compliant run
plan with a live map, every required stop, and signed daily ELD log sheets.

> Built with **Django 5.2 (DRF)** on the backend, **React 19 + Vite 8 +
> Tailwind 4 + Motion + Leaflet** on the frontend. Stateless — no database.

### 🔗 Live deployment

| | |
|---|---|
| 🌐 **Web app** | <https://eld-trip-planner-ecru.vercel.app> |
| ⚙️ **API** | <https://eld-trip-planner-api-twpi.onrender.com> |

> ⚠️ The API is hosted on Render's free tier, which spins down after 15 min
> of inactivity. The first request after a cold start may take ~30 seconds
> while the service wakes up — subsequent requests are fast.

---

## Features

| | |
|--|--|
| 🗺️  **Live route** | OpenStreetMap base, OpenRouteService HGV routing (with OSRM fallback) — animated polyline, custom markers per stop type. |
| ⏱️  **HOS engine** | 11-hour driving / 14-hour window / 30-min break / 10-hour reset / 70-on-8 cycle, fuel every 1,000 mi, 1-hr pickup & drop-off. |
| 📜 **Daily logs** | Each day rendered as a real 24-hour FMCSA-style grid drawn on a paper-textured canvas with stroke-in animations. |
| 🎨 **Distinctive UI** | Dispatch-console aesthetic — Bricolage Grotesque + Instrument Serif + JetBrains Mono, dark ink + warm paper, grain overlay, animated reveals. |

---

## Screenshots

### The dispatch console — landing view

The empty state where the user enters their trip parameters. Live UTC clock in
the top-right, animated form fields, decorative route arc in the background.

![Landing / hero view with the trip-input form](docs/screenshots/01-hero.png)

---

### Computing the run

The loading overlay while the backend geocodes, routes, and runs the
hours-of-service planner.

![Loading state showing the "Computing..." overlay](docs/screenshots/02-loading.png)

---

### Trip results — map + summary

The full results page. Map with the route polyline (amber leg 1 → teal leg 2),
custom markers per stop type, summary stats panel, and the ordered stop
manifest.

![Trip results page with map, summary, and stop list](docs/screenshots/03-results.png)

---

### Map detail — stops and popups

A closer look at the route with a marker popup open, showing the stop kind,
day, clock-time, and duration.

![Map close-up showing route polyline with marker popup](docs/screenshots/04-map-detail.png)

---

### Daily log sheet — drawn 24-hour grid

One of the per-day FMCSA-style log sheets. Cream paper background, hour grid
with quarter-hour subticks, the duty-status path drawn in ink, totals on the
right, remarks below.

![Daily log sheet with the 24-hour duty grid drawn](docs/screenshots/05-log-sheet.png)

---

### Stop manifest — ordered timeline

The numbered stop list down the side panel: pickup → fuel → break → rest →
drop-off, color-coded by kind.

![Ordered stop manifest with numbered timeline](docs/screenshots/06-stop-list.png)

---

### Mobile view *(optional)*

The responsive layout on a narrow viewport.

![Mobile / narrow viewport layout](docs/screenshots/07-mobile.png)

---

## Repository layout

```
trip-planner/
├── backend/              ← Django + DRF API (deployed to Render)
│   ├── eld_backend/      ← settings, urls, wsgi, asgi
│   ├── trips/
│   │   ├── services/
│   │   │   ├── geocoding.py    ← Nominatim
│   │   │   ├── routing.py      ← OpenRouteService + OSRM fallback
│   │   │   ├── hos_planner.py  ← HOS rules state machine
│   │   │   └── log_builder.py  ← 24-hr per-day log grids
│   │   ├── serializers.py
│   │   ├── views.py            ← POST /api/plan/
│   │   └── urls.py
│   ├── requirements.txt, build.sh, Procfile, render.yaml, runtime.txt
│   └── .env.example
├── frontend/             ← Vite + React (deployed to Vercel)
│   ├── src/
│   │   ├── components/   ← Hero, TripForm, MapView, LogSheet, …
│   │   ├── lib/          ← api client, formatters, Zustand store
│   │   ├── App.tsx, main.tsx, index.css
│   │   └── types.ts
│   ├── vite.config.ts, vercel.json
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Local development

You'll need **Python ≥ 3.11** and **Node ≥ 20** (tested with Python 3.14 and
Node 24). Run the backend and frontend in separate terminals.

### 1. Backend (Django, port 8000)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt

cp .env.example .env                 # then fill in OPENROUTESERVICE_API_KEY (see below)
python manage.py migrate             # built-in tables only — the app itself is stateless
python manage.py runserver 127.0.0.1:8000
```

Sanity check:

```bash
curl http://127.0.0.1:8000/         # → {"status":"ok",...}
```

### 2. Frontend (Vite, port 5173)

```bash
cd frontend
npm install
cp .env.example .env                 # leave VITE_API_BASE_URL empty for local dev
npm run dev                          # → http://localhost:5173
```

The Vite dev server proxies `/api/*` → `http://127.0.0.1:8000` automatically,
so no CORS configuration is needed locally.

### Try it

Open `http://localhost:5173`, type three locations, hit **Plot the run**.

---

## API

One endpoint:

```
POST /api/plan/
Content-Type: application/json

{
  "current_location":  "Chicago, IL",
  "pickup_location":   "Indianapolis, IN",
  "dropoff_location":  "Dallas, TX",
  "cycle_used_hours":  12,
  "start_hour":        8         // optional, default 8
}
```

Returns a single document containing geocoded points, route geometry per leg,
trip summary, an ordered list of stops with coordinates, and per-day log
sheets (segments + remarks + totals).

---

## What you need to provide

**One API key.** Register at [openrouteservice.org](https://openrouteservice.org/dev/#/signup)
(free, ~30 seconds, no card) and paste the key into `backend/.env`:

```
OPENROUTESERVICE_API_KEY=your-key-here
```

Without it, the backend falls back to the public OSRM demo (works, but uses
the standard car profile and has no SLA — fine for testing, not production).

Everything else (OpenStreetMap tiles, Nominatim geocoding) is free and
keyless. Nominatim does ask that requests identify themselves; we set a
descriptive `User-Agent` already.

---

## Deployment

The split is intentional:

- **Frontend → Vercel** (static Vite build, fast CDN, generous free tier).
- **Backend → Render** (proper long-lived Python process; Vercel's serverless
  Python runtime is a poor fit for Django).

### Backend on Render

1. Push the repo to GitHub.
2. In Render: **New → Blueprint** and point it at the repo. The
   `backend/render.yaml` file does the rest.
3. After first deploy, set these env vars in the Render dashboard:
   - `OPENROUTESERVICE_API_KEY` — your key
   - `DJANGO_CSRF_TRUSTED_ORIGINS` — `https://<your-app>.vercel.app`
   - `CORS_ALLOWED_ORIGINS` — same as above (or any extra domains)
4. Note your service URL, e.g. `https://eld-trip-planner-api.onrender.com`.

### Frontend on Vercel

1. Import the same GitHub repo into Vercel; set **Root Directory** to
   `frontend` (Vercel detects Vite automatically thanks to `vercel.json`).
2. Set the env var:
   - `VITE_API_BASE_URL` = `https://eld-trip-planner-api.onrender.com`
3. Deploy. Subsequent pushes auto-deploy.

The backend already accepts any `*.vercel.app` origin via a regex in
`CORS_ALLOWED_ORIGIN_REGEXES`, so preview deployments work too.

---

## Stack & versions

| | |
|--|--|
| Python | 3.11+ (locally tested on 3.14) |
| Django | 5.2 |
| Django REST Framework | 3.17 |
| Node | 20+ (locally tested on 24) |
| React | 19 |
| Vite | 8 |
| TypeScript | 6 |
| Tailwind CSS | 4 (`@tailwindcss/vite`) |
| Motion | 12 |
| Leaflet / react-leaflet | 1.9 / 5 |
| Zustand | 5 |

---

## Assumptions baked into the planner

- Property-carrying driver, **70 hours / 8 days**.
- No adverse driving conditions.
- **55 mph** average truck speed (used to convert distance → driving time).
- **1 hour** on-duty for pickup, **1 hour** on-duty for drop-off.
- **15 minutes** on-duty for fuel; one fuel stop per **≤ 1,000 miles**.
- **30-min break** required after 8 cumulative driving hours.
- **10-hour off-duty reset** between driving days.
- **34-hour restart** triggered automatically if the 70/8 cycle would be
  exceeded mid-trip.

All of these are FMCSA defaults for property-carrying drivers per
49 CFR §395.

---

## What's not included (and why)

- **Auth / accounts** — not needed; the app is stateless and shareable via
  the URL form values.
- **Database persistence** — the trip is deterministic from the inputs;
  recomputing is fast enough that storage is just complexity for no gain.
- **Live traffic** — the planner uses average speed by design, since FMCSA
  log math doesn't change with traffic.

---

## License

MIT.
