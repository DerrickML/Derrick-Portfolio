#!/bin/bash
set -euo pipefail
umask 077
root=/var/backups/derrick-portfolio
install -d -m 700 "$root"
stage=$(mktemp -d "$root/.stage-XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
/opt/portfolio-mysql/usr/bin/mysqldump --defaults-file=/etc/derrick-portfolio/db-admin.cnf \
    --single-transaction --no-tablespaces --ignore-table=derrick_portfolio.portfolio_sessions \
    derrick_portfolio > "$stage/portfolio.sql"
test -s "$stage/portfolio.sql"
archive="$root/portfolio-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
tar -czf "$stage/snapshot.tar.gz" -C "$stage" portfolio.sql \
    -C /var/lib/derrick-portfolio uploads -C /etc/derrick-portfolio runtime.env
tar -tzf "$stage/snapshot.tar.gz" >/dev/null
mv "$stage/snapshot.tar.gz" "$archive"
find "$root" -maxdepth 1 -type f -name 'portfolio-*.tar.gz' -mtime +14 -delete
