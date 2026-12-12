# Derrick L. Mayiku — Personal Portfolio

Next.js and TypeScript render the public portfolio. Express 5 handles the editor, publishing, uploads, email and reminders. MySQL remains the single source of truth. No second API domain is needed.

🔗 **Live**: [derrickml.com](https://derrickml.com)

---

## ✨ Features

- **Dynamic Content** — Portfolio content, public section labels, navigation labels, imagery, projects, and contact UI copy are rendered from MySQL-backed APIs
- **Admin Dashboard** — Sign in at `/admin` to manage projects, Insights, appearance, media, mail, subscriptions and account settings.
- **Testimonials** — Loaded from a configurable external JSON/Google Sheets API
- **Contact Form** — Server-side email delivery via configurable Nodemailer SMTP with CAPTCHA protection
- **Private Subscription Tracker** — Admin-only renewal tracking for domains, SaaS tools, hosting, and client services with configurable email reminders
- **Security Hardened** — Helmet CSP headers, rate limiting, input validation, bcrypt auth

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Server** | Node.js 20.9+, Express 5 |
| **Auth** | express-session, bcryptjs |
| **Security** | helmet (CSP), express-rate-limit |
| **Email** | Nodemailer |
| **Frontend** | Next.js, React, TypeScript, Tailwind CSS, Lucide |
| **Data** | MySQL 8.4 (InnoDB), persistent media directory |

---

## 📁 Project Structure

```
Derrick-Portfolio/
├── server.js              # Express server, API routes, auth
├── .env                   # Credentials (gitignored)
├── package.json
├── package-lock.json      # Reproducible npm dependency tree
├── nodemon.json
├── scripts/
│   └── setup-data.js      # Creates missing .env and data/*.json files
│
├── data/                  # Private import fixtures only, never read by the running site
│   ├── profile.json       # Name, tagline, about text, details, social links
│   ├── skills.json        # Skills with percentages
│   ├── interests.json     # Interests with icons and colors
│   ├── resume.json        # Summary, experience, education, certs, honors
│   ├── contact.json       # Address, emails, phones, social links
│   ├── projects.json      # Project cards and modal details
│   ├── settings.json      # Non-secret runtime settings and images
│   ├── site.json          # Public navigation, labels, visibility, testimonials source
│   ├── subscriptions.json # Private renewal/subscription tracker data, gitignored
│   └── secrets.json       # Runtime secrets created by admin settings, gitignored
│
├── workers/               # Optional Cloudflare Worker cron scheduler
│   ├── subscription-reminder-cron.mjs
│   ├── subscription-reminder-wrangler.example.toml
│   └── README.md
│
├── public/assets/         # Original images, generated images and local uploads
└── web/                   # Next.js app with its own npm lockfile
    ├── app/admin/         # React Portfolio Studio
    ├── app/               # Public pages, case studies, Insights and resume
    ├── artwork/           # Source artwork and licensed fonts
    └── scripts/           # Asset generation and browser/route checks
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 24 LTS for development and production

### Installation

```bash
git clone https://github.com/DerrickML/Derrick-Portfolio.git
cd Derrick-Portfolio
npm ci
npm run setup
# Configure the MySQL connection and admin hash as described in docs/setup.md.
npm run db:init
```

MySQL is required. `data/` is a gitignored import source only. `npm run setup` creates the missing private runtime files and a `.env` file when needed without overwriting existing local data.

Full setup documentation is in [docs/setup.md](docs/setup.md).

See the [portfolio review](docs/portfolio-review.md) and the [GitHub to Webdock deployment guide](docs/webdock/README.md) for release checks, Nginx, HTTPS, private storage and rollback.

Admin workflows, draft preview, media management, security, and backup/restore procedures are documented in [docs/admin.md](docs/admin.md). The admin now includes an Overview dashboard, grouped Settings, explicit publishing, recovery history, and mobile navigation. Supporting validation, storage, and outbound-network helpers live in `lib/`; integration tests live in `tests/`.

### Environment Variables

Create a `.env` file in the project root:

```env
DB_HOST=127.0.0.1
DB_USER=portfolio
DB_PASSWORD=<database_password>
DB_NAME=derrick_portfolio

# Email (for contact form)
EMAIL_USERNAME=your@email.com
EMAIL_PASSWORD=your_email_password

# Admin Panel
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=<bcrypt_hash>
SESSION_SECRET=<random_string>

# Private cron endpoint for subscription reminders
CRON_SECRET=<random_string>
```

`.env.example` contains the complete key list. `npm run setup` can create or complete `.env` from the expected defaults.

To generate a password hash:

```bash
node -e "require('bcryptjs').hash('YOUR_PASSWORD', 10).then(h => console.log(h))"
```

### Run

```bash
# Development (with auto-reload)
npx nodemon

# Production
npm start
```

Express serves only the API and image assets on **http://127.0.0.1:3003**.
In a second terminal run `npm ci --prefix web` and `npm --prefix web run dev`, then open
**http://127.0.0.1:3188** or **http://127.0.0.1:3188/admin**. Use that exact loopback hostname
for same-origin development. Set PORTFOLIO_API in the web process if the backend port changes.
Never copy the backend credentials into the Next.js project.

Run `npm test`, `npm --prefix web run build` and `npm --prefix web test` before a release.
The last command launches the built application on port 3198 against a disposable API.
Run `npm --prefix web run test:browser` with Chrome on Windows or Playwright Chromium on Linux
(`npx playwright install --with-deps chromium --only-shell` in `web/`). This runs in CI and uses
synthetic local data and credentials. It needs port 3197 free. Screenshots go under ignored tmp/.
The browser checks do not need the live website or a configured database.
The web build uses artwork and licensed DM Sans and signature fonts from web/artwork.
See [deployment](docs/webdock/README.md) for the two production services.

---

## 📡 API Endpoints

### Public

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/public/portfolio` | Public render snapshot, excluding private settings and unpublished articles |
| `GET` | `/api/portfolio/:section` | Get portfolio data (`profile`, `skills`, `interests`, `resume`, `contact`, `projects`) |
| `GET` | `/api/settings/public` | Get public-safe image and analytics settings |
| `GET` | `/api/site` | Get public site navigation, labels, visibility, and testimonials config |
| `GET` | `/api/testimonials` | Get the public testimonials from a Sheets or JSON feed |
| `POST` | `/send-email` | Submit contact form (rate-limited) |
| `GET` | `/api/contact/challenge` | Create a short-lived, session-bound arithmetic challenge |

### Admin (session-protected)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/admin/login` | Authenticate with username/password |
| `POST` | `/api/admin/logout` | End session |
| `GET` | `/api/admin/check` | Check auth status |
| `GET` | `/api/admin/dashboard` | Read content issues, status, renewals, and activity |
| `POST` | `/api/admin/testimonials/preview` | Load a draft testimonial feed without publishing |
| `GET` | `/api/admin/portfolio/:section` | Read content and version headers for editing |
| `PUT` | `/api/admin/portfolio/:section` | Update a portfolio section |
| `GET` | `/api/admin/settings` | Read admin settings without exposing stored passwords |
| `PUT` | `/api/admin/settings` | Save SMTP, image, and analytics settings |
| `GET` | `/api/admin/site` | Read public site configuration |
| `PUT` | `/api/admin/site` | Save public site configuration |
| `POST` | `/api/admin/password` | Change admin password |
| `POST` | `/api/admin/uploads/:type` | Upload an authenticated image (`background`, `profile`, `project`, `general`) |
| `GET` | `/api/admin/subscriptions` | Read private subscription tracker data |
| `PUT` | `/api/admin/subscriptions` | Save subscription tracker data |
| `POST` | `/api/admin/subscriptions/reminders/run` | Manually run due reminder scan |
| `POST` | `/api/admin/subscriptions/test-email` | Send a test reminder email |
| `POST` | `/api/admin/settings/verify-email` | Verify saved SMTP connection without sending mail |
| `GET` | `/api/admin/media` | List uploaded images and references |
| `DELETE` | `/api/admin/media/:group/:name` | Delete an unused image |
| `GET` | `/api/admin/revisions` | List recovery points |
| `GET` | `/api/admin/revisions/:id` | Review one recovery point |
| `POST` | `/api/admin/revisions/:id/restore` | Restore with a current `If-Match` version |
| `POST` | `/api/admin/backups` | Snapshot all editable sections |
| `GET` | `/api/admin/backup/export` | Download content and uploaded media, excluding credentials |
| `POST` | `/api/admin/links/check` | Check saved public links |

Admin writes require `X-CSRF-Token`; PUT saves also require `If-Match`. See [the API and deployment notes](docs/admin.md#deployment-and-testing). Keep one Node process per database; reminder scheduling and media operations do not support cluster mode.

### Private Cron

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/cron/subscription-reminders` | Cron-only reminder endpoint protected by `Authorization: Bearer <CRON_SECRET>` |

---

## 🔒 Security

- **Helmet** — Strict Content Security Policy with whitelisted CDNs
- **Rate Limiting** — Email and admin-login throttling
- **Input Validation** — Length limits and format checks on all inputs
- **bcrypt** — Hashed admin password (never stored in plaintext)
- **Secret split** — Runtime SMTP password and admin password override are stored in the private MySQL secrets record
- **Private operational data** — Subscription tracker data stays in MySQL behind admin authentication
- **Session Auth** — httpOnly, same-site cookies with 24h expiry
- **Atomic Saves** — Version-checked InnoDB transactions save content and revisions together
- **Scoped client scripting** — App interactions use external JS modules and event delegation

---

## 🧑‍💼 Admin Panel

Access at `/admin` after starting both processes. Features:

- **Profile** — Edit name, tagline, about text, personal details, social links, SEO meta
- **Skills** — Add/remove skills with percentage sliders
- **Interests** — Manage interest names and accent colours
- **Resume** — Full editor for summary, experience, education, certifications, honors, research
- **Contact** — Edit address, emails, phones, social links
- **Projects** — Add, edit, delete, and reorder project cards
- **Subscriptions** — Track renewals for domains, SaaS, hosting, and client services with multiple email reminders per item
- **Appearance, Site & navigation, Insights** — Manage the design, menus, labels, visibility and articles together
- **Testimonials** — Configure and preview the continuous slider, source, speed, direction, card layout and author details
- **Settings and Security** — Configure SMTP, site images and analytics, change the admin password and review activity
- **Media library and Recovery** — Manage images, review revisions, create snapshots and export a backup

Published changes persist in MySQL and are reflected on the public site.

### Subscription Reminder Cron

The portfolio app owns the data and sends email. A scheduler only needs to call:

```http
POST https://your-domain.com/api/cron/subscription-reminders
Authorization: Bearer <CRON_SECRET>
```

An optional Cloudflare Worker scaffold is included in `workers/`. Copy the example Wrangler file, set `PORTFOLIO_CRON_URL`, add `CRON_SECRET` as a Wrangler secret, then deploy:

```bash
cd workers
copy subscription-reminder-wrangler.example.toml wrangler.toml
npx wrangler secret put CRON_SECRET
npx wrangler deploy
```

---

## 📬 Contact

- **Email**: [d.maiku@derrickml.com](mailto:d.maiku@derrickml.com)
- **LinkedIn**: [Derrick L. Mayiku](https://www.linkedin.com/in/derrick-l-mayiku/)
- **Twitter / X**: [@malderok01](https://twitter.com/malderok01)

---

## 📄 License

ISC © [Derrick L. Mayiku](https://derrickml.com)
