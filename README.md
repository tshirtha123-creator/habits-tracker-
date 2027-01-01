# Challenge 2027

A personal habit tracker with the full 2027 calendar, 14 configured activities and a monthly dashboard matrix.

## Local setup

1. Copy `.env.example` to `.env.local`. Set your PostgreSQL URL, an application password and a separate random session secret. Use a dedicated schema for this app.
2. Run `npm ci` and `npm run db:setup`.
3. Run `npm run dev` and open http://127.0.0.1:3000.

The setup creates the challenge schema and seeds its activity definitions and product milestones. It does not import another workspace. The integration tools in this repository are historical and should only be used against disposable storage. The current branch is intended for local use.

## Hostinger build

Use the repository build command `npm run build`. It invokes Webpack for production builds so the CSS pipeline can run on hosts that restrict Turbopack's loopback worker connections.

## Hostinger database

Set DATABASE_URL to the Neon connection string for the intended tracker. Leave DATABASE_SCHEMA unset to use sixty_restored, or set it explicitly to the schema containing your Challenge data. Apply npm run db:setup once for an empty database using the same environment. Set APP_PASSWORD and SESSION_SECRET through Hostinger's environment settings.
