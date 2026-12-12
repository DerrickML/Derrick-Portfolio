# GitHub to Webdock | derrickml.com

**Deployment runbook.** Target: DerrickML, IPv4 `89.28.236.41`. Serve the apex over HTTPS and redirect `www` to it. Preserve the other sites, gateway and mail routing. See the [assessment](../portfolio-review.md) for launch gates.

## 1. Check the shared server

- Recheck authoritative and public A/AAAA records for both names. These examples are IPv4 only. Resolve unexpected AAAA records or configure and test IPv6 before requesting a certificate. Recheck MX and the mail hostname separately. No change to MX is needed for a web move.
- In an authenticated shell, inventory listeners (`sudo ss -ltnp`), service status, relevant PM2 instances under their owners and existing HTTPS responses. Check free space, `node --version`, `command -v node`, `certbot certificates`, `sudo nginx -t` and the effective Nginx listeners and names. Treat the full Nginx configuration as private. Check for duplicate names, specific IP listeners, inherited cache rules and TLS settings. Keep a restorable server snapshot and private configuration backup.
- Confirm the proposed port 3187 and paths below are unused. Stop on a conflict. Do not replace default hosts, install a second Nginx, change the global Node version, stop other apps or expose the Node port. Use a dedicated supported Node 24 binary if the installed runtime is unsuitable. The unit assumes `/opt/portfolio-node24/bin/node`.
- Match existing `listen` conventions. Explicitly set the names in these files and preserve the existing default host for both ports. See [Nginx virtual host selection](https://nginx.org/en/docs/http/request_processing.html) and [Express proxy trust](https://expressjs.com/en/guide/behind-proxies.html).

## 2. Stage code independently of data

Use a reviewed full commit from [GitHub](https://github.com/DerrickML/Derrick-Portfolio). A public clone requires no repository write credential or private deployment key. Run `npm ci`, `npm test` and `npm audit --omit=dev` on Ubuntu/Node 24 in CI for every candidate. Block release on failed tests or unresolved high/critical findings. The original 8178601 baseline failed that gate. Keep deployment manual and SHA-specific until a rollback has been exercised.

Use an unprivileged deployment account, distinct from the runtime account. Provide it with a writable releases directory under a root-managed parent. From Bash, set `SHA` to the approved 40-character commit, then run in a fresh shell:

```bash
set -euo pipefail
[[ ${SHA:-} =~ ^[0-9a-f]{40}$ ]]
release="/srv/derrick-portfolio/releases/$SHA"
test ! -e "$release"
git clone --single-branch --branch main https://github.com/DerrickML/Derrick-Portfolio.git "$release"
cd "$release"
git merge-base --is-ancestor "$SHA" origin/main
git checkout --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
npm ci --include=optional
npm audit --omit=dev --audit-level=high
npm test
npm ci --prefix web --include=optional
npm audit --prefix web --audit-level=high
NEXT_TELEMETRY_DISABLED=1 npm --prefix web run build
npm --prefix web test
```

The lockfile is npm's. Do not transplant Windows dependencies. Sharp requires Linux-specific optional packages. Keep runtime files outside the checkout. Do not run setup or reset data on subsequent releases. Verify the runtime account can read and traverse the release but cannot write to it. Review configuration separately before installing any privileged file.

## 3. First installation only

- This host already runs MariaDB. Do not replace its packages or use its data directory. The separate [MySQL service](portfolio-db.service) uses verified Oracle MySQL 8.4 Ubuntu noble packages extracted under /opt/portfolio-mysql, with private libnuma, a dedicated portfolio-db user, mode 0700 /var/lib/portfolio-db and a group-restricted socket directory. It does not listen on TCP. Track vendor security updates separately because these binaries are outside the OS package manager. [MySQL initialization](https://dev.mysql.com/doc/refman/8.4/en/data-directory-initialization.html) is a one-time operation; do not initialize an existing data directory.
- The application user derrick-portfolio needs membership in portfolio-db for socket access, **not** ownership of MySQL storage. Use the [schema and import instructions](../setup.md) with DB_SOCKET=/run/portfolio-db/mysql.sock and a dedicated DML-only account. No database creation privileges are needed at runtime. Never import old sessions, unreviewed content or credentials into a new production site.
- Store secrets and DB settings in root-owned /etc/derrick-portfolio/runtime.env (0600), database administration credentials separately in db-admin.cnf (0600). Set NODE_ENV=production. Keep the runtime user as owner of /var/lib/derrick-portfolio/uploads and restrict writes to this state directory. Keep the release root-owned, readable by the service but immutable to it. The service sets its loopback binding, port and public origin.
- Keep /var/www/derrick-portfolio-acme readable to Nginx. Verify migration privately before linking the release. Use a separate admin password and new session/cron secrets. Old local files are not a backup of future edits.

## 4. Start privately

Create the `current` symlink and install the reviewed [systemd unit](derrick-portfolio.service) to `/etc/systemd/system/derrick-portfolio.service` as root, mode 0644. Adjust the absolute Node executable if necessary. Run `sudo systemd-analyze verify /etc/systemd/system/derrick-portfolio.service`, then `sudo systemctl daemon-reload` and `sudo systemctl enable --now derrick-portfolio`.

The unit sets BIND_HOST to bind **only** `127.0.0.1:3187`. The regular startup uses a port without a host. Do not start a second instance with npm or PM2. Verify the actual listener, service status, owner, logs and responses:

```bash
sudo systemctl is-active derrick-portfolio
sudo ss -ltnp 'sport = :3187'
curl -fsS http://127.0.0.1:3187/api/portfolio/profile | node -e "if (!JSON.parse(require('fs').readFileSync(0)).name) process.exit(1)"
curl -sS -o /dev/null -w '%{http_code} %{content_type}\n' http://127.0.0.1:3187/api/admin/dashboard
```

Expect 401 JSON for the private dashboard. A production session needs HTTPS through Nginx. A successful home page alone does not validate admin login.

Install [the web unit](derrick-portfolio-web.service) as a second root-owned service. Enable it with systemd after verifying that 3188 is free. The web process has a separate dynamic account and receives only the public origin and the loopback API address, never runtime.env. Keep the root and web lockfiles and the mockup assets together as one release. No MySQL schema change is needed. Do not run the Windows build in production.

Before switching a live site, back up the current release path, both unit files, HTTPS vhost and database. Run the candidate Express and Next services on unused loopback ports (e.g. 3189 and 3190) and check /api/public/portfolio, /admin, /, /resume, /resume.pdf, /sitemap.xml and project URLs by GET only. Stop the candidate pair. Switch current atomically, restart derrick-portfolio and derrick-portfolio-web and verify both locally. Install the candidate HTTPS configuration, test and reload Nginx. Only /assets/, /api/ and /send-email belong to Express. /admin and the legacy redirect belong to Next. Verify the public host again. On failure restore the previous symlink and unit files, restart the prior services and restore the previous vhost with nginx -t before reloading. On rollback to the original single-service deployment, disable the web unit. Preserve all DB state, including revisions. Never revert to a backend that exposes unpublished Insights via /api/site; keep that route filtered or disable it during rollback.

## 5. Add only the portfolio hosts

1. Install [http.conf](http.conf) as a new root-owned file under `/etc/nginx/sites-available/`, e.g. `derrick-portfolio-http.conf`. Link just that file into `sites-enabled`. Never symlink root-level Nginx configuration directly into a writable release. Check `sudo nginx -t`, including warnings. Only on success reload with `sudo systemctl reload nginx`.
2. Check a harmless file under `.well-known/acme-challenge/` through both public HTTP names. Both should return the exact file. Remove the test file. Request the certificate with the approved account and [Certbot webroot method](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot). Do not replace an existing certificate lineage without reviewing it.

```bash
sudo certbot certonly --webroot -w /var/www/derrick-portfolio-acme -d derrickml.com -d www.derrickml.com
```

3. Confirm the certificate paths and names. Adjust [https.conf](https.conf) if the lineage differs. Install and enable it separately as `derrick-portfolio-https.conf`, keeping HTTP enabled for renewal. Test before reloading again. Use the host's existing TLS policy and renewal automation. Ensure successful renewal reloads Nginx and rehearse `sudo certbot renew --cert-name derrickml.com --dry-run` using the actual lineage.
4. Verify all public names externally without skipping certificate verification. Confirm HTTP and HTTPS www redirect once to the HTTPS apex with the original path and query. Check that existing sites still match their baseline.

```bash
curl -sSI 'http://derrickml.com/?ref=check'
curl -sSI 'https://www.derrickml.com/?ref=check'
curl -fsSI https://derrickml.com/
curl -fsSI https://derrickml.com/admin.html
curl -fsS https://derrickml.com/api/site | node -e "JSON.parse(require('fs').readFileSync(0))"
curl -sS -o /dev/null -w '%{http_code} %{content_type}\n' https://derrickml.com/api/admin/dashboard
```

5. In a fresh browser session verify login, Overview, nine versioned admin reads, draft preview, media and logout. Verify changes with synthetic content in staging. No API route should be rewritten to an HTML fallback. Preserve cookies, `Origin`, `X-CSRF-Token`, `If-Match` and `X-Data-Version`. The provided proxy replaces forwarding headers for a direct, single-hop deployment. Revisit trust settings if another proxy is introduced.

## 6. Mail, monitoring and rollback

- Verify the saved SMTP host in Settings. The local configuration names `mail.derrickml.com`, whereas setup defaults to the website hostname. Check the mail provider's certificate and port. Saved settings take precedence over environment fallbacks. Set fresh credentials privately, run **Verify saved connection**, then confirm a controlled test delivery. No real email is required for the software test suite.
- Install portfolio-reminders.service and .timer under /etc/systemd/system. The timer checks every five minutes via loopback. Enable only one scheduler. Verify recipient, timezone and fresh cron secret before enabling real subscriptions.
- Install portfolio-backup.sh as root-owned /usr/local/sbin/portfolio-backup (0700), with portfolio-backup.service and .timer under /etc/systemd/system. Enable the timers with systemctl after daemon-reload. Daily backups at 01:30 UTC in /var/backups/derrick-portfolio contain SQL (except sessions), runtime.env and media. Retention is about two weeks. Restrict access, schedule a separate encrypted off-site copy, and periodically test extraction and restore to an isolated schema. Reapply scripts/schema.sql for the excluded sessions table. Check the recorded last scan as well as the timer status. Alert on missed scans or delivery errors.
- Monitor public JSON status/content type, HTTPS expiry, disk usage and service restarts. Keep encrypted off-host copies of state, uploads and secrets with a tested restore. The [admin export](../admin.md) is useful but excludes credentials and revision history.
- Record the active SHA and take a consistent private backup before changing a release. Switch an administrator-owned temporary symlink to `current` by same-filesystem rename and restart **only** `derrick-portfolio`. Expect a short restart. Never run two writers on the JSON store. Check stored data and the active process's working directory against the selected SHA.
- On failure, switch back to the previous release and restart only this unit. Do not overwrite newer content. For incompatible data, pause writes and restore into a separate location for review. For a first-install Nginx failure, disable only the newly added links, restore any changed portfolio configuration, test and reload. Verify all pre-existing hostnames again. A server-wide snapshot restore is not a normal application rollback.
