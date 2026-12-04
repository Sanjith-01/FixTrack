# FixTrack — Live Job-Card & Quote-Approval Platform

FixTrack is a full-stack web application built for local repair shops (electronics, mobile/laptop repair, two-wheeler mechanics, home appliances) and tailoring shops. It replaces paper job slips and repeated status-check phone calls with live tracking links, versioned digital quote approvals, 4-digit OTP pickup verification, and auto-generated A4 PDF receipts.

## Tech Stack

- **Frontend (`client/`):** HTML5, CSS3 (Dark-Gradient Glassmorphic UI, Flexbox, CSS Grid), Vanilla ES6+ Modules, Fetch API, IntersectionObserver
- **Backend (`server/`):** Node.js, Express.js, Mongoose (MongoDB Atlas), Zod, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `pdfkit`

## Folder Structure

```text
fixtrack/
├── client/
│   ├── index.html
│   ├── login.html
│   ├── dashboard.html
│   ├── job.html
│   ├── track.html
│   ├── serve.json
│   ├── css/styles.css
│   └── js/
│       ├── config.js
│       ├── ui.js
│       ├── auth.js
│       ├── dashboard.js
│       ├── job.js
│       └── track.js
├── server/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   └── app.js
│   ├── scripts/seed.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Local Development Setup

### 1. Configure Backend Environment (`server/.env`)

Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/fixtrack?retryWrites=true&w=majority
JWT_SECRET=<64-character-random-hex-secret>
CLIENT_URL=http://localhost:5500
```

Generate a 64-character hex `JWT_SECRET` using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Install Dependencies & Seed Demo Data

```bash
cd server
npm install
npm run seed
```

### 3. Start the API Server

```bash
cd server
npm start
```

The API server runs on `http://localhost:5000` (health check: `GET /api/health`).

### 4. Serve the Frontend (`client/`)

Serve the `client/` directory on `http://localhost:5500` (matching `CLIENT_URL` in `server/.env`), for example with VS Code Live Server or:

```bash
npx serve client -l 5500
```

Then open `http://localhost:5500/index.html`.

## Demo Credentials

After running `npm run seed`, use these credentials on `login.html` (or click **Fill Demo Shop Credentials**):

- **Email:** `demo@fixtrack.app`
- **Password:** `Demo@1234`

The seed script creates 4 sample jobs across `QUOTE_SENT`, `IN_PROGRESS`, `READY` (OTP: `4829`), and `DELIVERED` states and prints their public `track.html?token=...` links in the terminal.

## Deployment Guide

### Backend on Render

1. Create a new **Web Service** on Render pointing to this repository with **Root Directory** set to `server`.
2. **Build Command:** `npm install`
3. **Start Command:** `npm start`
4. Set environment variables in Render:
   - `MONGO_URI`: Your MongoDB Atlas connection string
   - `JWT_SECRET`: 64-character random hex secret
   - `NODE_ENV`: `production`
   - `CLIENT_URL`: Your live Vercel frontend URL (e.g., `https://fixtrack.vercel.app`)

### Frontend on Vercel

1. Update the production fallback URL in `client/js/config.js` (`https://fixtrack-api.onrender.com`) to match your live Render service URL.
2. Create a new **Project** on Vercel with **Root Directory** set to `client` and **Framework Preset** set to `Other` (no build command needed).
3. Deploy and verify `CLIENT_URL` on Render matches your Vercel domain exactly.
