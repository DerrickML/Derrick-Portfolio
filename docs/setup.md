# Local setup and migration

Use Node 24, MySQL 8.4 and `npm ci`. The install builds WebP images, icons and the local sortable library. No production database is needed for `npm test`.

1. Create an empty MySQL database with utf8mb4 and a dedicated account. For example, from an authenticated local MySQL administrator session:

```sql
CREATE DATABASE derrick_portfolio CHARACTER SET utf8mb4;
CREATE USER 'portfolio'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE ON derrick_portfolio.* TO 'portfolio'@'localhost';
USE derrick_portfolio;
SOURCE scripts/schema.sql
```

2. From the repository root run `npm run setup` to prepare missing **import fixtures** and a private .env. To generate the initial bcrypt hash, provide ADMIN_PASSWORD via a secure temporary environment variable for setup only. Remove it immediately afterward. Never put the plaintext password in .env or a command history. Existing non-placeholder hashes are preserved.
3. Set DB_USER, DB_NAME, DB_PASSWORD and DB_HOST/DB_PORT or DB_SOCKET in .env (see .env.example). Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH, SESSION_SECRET and PUBLIC_ORIGIN. Use NODE_ENV=development and BIND_HOST=127.0.0.1 locally. Set UPLOADS_DIR to an absolute persistent directory outside the deployment. Keep secrets and import data outside public/.
4. Prefer DB_SOCKET on Linux. For local TCP with caching_sha2_password, point DB_PUBLIC_KEY_FILE at a trusted copy of the MySQL server's public_key.pem for full authentication. Do not use plaintext TCP to a remote database.
5. Review the source files listed in the README. Run `npm run db:import -- --check`, then `npm run db:import` once. By default it skips old credentials. Only add `--include-secrets` for a vetted secrets.json. MySQL overrides for the admin hash and SMTP password take precedence over .env. Sessions, old logs, historical revisions and diagnostic files are not imported. Uploaded media must be copied separately.
6. Alternative for local schema owners: `npm run db:init` creates the tables and imports in one command if the account has CREATE privileges. The normal server does not require DDL access. Tables persist after a rejected import. Data inserts and read-back verification are transactional. Never re-import during upgrades.
7. Run `npm test`, then `npm start`. Open http://127.0.0.1:3003/admin.html. Change credentials in Settings, verify the SMTP hostname, test authentication and confirm delivery separately. Configure just one reminder scheduler. Real delivery is disabled on the initial Webdock baseline until subscriptions are enabled in Settings.

For integration testing, use a dedicated **empty** database named portfolio_test_<unique_suffix>, grant the test user schema permissions only there, set the matching DB_* environment variables and PORTFOLIO_TEST_MYSQL=1 before running npm test. Never use a production database. The test setup refuses to replace existing sections.

See [Webdock](webdock/README.md) for production, [admin operations](admin.md) for recovery, and [Worker setup](../workers/README.md) for an alternative scheduler.
