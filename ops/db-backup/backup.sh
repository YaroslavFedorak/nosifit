#!/bin/sh
# Daily copy of the Postgres database into the Railway bucket.
# Runs as a Railway cron service; see README.md next to this file.
set -eu

: "${DATABASE_URL:?}" "${AWS_S3_BUCKET_NAME:?}" "${AWS_ENDPOINT_URL:?}"

DAILY_KEEP_DAYS="${DAILY_KEEP_DAYS:-30}"
MONTHLY_KEEP="${MONTHLY_KEEP:-12}"

bucket="s3://${AWS_S3_BUCKET_NAME}"
day="$(date -u +%Y-%m-%d)"
month="$(date -u +%Y-%m)"
file="/tmp/nosifit-${day}.dump"
check_db="backup_restore_check"
# Railway's DATABASE_URL ends in /<database> with no query string, so the
# check database is reached by swapping the last path segment.
check_url="${DATABASE_URL%/*}/${check_db}"

# Railway shows anything on stderr as an error; keep Postgres NOTICEs off it.
export PGOPTIONS="-c client_min_messages=warning"

aws configure set default.s3.addressing_style virtual

drop_check_db() {
    psql "$DATABASE_URL" -q -c "DROP DATABASE IF EXISTS ${check_db}" || true
}
trap drop_check_db EXIT

echo "dump: starting"
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$file"
echo "dump: $(du -h "$file" | cut -f1)"

# A copy only counts once it restores: load it into a scratch database and
# compare the tables that came back with the tables in the archive.
drop_check_db
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${check_db}"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$check_url" "$file"
expected="$(pg_restore --list "$file" | grep -c ' TABLE DATA ')"
restored="$(psql "$check_url" -tA -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")"
if [ "$expected" != "$restored" ]; then
    echo "restore check: FAILED, archive has $expected tables, restored $restored" >&2
    exit 1
fi
echo "restore check: ok, $restored tables, migration $(psql "$check_url" -tA -c 'SELECT version_num FROM alembic_version')"
drop_check_db

aws s3 cp "$file" "$bucket/daily/nosifit-${day}.dump" --only-show-errors
echo "upload: daily/nosifit-${day}.dump"
if ! aws s3 ls "$bucket/monthly/nosifit-${month}.dump" >/dev/null 2>&1; then
    aws s3 cp "$file" "$bucket/monthly/nosifit-${month}.dump" --only-show-errors
    echo "upload: monthly/nosifit-${month}.dump"
fi

# The web app alerts the admins when today has no row here (admin_alerts.py).
# A missing table (before its migration ran) must not fail a good copy.
size="$(stat -c %s "$file")"
if psql "$DATABASE_URL" -q -c "INSERT INTO backup_runs (size_bytes, tables) VALUES (${size}, ${restored})"; then
    echo "recorded: backup_runs"
else
    echo "warning: the run was not recorded in backup_runs" >&2
fi

# File names carry the date, so string order is date order.
cutoff="nosifit-$(date -u -d "@$(( $(date +%s) - DAILY_KEEP_DAYS * 86400 ))" +%Y-%m-%d).dump"
for name in $(aws s3 ls "$bucket/daily/" | awk -v c="$cutoff" '$4 ~ /^nosifit-/ && $4 < c {print $4}'); do
    aws s3 rm "$bucket/daily/$name" --only-show-errors
    echo "pruned: daily/$name"
done
for name in $(aws s3 ls "$bucket/monthly/" | awk '$4 ~ /^nosifit-/ {print $4}' | sort -r | tail -n +"$((MONTHLY_KEEP + 1))"); do
    aws s3 rm "$bucket/monthly/$name" --only-show-errors
    echo "pruned: monthly/$name"
done

echo "done"
