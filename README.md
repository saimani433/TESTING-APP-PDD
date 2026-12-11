# VocaVision AI

**Live App Link (Open Directly in Browser / Phone):**
👉 **[Open VocaVision AI App](https://saimani433.github.io/TESTING-APP-PDD/)**

**Downloads & Automated Test Reports:**
- 📊 **[All 4 Test Suites & Excel Reports (Selenium, Appium, Security, 100-VU Load Test)](https://github.com/saimani433/TESTING-APP-PDD/actions/workflows/all-tests-pipeline.yml)**
- 🔒 **[Security Assessment Pipeline Reports (`Vulnerability Test Results/`)](https://github.com/saimani433/TESTING-APP-PDD/actions/workflows/security-review.yml)**
- 📱 **[Download Android APK (`app-debug.apk`)](https://github.com/saimani433/TESTING-APP-PDD/actions/workflows/build-android-apk.yml)**

> **Note for Live Login & Neon Database on GitHub Pages:**
> GitHub Pages hosts the React frontend cleanly over HTTPS. To connect live Signup/Login, AI Mock Interviews, and the 700-MCQ bank to Neon PostgreSQL from the live link:
> 1. Deploy `backend/` on Render using `render.yaml` (set `DATABASE_URL` and `CLIENT_URL=https://saimani433.github.io`).
> 2. In this GitHub repository's **Settings → Secrets and variables → Actions → Variables**, set `VITE_API_URL` to `https://<your-render-service>.onrender.com/api` and re-run **Deploy Live App to GitHub Pages**.

---

AI-powered intelligent mock interview and candidate performance analysis platform using React, TypeScript, Tailwind CSS, Express 5, Neon PostgreSQL, OpenRouter AI, voice/eye-contact analytics, and 700 domain MCQs.

## Structure

- `frontend` — React + TypeScript + Vite + Capacitor mobile web frontend
- `backend` — Express + TypeScript REST API & Neon PostgreSQL schema
- `selenium-tests` — 320+ Selenium Web E2E tests (`selenium-tests/tests/login-tests.js`) + Excel summary/details report
- `appium-tests` — 320+ Appium Mobile E2E tests (`appium-tests/appium-e2e-tests.js`) + Excel summary/details report
- `security-tests` & `Vulnerability Test Results` — SAST, non-destructive DAST, dependency audit, Markdown & Excel security reports
- `load-tests` — 100 Virtual Users x 60s Baseline Load Test (`load-tests/baseline-load-test.mjs`) + Excel throughput/latency report

## Run Locally

```bash
cd backend
npm install
copy .env.example .env
npm run db:schema
npm run dev
```

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5188
```
