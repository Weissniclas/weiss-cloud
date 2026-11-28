# CLAUDE.md – Weiss Cloud (AgencyOS)

## Projekt
Interne Plattform unserer Social-Media-Agentur. Gesamtplan: docs/MASTERPLAN.md

## Stack
- Monorepo: Turborepo + pnpm
- apps/web: Next.js 16 (App Router, TypeScript, Cache Components), Tailwind v4
- apps/worker (ab Phase 2): Node.js-Worker (Docker) für Video, Publishing, Syncs
- Backend: Supabase (Postgres + RLS, Auth, Storage, Cron, Queues, Vault)
- Hosting: Vercel (Root Directory `apps/web`, Region fra1), `main` = Produktion

## Next.js 16 Hinweise
- Middleware heißt jetzt `proxy.ts` (apps/web/proxy.ts)
- Komponenten, die cookies()/headers() lesen, in `<Suspense>` wrappen (cacheComponents ist aktiv)
- Vor neuen APIs die Doku in apps/web/node_modules/next/dist/docs/ lesen

## Regeln
- Code, Datenbank, Commits auf Englisch; Oberflächentexte auf Deutsch
- Jede neue Tabelle hat org_id und bekommt in derselben Migration eine RLS-Policy
- Datenbankänderungen nur über supabase/migrations, danach Typen generieren
- Plattform-APIs nur über packages/integrations (Adapter-Interface)
- Geldbeträge als Integer in Cent; Zeiten als timestamptz (UTC), Anzeige Europe/Berlin
- Keine Secrets im Code; neue Variablen in .env.example eintragen (ohne Wert)
- Supabase-Secret-Key nur serverseitig, nie im Browser
- Kleine, fokussierte Commits im Format feat:/fix:/chore:/db:
- Vor jedem PR: pnpm lint && pnpm typecheck && pnpm test && pnpm build
- RLS-Änderungen immer mit Test in packages/db/test/rls.test.ts absichern (PGlite, kein Docker nötig)

## Befehle
- pnpm dev            # Web-App lokal (braucht apps/web/.env.local)
- supabase start      # lokale Datenbank (Docker)
- supabase db reset   # lokale DB neu aufsetzen inkl. seed.sql
- pnpm db:push        # Migrationen auf das verlinkte Supabase-Projekt anwenden (npx supabase migration new <name> für neue)
- pnpm db:types       # Typen aus der Remote-DB nach packages/db/src/types.ts generieren

## Supabase
- Projekt: arffwfaecrszplqrenii (eu-west-1), per `supabase link` verknüpft
- Neue Tabellen werden NICHT automatisch für die Data API freigegeben: Default-Grants für `authenticated` setzt Migration 20261128153610
- RLS-Hilfsfunktionen (SECURITY DEFINER) liegen im nicht exponierten Schema `private`, nicht in `public`
- Nach Schemaänderungen: `npx supabase db advisors --remote` prüfen
