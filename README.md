# Flexbook

Flexbook is an independent social network prototype. React, TypeScript, Tailwind and Vite power the interface. A Django API handles sessions, profiles, posts, followers, replies, private messages and reports.

[Desktop preview](docs/Flexbook-1440.png) · [Mobile preview](docs/Flexbook-390.png)

## Local development

Use Python 3.13 and Node 22. Run from the repository root.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DJANGO_DEBUG=1
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000
```

In a second terminal run the following.

```bash
npm ci --prefix web
npm run dev --prefix web
```

Open http://localhost:3000. Vite proxies /api/feed to Django. SQLite is a local fallback. Set DATABASE_URL before migrating to use PostgreSQL. The optional seed command only runs on an empty user table. It creates four fictional profiles with unusable passwords and sample photos. Register two test accounts in separate browser profiles to try messaging, followers and blocking.

Guest posts are browser-only. The app reads text from older local guest posts and never publishes those posts automatically. Account posts and messages use the server. Public posts and profile details are visible to guests. Followers can see follower posts and only the author sees private posts. Users can report a post under its options menu. Staff can review reports and hide posts at http://127.0.0.1:8000/admin/ after running python manage.py createsuperuser against the intended database. The admin is not published by the Vercel configuration.

## Vercel and Neon

1. Create a Neon Postgres project and obtain the pooled connection URL with TLS. Use separate databases or branches for previews and production.
2. Link the repository **root** as a Vercel project. The checked-in vercel.json builds web/dist and api/feed.py serves Django through WSGI.
3. In Vercel set DATABASE_URL to the pooled URL and DJANGO_SECRET_KEY to a freshly generated random value. Leave DJANGO_DEBUG unset. Set DJANGO_ALLOWED_HOSTS to any custom hostnames, comma-separated. Vercel deployment and project production hostnames are included automatically when the system environment variables are available.
4. For password reset email, configure EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD and DEFAULT_FROM_EMAIL for a STARTTLS mail service. Local debug mode prints reset links in the backend terminal.
5. In a trusted shell with the production environment loaded, use the direct Neon connection for migrations. Run python manage.py migrate and optionally python manage.py seed_demo once before the first deployment. Run python manage.py check --deploy. The prototype does not enable HSTS preload or force the policy onto all subdomains.
6. Deploy from the project root with vercel --prod. Check /api/feed, then test signup, a private post, and logout on the deployed origin.

See [Vercel Python functions](https://vercel.com/docs/functions/runtimes/python) and [Neon connection strings](https://neon.com/docs/connect/connect-from-any-app).

## Prototype limits

The app refreshes every 15 seconds while visible, returns the latest 100 accessible posts and 100 events, and stores uploads up to 3 MB in the database. Photos are resized. Video support is basic MP4 playback and has no transcoding or malware scanning. Use test content. Before a larger launch, add pagination, background media processing, private object storage and operational monitoring. Password recovery needs working SMTP outside development.

Older Git history contains database files and embedded settings. Rotate any credentials that were real, revoke old sessions and coordinate a history cleanup before redistributing the repository. Never upload a local archive, database or environment file.

## Checks

Use an isolated development or test database. Playwright creates a test account. Run the backend as above before starting the browser suite.

```bash
python manage.py test
npm run lint --prefix web
npm run build --prefix web
cd web
npx playwright install chromium
npm test
```

Set CHROME_BIN to use an installed Chrome executable. GitHub Actions runs these checks on PostgreSQL. Run npm run format from web to format frontend sources.

## Demo photographs

The seed images are from Unsplash. The profile names and posts are fictional.

[Portrait 1](https://images.unsplash.com/photo-1531123897727-8f129e1688ce) · [Portrait 2](https://images.unsplash.com/photo-1500648767791-00dcc994a43e) · [Portrait 3](https://images.unsplash.com/photo-1534528741775-53994a69daeb) · [Portrait 4](https://images.unsplash.com/photo-1506794778202-cad84cf45f1d) · [Lake](https://images.unsplash.com/photo-1470770841072-f978cf4d019e) · [Coffee](https://images.unsplash.com/photo-1442512595331-e89e73853f31) · [Road](https://images.unsplash.com/photo-1500530855697-b586d89ba3ee) · [City](https://images.unsplash.com/photo-1477959858617-67f85cf4f1df)
