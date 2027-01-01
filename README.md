# IRON YEAR 2027 — Private Discipline Cockpit

A zero-backend, **AES-256-GCM encrypted**, laptop-first (mobile-responsive) React + Vite + Tailwind CSS PWA built to track your 365-day discipline plan across **Season 1 (Jan 1 – Apr 30)** and **Season 2 (May 1 – Dec 31)**.

## Quick Start (Local)
```bash
npm install
npm run dev
```

## Deploy to GitHub Pages (Free, 2 Minutes)
1. Push this folder to a **GitHub repo** (branch `main`).
2. Go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included `.github/workflows/deploy.yml` builds and publishes automatically.
4. Open your URL on laptop or phone and create your master passphrase. *(On phone, tap **Add to Home Screen** to install as a PWA.)*

## Privacy & Security
- Zero servers, zero external databases, zero paid APIs.
- All habits, logs, reflections, savings, and compressed body progress photos live exclusively inside your browser's **IndexedDB**, encrypted with **PBKDF2 + AES-256-GCM** using your passphrase.
- Use **Settings → Export Encrypted `.vault`** weekly to back up or sync between laptop and phone.
- **Remember your passphrase:** there is no recovery server.
