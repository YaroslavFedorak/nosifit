# NosiFit

A free fitness tracker I'm building for myself: workouts, food, steps, sleep and
recovery in one app instead of three.

I got tired of logging gym sessions in one place, calories in another and
never connecting the two. NosiFit puts them on one "Today" screen, so I can see
how a bad night or a light eating day lines up with how training went. It
started as a plain workout log in spring 2026 and kept growing from there.

It's in beta: the version starts with 0 until the public launch at 1.0.0. The
current version is in [VERSION](VERSION), what changed in each one in
[CHANGELOG.md](CHANGELOG.md), and how versions are chosen in
[docs/versioning.md](docs/versioning.md). Everything below works, but I still
change things often.

## What it does

**Start.** A short step-by-step setup before sign-up: goal, body, activity,
sports and a steps goal first, the account last. The answers prefill the
sign-up form.

**Today.** One screen for the day: what's planned, what's logged, what to do
next. The "+" button logs food, water, sleep or a set in a couple of taps.

**Training.** Workouts with sets, reps, weight and time, every exercise with its
own icon. A weekly plan with a location (home, gym, outside) and the equipment
you have for each day. Each sport you pick (running, swimming, cycling and
more) gets its own tab. Training history with a heatmap of activity over time.

Behind it there's a training model that estimates per-muscle load and fatigue
from the sets you log and uses that for suggestions. It's a heuristic model,
not science: research sets the direction of every effect, but a lot of the
numbers are my own assumptions, and they are marked as such in the code.
Details are in [docs/training-model.md](docs/training-model.md).

**Nutrition.** A food diary with calories and macros, water and body weight,
and a weekly calorie budget next to the daily one. Products can be added by
barcode; when a barcode is missing, you add the product yourself and can
suggest it for everyone, and I review suggestions before they reach the shared
catalog. Missing values (fibre, sugar, salt) stay "unknown" instead of quietly
becoming zero. More in [docs/nutrition-model.md](docs/nutrition-model.md).

**Steps.** Daily steps against your goal, with week, month, year and custom
range charts.

**Recovery.** Sleep and habit logging, and a daily recovery score.

**Telegram bot.** Most of my logging actually happens here. The bot logs food
in three taps and sleep in two, reads a barcode from a photo, shows the day's
card, and sends weigh-in and evening reminders and a weekly summary. It talks
to the app only through the API, never to the database, and it never sees a
password: you link it to your account on the website.
Setup and the sign-in flow: [telegram_bot/README.md](telegram_bot/README.md).

**Accounts.** Email and password with verification, Google and GitHub sign-in,
explicit consent for health data, a personal data export and account deletion.

The interface is in English, Polish, Ukrainian and Russian.

**Mobile apps.** Native Android and iOS apps on the same API are started in
[mobile/](mobile/README.md): sign-in and the Today screen so far.

## Stack

- **Backend:** Python 3.13, Flask, SQLAlchemy, Alembic / Flask-Migrate,
  PostgreSQL, Redis (rate limits), Authlib for OAuth
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query,
  React Router, Lucide icons
- **Bot:** aiogram 3
- **Mobile:** Kotlin with Jetpack Compose, Swift with SwiftUI
- **API:** versioned JSON API (`/api/v1`) with an OpenAPI description
- **Tests and CI:** pytest, GitHub Actions with real Postgres and Redis
- **Hosting:** Railway (EU), gunicorn, a daily database backup that is restored
  once to prove it loads

## How the code is laid out

```
backend/        models, services, the training and nutrition models
api/            JSON API routes
web/            Flask app: pages, sign-in, OAuth, tests
frontend/       React app, built into web/app/static/app and served at /app
telegram_bot/   the bot
mobile/         Android and iOS apps
auth/, shared/  session rules, translations and helpers used by several parts
migrations/     database migrations
ops/            the daily database backup job
docs/           notes on the architecture, API and models
```

It's one repo and two processes for now: the Flask app and the bot. I'm
splitting it into modules with strict import rules so the API can run as a
separate service later. See [docs/architecture.md](docs/architecture.md).

## Running it locally

You need Python 3.13, Node 22 and PostgreSQL.

```bash
git clone https://github.com/YaroslavFedorak/nosifit.git
cd nosifit

python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

cp .env.example .env             # fill in at least SECRET_KEY and DATABASE_URL
flask --app run db upgrade
python run.py
```

The site runs at http://localhost:5000, and the app itself at `/app`.

To rebuild the frontend:

```bash
cd frontend
npm ci
npm run build
```

The built files are committed, and CI fails if they don't match the source.

Redis is optional locally (rate limits fall back to per-process counters). In
production it's required. Every variable is listed in `.env.example`.
Deployment notes are in [DEPLOY.md](DEPLOY.md).

Tests:

```bash
python -m pytest -q web/tests
```

## What's next

- The native apps, up to Google Play and the App Store
- Clearer training and recovery analytics
- Moving the API out into its own service

---

Made by [Yaroslav Fedorak](https://github.com/YaroslavFedorak).
