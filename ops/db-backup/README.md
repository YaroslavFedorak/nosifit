# Database backups

A Railway cron service (`db-backup`) built from this folder copies the
Postgres database into a Railway storage bucket every day at 03:00 UTC.

Each run:

1. dumps the database with `pg_dump` (custom format);
2. restores the dump into a scratch database `backup_restore_check` on the same
   server and fails if any table is missing, then drops it;
3. uploads it as `daily/nosifit-YYYY-MM-DD.dump`, and as
   `monthly/nosifit-YYYY-MM.dump` if this month has no copy yet;
4. records the copy in the `backup_runs` table;
5. deletes daily copies older than `DAILY_KEEP_DAYS` (30) and keeps the newest
   `MONTHLY_KEEP` (12) monthly copies.

If today has no row in `backup_runs` by 04:00 UTC, the web app sends the
administrators a Telegram message (`backend/app/services/admin_alerts.py`);
the last copy is also shown on `/admin/analytics`.

## Service settings

| Setting | Value |
|---|---|
| Source | this repository, branch `main`, root directory `ops/db-backup` |
| Cron schedule | `0 3 * * *` |
| Watch paths | `ops/db-backup/**` |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
| `AWS_*` | references to the bucket's credentials |

## Restoring

Download a copy from the bucket (the Railway dashboard, or any S3 client with
the bucket's credentials), then restore it into an **empty** database:

```bash
createdb nosifit_restored
pg_restore --no-owner --no-privileges --dbname=nosifit_restored nosifit-2026-12-04.dump
```

To replace the live database, stop `web` and `telegram bot` first, restore into
a new database, check it, then point `DATABASE_URL` at it. Restoring with
`--clean` over the live database removes data written since the copy.
