# AgencyOS – Masterplan für die eigene Agentur-Cloud

> **Arbeitstitel:** AgencyOS (Name frei änderbar)
> **Stand:** 28.11.2026 · Version 1.0
> **Ablage im Repo:** `docs/MASTERPLAN.md`
> **Stack:** Vercel · Supabase · GitHub (ein Repo, Branch `main`)

---

## Inhalt

0. [Kurzfassung](#0-kurzfassung)
1. [Vision & Ziele](#1-vision--ziele)
2. [Annahmen & offene Entscheidungen](#2-annahmen--offene-entscheidungen)
3. [Systemarchitektur](#3-systemarchitektur)
4. [Tech-Stack](#4-tech-stack)
5. [Repo-Struktur & Git-Workflow](#5-repo-struktur--git-workflow)
6. [Module im Detail](#6-module-im-detail)
7. [Datenmodell & Rechte](#7-datenmodell--rechte)
8. [Plattform-Integrationen: was die APIs wirklich erlauben](#8-plattform-integrationen-was-die-apis-wirklich-erlauben)
9. [Automatisierung & Hintergrundjobs](#9-automatisierung--hintergrundjobs)
10. [Sicherheit & DSGVO](#10-sicherheit--dsgvo)
11. [Umgebungen, CI/CD & Deployment](#11-umgebungen-cicd--deployment)
12. [Roadmap in Phasen](#12-roadmap-in-phasen)
13. [Laufende Kosten (grob)](#13-laufende-kosten-grob)
14. [Risiken & Gegenmaßnahmen](#14-risiken--gegenmaßnahmen)
15. [Startcheckliste](#15-startcheckliste)
16. [So bauen wir es zusammen](#16-so-bauen-wir-es-zusammen)
17. [Anhang: CLAUDE.md, .env.example, Adapter-Interface, SQL-Grundgerüst](#17-anhang)

---

## 0. Kurzfassung

- **Was:** Eine interne Web-App, in der die ganze Agentur läuft: Kunden, Sales, Content-Planung mit Auto-Posting, automatischer Videoschnitt, Ads-Zahlen, Umsatz und Reports.
- **Wie:** Next.js-App auf **Vercel**, **Supabase** als Backend (Datenbank, Login, Dateien, Cron, Queues), dazu ein **eigener Worker-Server** für Videos und lange Jobs. Alles in **einem GitHub-Repo**, `main` = Produktion.
- **Module:** Cockpit · Kunden (CRM) · Sales-Pipeline · Content & Auto-Publishing · Video-Studio · Ads · Finanzen · Analytics & Reports · Team & Aufgaben · Kundenportal · KI-Assistent.
- **Reihenfolge:** Fundament → Kunden & Sales → Content & Publishing → Finanzen & Cockpit → Video → Ads & Reports → KI, Portal, weitere Plattformen.
- **Kritischer Pfad:** Die Freigaben der Plattformen (Meta App Review, TikTok-Audit, LinkedIn Community Management API, YouTube-Audit) dauern Tage bis Wochen. **Die beantragen wir in Woche 1**, parallel zum Bauen.

---

## 1. Vision & Ziele

### Vision
Ein System statt 15 Tools. Jeder Kunde, jeder Post, jedes Video, jeder Euro und jeder Lead ist an einem Ort, und alles Wiederholbare läuft automatisch.

### Messbare Ziele für Version 1

| Ziel | Messgröße |
|---|---|
| Content läuft ohne manuelles Posten | Post einmal anlegen → Freigabe → wird automatisch auf allen gewählten Kanälen veröffentlicht |
| Videos schneller fertig | Rohvideo hochladen → in unter 15 Minuten Reels mit Untertiteln & Kunden-Branding in 9:16 / 1:1 / 4:5 / 16:9 |
| Überblick auf einen Blick | Cockpit zeigt MRR, offene Rechnungen, Pipeline-Wert, Ad-Spend, Posting-Status |
| Reporting ohne Handarbeit | Monatsreport pro Kunde mit einem Klick (oder automatisch am 1. des Monats) |
| Keine verlorenen Leads | Jeder Lead hat einen Status und ein nächstes Follow-up-Datum |

### Bewusst NICHT in Version 1
- **Keine eigene Buchhaltung.** Rechnungen & Buchhaltung bleiben in Lexware Office (ehem. lexoffice) oder sevDesk. Wir lesen die Daten nur aus bzw. stoßen Rechnungen an.
- ~~**Kein Timeline-Videoeditor.**~~ *Geändert am 06.12.2026:* Das Video-Studio (`/video`) hat einen einfachen Schnitt-Editor im Browser (Teilen, Kürzen, Umsortieren, Ausschnitt, Texte, Export in alle Formate, rendert per WebCodecs). Aufwendiger Feinschnitt bleibt in Premiere/CapCut/DaVinci; die Automatik (Untertitel, Pausen raus) folgt mit dem Worker.
- **Kein SaaS für andere Agenturen**, aber die Architektur ist mandantenfähig (`org_id` überall). Ein späterer Verkauf an andere Agenturen bleibt also möglich.

---

## 2. Annahmen & offene Entscheidungen

### Annahmen
- „Versus“ = **Vercel** (Hosting der Web-App).
- **Ein GitHub-Repo** (Monorepo) mit `main` als einzigem dauerhaften Branch.
- Agentur sitzt in Deutschland → DSGVO, EU-Hosting, deutsche Rechnungsregeln.
- Kanäle: Instagram, Facebook, TikTok, LinkedIn, YouTube (Shorts).

### Offene Entscheidungen (mit Vorschlag)

| # | Frage | Vorschlag, falls nichts anderes entschieden wird |
|---|---|---|
| 1 | Wie viele Kunden / Teammitglieder? | Auslegung für bis 50 Kunden, bis 10 Nutzer |
| 2 | Welche Plattformen zuerst? | Instagram + Facebook (eine Meta-App), dann TikTok, LinkedIn, YouTube |
| 3 | Buchhaltungstool? | Das, was ihr schon nutzt. Sonst Lexware Office oder sevDesk |
| 4 | Zahlungen der Retainer? | Stripe mit SEPA-Lastschrift für wiederkehrende Zahlungen, oder klassisch per Rechnung aus dem Buchhaltungstool |
| 5 | Eigene Posting-Integration oder fertige Posting-API? | Eigene Adapter-Schicht. Start mit Meta nativ, für TikTok/LinkedIn übergangsweise eine fertige Posting-API, bis eigene Audits durch sind |
| 6 | Kundenportal in v1? | v1: Freigabe-Links ohne Login. Portal mit Login später |
| 7 | Videos: eigener Server oder Render-Dienst? | Eigener Worker (FFmpeg + Remotion im Docker-Container) |
| 8 | App-Name & Domain | z. B. `app.deine-agentur.de` |

---

## 3. Systemarchitektur

```mermaid
flowchart LR
  subgraph USERS["Nutzer"]
    T["Team"]
    K["Kunden (Freigabe-Links / Portal)"]
  end

  subgraph VERCEL["Vercel (Region Frankfurt)"]
    WEB["Next.js App: Dashboard, Server Actions, OAuth-Callbacks, Webhooks"]
  end

  subgraph SB["Supabase (Region Frankfurt)"]
    DB[("Postgres + RLS")]
    AUTH["Auth (inkl. MFA)"]
    STO["Storage (Medien, Videos)"]
    CRON["Cron (pg_cron)"]
    Q["Queues (pgmq)"]
    EF["Edge Functions (leichte Jobs)"]
    VAULT["Vault (Tokens & Secrets)"]
  end

  subgraph WORKER["Worker-Server (Docker)"]
    VID["Video-Pipeline: FFmpeg + Remotion + Transkription"]
    PUB["Publisher & Sync-Jobs"]
  end

  subgraph EXT["Externe Dienste"]
    SOC["Instagram, Facebook, TikTok, LinkedIn, YouTube"]
    ADS["Meta Ads, Google Ads, TikTok Ads"]
    FIN["Stripe, Lexware Office / sevDesk"]
    AI["Claude API, Whisper"]
  end

  T --> WEB
  K --> WEB
  WEB <--> DB
  WEB --> AUTH
  WEB --> STO
  CRON --> Q
  Q --> PUB
  Q --> VID
  VID <--> STO
  PUB --> SOC
  PUB --> ADS
  PUB --> FIN
  PUB --> DB
  VID --> DB
  WEB --> AI
  VID --> AI
  PUB --> VAULT
```

### Wer macht was

| Baustein | Aufgabe |
|---|---|
| **Next.js auf Vercel** | Oberfläche, Formulare, Kalender, Dashboards, OAuth-Verbindung der Social-Accounts, Webhooks (Stripe, Meta), kurze API-Aufrufe |
| **Supabase Postgres** | Alle Daten. Zugriffsrechte über Row Level Security (RLS) direkt in der Datenbank |
| **Supabase Auth** | Login für Team & Kunden, Magic Links, 2-Faktor |
| **Supabase Storage** | Bilder, Videos, Brand-Assets, Reports |
| **Supabase Cron + Queues** | Zeitsteuerung („welche Posts sind fällig?“) und zuverlässige Jobwarteschlange |
| **Worker-Server** | Alles, was lange dauert oder viel Rechenleistung braucht: Videos rendern, Posten mit Wiederholversuchen, Daten-Syncs |
| **Vault** | Verschlüsselte Ablage der Zugangstokens der Kunden-Accounts |

### Warum ein eigener Worker für Videos?
Vercel-Funktionen haben mit Fluid Compute standardmäßig **300 Sekunden** Laufzeit; im Pro-Plan sind bis **800 Sekunden** möglich, 30 Minuten nur in einer Beta ([Vercel Limits](https://vercel.com/docs/functions/limitations)). Videorendering mit FFmpeg/Remotion passt da nicht verlässlich hinein. Die Web-App legt deshalb nur einen Job in die Queue, der Worker rendert, und der Fortschritt kommt per Supabase Realtime live zurück in die Oberfläche.

### Architekturprinzipien
1. **Adapter-Schicht für jede Plattform.** Jede Plattform (Instagram, TikTok, …) bekommt ein Modul mit derselben Schnittstelle (`publish`, `getMetrics`, `refreshToken`). Ändert eine Plattform ihre API, wird nur ein Modul angepasst (Interface siehe Anhang).
2. **Statusmaschinen statt Bastellogik.** Posts, Videojobs und Deals haben klar definierte Status. Übergänge passieren nur über definierte Funktionen.
3. **Idempotenz.** Jeder Veröffentlichungsversuch hat einen eindeutigen Schlüssel. Ein Post wird niemals doppelt gepostet, auch wenn ein Job zweimal läuft.
4. **Alles hängt an `org_id`.** Mandantenfähig von Tag 1.
5. **Datenbank-Änderungen nur per Migration** über GitHub, nie per Klick im Supabase-Dashboard in Produktion.

---

## 4. Tech-Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Sprache | TypeScript überall | Ein Typensystem von DB bis UI |
| Web-App | Next.js (App Router) | Läuft nativ auf Vercel, Server Actions, gute Supabase-Integration |
| UI | Tailwind CSS + shadcn/ui | Schnell, sauber, voll anpassbar |
| Tabellen | TanStack Table | Filtern, Sortieren, große Listen |
| Formulare | React Hook Form + Zod | Validierung, dieselben Schemas im Backend |
| Kalender / Drag & Drop | FullCalendar oder eigene Ansicht mit dnd-kit | Redaktionskalender mit Verschieben per Maus |
| Charts | Recharts | Cockpit, Reports |
| Datenbank & Backend | Supabase (Postgres, Auth, Storage, Realtime, Cron, Queues, Edge Functions, Vault) | Alles aus einer Hand, bereits verbunden |
| Worker | Node.js im Docker-Container (Hetzner, Railway oder Fly.io) | Keine Laufzeitlimits, FFmpeg installierbar |
| Video | FFmpeg + Remotion (React-basierte Video-Templates) | Templates als Code, pro Kunde brandbar |
| Transkription | Whisper (per API oder selbst gehostet mit faster-whisper) | Wortgenaue Zeitstempel für Untertitel und Jump-Cuts |
| KI | Claude API (Anthropic) | Captions, Hooks, Clip-Auswahl, Report-Texte |
| E-Mail | Resend | Benachrichtigungen, Freigabe-Mails, Reports |
| Zahlungen | Stripe | Abos/Retainer, SEPA |
| Buchhaltung | Lexware Office oder sevDesk (API) | Rechnungen, E-Rechnung, Steuerberater-Export |
| Monorepo | Turborepo + pnpm | Web-App, Worker und Pakete in einem Repo |
| Qualität | ESLint, Prettier, Vitest, Playwright | Linting, Unit- und End-to-End-Tests |
| Monitoring | Sentry + Vercel Analytics + Supabase Logs | Fehler sehen, bevor Kunden sie sehen |

**Konvention:** Code, Datenbank und Commits auf Englisch, Oberfläche auf Deutsch.

---

## 5. Repo-Struktur & Git-Workflow

### Ein Repo für alles

```
agency-os/
├─ apps/
│  ├─ web/                         # Next.js: Dashboard, Kundenportal, API-Routen
│  │  └─ app/
│  │     ├─ (auth)/login
│  │     ├─ (app)/cockpit
│  │     ├─ (app)/kunden
│  │     ├─ (app)/sales
│  │     ├─ (app)/content          # Kalender, Post-Editor, Freigaben
│  │     ├─ (app)/video            # Video-Studio
│  │     ├─ (app)/ads
│  │     ├─ (app)/finanzen
│  │     ├─ (app)/reports
│  │     ├─ (app)/aufgaben
│  │     ├─ (app)/einstellungen    # Team, Integrationen, Pakete
│  │     ├─ freigabe/[token]       # Kundenfreigabe ohne Login
│  │     └─ api/
│  │        ├─ oauth/[platform]/callback
│  │        └─ webhooks/[provider]
│  └─ worker/                      # Node-Worker (Docker): Video, Publishing, Syncs
│     ├─ src/jobs/
│     └─ Dockerfile
├─ packages/
│  ├─ db/                          # generierte Supabase-Typen, Query-Helfer
│  ├─ integrations/                # Adapter: instagram, facebook, tiktok, linkedin,
│  │                               # youtube, meta-ads, google-ads, stripe, lexware
│  ├─ video/                       # Remotion-Kompositionen & Templates
│  ├─ ai/                          # Prompts & Claude-Client
│  ├─ ui/                          # shadcn/ui-Komponenten
│  └─ config/                      # eslint, tsconfig, tailwind
├─ supabase/
│  ├─ migrations/                  # alle DB-Änderungen als SQL
│  ├─ functions/                   # Edge Functions
│  ├─ seed.sql                     # Testdaten
│  └─ config.toml
├─ docs/
│  ├─ MASTERPLAN.md                # diese Datei
│  └─ adr/                         # kurze Notizen zu Architekturentscheidungen
├─ .github/workflows/
│  ├─ ci.yml                       # Lint, Typecheck, Tests
│  ├─ db-migrate.yml               # Migrationen nach Merge auf main
│  └─ worker-deploy.yml            # Docker-Image bauen & deployen
├─ CLAUDE.md                       # Regeln für die Zusammenarbeit mit Claude
├─ .env.example
├─ turbo.json
└─ pnpm-workspace.yaml
```

### Git-Workflow: nur `main`
- **`main` = Produktion.** Jeder Merge auf `main` deployt automatisch auf Vercel.
- **Kurze Feature-Branches + Pull Request** für jede Änderung (z. B. `feat/content-calendar`). Vorteil: Vercel baut für jeden PR eine eigene Vorschau-URL, du klickst es durch, bevor es live geht. Danach wird der Branch gelöscht, es bleibt immer nur `main`.
- Wenn du allein arbeitest, kannst du auch direkt auf `main` pushen. Ich empfehle trotzdem PRs, wegen der Vorschau und weil die CI vorher prüft.
- **Branch Protection auf `main`:** Merge nur, wenn CI grün ist.
- **Commit-Format:** `feat: …`, `fix: …`, `chore: …`, `db: …` (Conventional Commits).

---

## 6. Module im Detail

Jedes Modul ist so beschrieben: **Zweck → MVP (Version 1) → Später → Daten & Integrationen.**

### 6.1 Cockpit (Startseite)

**Zweck:** In 10 Sekunden wissen, wie die Agentur steht.

**MVP-Kacheln:**
- **Umsatz:** MRR, Umsatz aktueller Monat vs. Vormonat, Prognose
- **Offene Posten:** offene und überfällige Rechnungen (Summe + Anzahl)
- **Sales:** Pipeline-Wert (gewichtet nach Wahrscheinlichkeit), neue Leads diese Woche, Abschlussquote
- **Content:** Posts diese Woche geplant / veröffentlicht / fehlgeschlagen, ausstehende Kundenfreigaben
- **Ads:** Ad-Spend Monat bis heute, ROAS je Kunde, Budget-Warnungen
- **Kunden-Gesundheit:** Ampel pro Kunde (Freigaben überfällig, Leistung unter Vertrag, Rechnung überfällig, Vertrag läuft aus)
- **Warnungen:** abgelaufene Social-Tokens, fehlgeschlagene Jobs

**Später:** Team-Auslastung, Rentabilität pro Kunde, Ziele vs. Ist.

### 6.2 Kunden (CRM)

**Zweck:** Die komplette Kundenakte an einem Ort.

**MVP:**
- Stammdaten, Ansprechpartner, Status (Onboarding · Aktiv · Pausiert · Gekündigt)
- **Vertrag:** Paket, Retainer in €, Laufzeit, Kündigungsfrist, Leistungsumfang (z. B. „12 Posts + 4 Reels + 1 Report pro Monat“)
- **Leistungs-Tracker:** vereinbart vs. geliefert in diesem Monat
- **Brand Kit:** Logo, Farben, Schriften, Tonalität, Do's & Don'ts, Hashtag-Sets, Beispiel-Captions. Die KI und die Video-Templates nutzen das automatisch.
- **Verbundene Social-Accounts** mit Status (verbunden / läuft ab / getrennt)
- Dateien, Notizen, Aktivitäts-Timeline (alles, was mit dem Kunden passiert ist)
- **Onboarding-Checkliste**, die beim Gewinnen eines Deals automatisch angelegt wird

**Wichtig:** Keine Kunden-Passwörter im System. Accounts werden ausschließlich per OAuth („Mit Instagram verbinden“) angebunden. Passwörter gehören in einen Passwortmanager.

**Später:** Kundenzufriedenheit (NPS), Vertragsverlängerungs-Erinnerungen, Upsell-Hinweise.

### 6.3 Sales-Pipeline

**Zweck:** Kein Lead geht verloren, und du siehst, was im Monat reinkommen kann.

**MVP:**
- **Leads** mit Quelle (Website-Formular, Instagram-DM, Empfehlung, Kaltakquise, Ads)
- **Kanban-Pipeline:** Neu → Kontaktiert → Erstgespräch → Angebot gesendet → Verhandlung → Gewonnen / Verloren (mit Grund)
- Deal-Wert, Wahrscheinlichkeit, erwartetes Abschlussdatum
- **Follow-up-Pflicht:** Jeder offene Deal hat ein „nächster Schritt am …“, tägliche Erinnerung
- **Angebotsgenerator:** Angebot als PDF/Link aus Paketvorlagen (Pakete zentral in den Einstellungen gepflegt)
- **Gewonnen** → Kunde, Vertrag und Onboarding-Checkliste werden automatisch angelegt
- Website-Formular-Endpunkt (Webhook) → Lead landet direkt in der Pipeline

**Später:** Meta Lead Ads automatisch importieren, Cal.com/Calendly-Webhook für gebuchte Termine, E-Mail-Sequenzen, Angebot digital annehmen.

### 6.4 Content-Planung & Auto-Publishing

**Zweck:** Planen, freigeben lassen, automatisch veröffentlichen.

**MVP:**
- **Redaktionskalender:** Monat / Woche / Liste, Filter nach Kunde, Plattform, Status; Posts per Drag & Drop verschieben
- **Post-Editor:**
  - eine Basis-Caption + optionale Abweichung pro Plattform
  - Medien (Bild, Karussell, Video/Reel, Story)
  - Hashtags, Erstkommentar, Ort, Erwähnungen
  - Live-Prüfung gegen Plattformregeln (Zeichenlimit, Seitenverhältnis, Videolänge)
- **Status-Workflow:**
  `Idee → In Arbeit → Interne Prüfung → Kundenfreigabe → Freigegeben → Eingeplant → Wird veröffentlicht → Veröffentlicht / Fehlgeschlagen`
- **Kundenfreigabe per Link** (ohne Login, signierter Token, ablaufend): Kunde sieht Vorschau, klickt „Freigeben“ oder schreibt Änderungswunsch
- **Scheduler:** Jede Minute werden fällige Posts in die Queue gelegt, der Worker veröffentlicht, speichert Link und Post-ID, setzt den Status
- **Fehlerbehandlung:** automatische Wiederholversuche mit Pause, danach Status „Fehlgeschlagen“ + Benachrichtigung mit Klartext-Fehler
- **Limit-Wächter:** zählt Posts pro Account und Plattform, warnt vor dem Tageslimit

**Später:** Content-Säulen & Serien, Vorlagen, beste Postingzeit aus eigenen Daten, Story-Planung, Kommentar-Inbox, Recycling von Top-Posts.

Details zu Plattformen und Limits: [Kapitel 8](#8-plattform-integrationen-was-die-apis-wirklich-erlauben).

### 6.5 Video-Studio (automatischer Schnitt)

**Zweck:** Der wiederholbare Teil des Videoschnitts läuft automatisch.

**MVP-Pipeline:**

```
1. Upload (große Dateien, fortsetzbar)
2. Normalisieren (FFmpeg): Format, Framerate, Lautstärke angleichen, Vorschau-Datei erzeugen
3. Transkription (Whisper) mit wortgenauen Zeitstempeln
4. Pausen & Versprecher raus (Stille-Erkennung + Transkript → Jump-Cuts)
5. Untertitel: animiert Wort für Wort, im Branding des Kunden (Schrift, Farben, Position)
6. Template drüber (Remotion): Logo, Intro/Outro, Bauchbinden, Fortschrittsbalken, Call-to-Action
7. Export: 9:16, 1:1, 4:5, 16:9
8. Vorschau & Freigabe → mit einem Klick als Post-Entwurf in den Kalender
```

- Fortschritt live in der Oberfläche (z. B. „Transkription 60 %“)
- Untertitel vor dem Rendern im Browser korrigierbar
- Pro Kunde gespeicherte Video-Templates

**Später:**
- **KI-Clip-Finder:** Aus einem langen Video (Podcast, Interview) schlägt Claude anhand des Transkripts die besten 30–60-Sekunden-Clips mit Hook vor
- Auto-Reframe (Gesicht bleibt im 9:16-Ausschnitt mittig)
- Musik / B-Roll aus eurer Bibliothek, Hook-Varianten zum A/B-Testen

**Technik-Optionen:**

| Option | Vorteile | Nachteile |
|---|---|---|
| **A) Eigener Worker** (Docker mit FFmpeg + Remotion) — *Empfehlung für v1* | Günstig, volle Kontrolle, keine Laufzeitlimits | Server selbst betreiben, Rendern nacheinander statt parallel |
| B) Remotion Lambda (AWS) | Schnellste Variante, rendert verteilt über viele Lambda-Funktionen | AWS-Konto nötig, Rechenzeit teurer als andere Optionen ([Remotion-Vergleich](https://www.remotion.dev/docs/compare-ssr)) |
| C) Externe Render-API (z. B. Shotstack, Creatomate) | Schnellster Start | Laufende Kosten pro Renderminute, weniger Kontrolle |

**Lizenzhinweis:** Remotion ist für Unternehmen lizenzpflichtig; wer in der Cloud rendert, braucht eine kostenpflichtige Firmenlizenz ([Remotion Lambda Doku](https://remotion.dev/docs/lambda)). Vor dem Start die aktuellen Lizenzbedingungen prüfen.

**Speicher:** Videos sind groß. Rohdateien nach z. B. 60 Tagen automatisch archivieren/löschen, nur finale Exporte behalten. Bei sehr viel Volumen Cloudflare R2 als Video-Speicher prüfen (keine Download-Gebühren). Dateigrößenlimit des Supabase-Plans vorher prüfen.

### 6.6 Ads-Übersicht

**Zweck:** Alle Werbekonten aller Kunden in einer Ansicht.

**MVP (nur lesen):**
- Anbindung: **Meta Marketing API**, **Google Ads API**, **TikTok Business API**, später LinkedIn Advertising API
- Kennzahlen pro Kunde / Kampagne / Tag: Spend, Impressionen, Klicks, CTR, CPC, CPM, Conversions, CPA, ROAS
- **Budget-Pacing:** Ausgaben bisher vs. Monatsbudget, Hochrechnung auf Monatsende
- **Alarme:** CPA über Ziel, Budget zu 90 % verbraucht, Kampagne ohne Auslieferung
- Täglicher Sync nachts + „Jetzt aktualisieren“-Knopf

**Später:** Kampagnen und Creatives direkt anlegen, Creatives aus dem Video-Studio hochladen, automatische Regeln.

**Hinweis:** Die Google Ads API braucht einen eigenen Developer Token, der beantragt werden muss → in die Startcheckliste.

### 6.7 Finanzen & Umsatz

**Zweck:** Wissen, was reinkommt, was offen ist und welcher Kunde sich lohnt.

**MVP:**
- **MRR / ARR** aus den Verträgen, Entwicklung über die Monate (monatlicher Snapshot)
- Umsatz pro Kunde, pro Paket, pro Monat
- **Rechnungen:** werden im Buchhaltungstool erstellt und hier gespiegelt (Status: offen / bezahlt / überfällig, Mahnstufe)
- **Kosten pro Kunde:** Tools, Freelancer, Werbebudget-Management → Deckungsbeitrag pro Kunde
- Stripe-Webhooks für Zahlungseingänge

**E-Rechnung:** In Deutschland müssen Unternehmen seit 2025 E-Rechnungen empfangen können. Die Pflicht zum Ausstellen kommt ab 01.01.2027 für Unternehmen mit mehr als 800.000 € Vorjahresumsatz und ab 2028 für alle. Deshalb erstellen wir Rechnungen **nicht selbst**, sondern über Lexware Office / sevDesk, die XRechnung/ZUGFeRD beherrschen. Details mit dem Steuerberater abstimmen.

**Später:** Liquiditätsvorschau, Zeiterfassung → echte Stundensätze pro Kunde, automatische Rechnungsläufe aus Verträgen.

### 6.8 Analytics & Kundenreports

**MVP:**
- Kennzahlen pro Post (Reichweite, Impressionen, Likes, Kommentare, Shares, Saves, Views, Watchtime) und pro Account (Follower-Wachstum, Reichweite, Engagement-Rate)
- **Monatsreport pro Kunde** automatisch am 1. des Monats: Top-Posts, Wachstum, Ads-Zahlen, Ausblick
- KI-Zusammenfassung („Was lief gut, was nicht, was empfehlen wir“) als Entwurf, ihr prüft vor dem Versand
- Ausgabe als Web-Link für den Kunden + PDF

**Später:** Benchmarks zwischen Kunden (anonym), Vergleich mit Zielen aus dem Vertrag.

### 6.9 Team & Aufgaben

**MVP:**
- Aufgaben pro Kunde oder Post, Zuständigkeit, Fälligkeit, Kommentare, @Erwähnungen
- „Meine Aufgaben heute“
- Benachrichtigungen (in der App + E-Mail)
- Rollen: Owner, Admin, Teammitglied, Freelancer (sieht nur zugewiesene Kunden)

**Später:** Zeiterfassung, Auslastungsplanung, wiederkehrende Aufgaben (z. B. „Monatsreport prüfen“).

### 6.10 Kundenportal

- **v1:** Freigabe-Links (siehe 6.4) und Report-Links
- **v2:** Login per Magic Link. Kunde sieht seinen Kalender, offene Freigaben, Reports, Rechnungen und kann Material hochladen (Fotos, Videos, Infos)

### 6.11 KI-Assistent (zieht sich durch alle Module)

| Einsatz | Wo |
|---|---|
| Caption-Varianten im Ton des Kunden | Post-Editor |
| Hooks & Hashtag-Vorschläge | Post-Editor, Video-Studio |
| Content-Ideen aus Kundenbriefing & vergangenen Top-Posts | Kalender |
| Beste Clips aus langen Videos finden | Video-Studio |
| Report-Zusammenfassung | Reports |
| Antwortentwürfe auf Leads | Sales |

- Das **Brand Kit** des Kunden wird automatisch als Kontext mitgegeben
- KI schlägt vor, ein Mensch entscheidet. Nichts geht ungeprüft raus
- Verbrauch pro Kunde wird geloggt (`ai_usage`), damit die Kosten sichtbar sind

---

## 7. Datenmodell & Rechte

### Tabellen (gruppiert)

| Bereich | Tabellen |
|---|---|
| **Kern** | `organizations`, `memberships` (Nutzer ↔ Organisation + Rolle), `profiles` |
| **Kunden** | `clients`, `client_contacts`, `contracts`, `packages`, `brand_kits`, `client_files`, `notes`, `activities`, `onboarding_tasks` |
| **Social** | `social_accounts` (Plattform, externe ID, Token-Referenz im Vault, Scopes, Ablaufdatum, Status) |
| **Content** | `posts`, `post_targets` (ein Post → mehrere Plattformen), `media_assets`, `approvals`, `comments`, `content_pillars` |
| **Video** | `video_projects`, `video_jobs` (Typ, Status, Fortschritt, Logs), `video_templates`, `transcripts` |
| **Sales** | `leads`, `deals`, `deal_stages`, `offers`, `offer_items` |
| **Finanzen** | `invoices` (Spiegel aus Buchhaltung), `payments`, `expenses`, `mrr_snapshots` |
| **Ads** | `ad_accounts`, `ad_campaigns`, `ad_metrics_daily` |
| **Analytics** | `post_metrics_daily`, `account_metrics_daily`, `reports` |
| **Team** | `tasks`, `time_entries`, `notifications` |
| **System** | `integrations`, `webhook_events`, `job_runs`, `dead_letter_jobs`, `audit_log`, `ai_usage` |

### Grundregeln
- Jede Tabelle hat `id uuid`, `org_id`, `created_at`, `updated_at`
- **Geldbeträge als Integer in Cent** (keine Rundungsfehler)
- **Zeiten als `timestamptz` in UTC**, Anzeige in Europe/Berlin
- Status als Postgres-Enums
- Kennzahlen täglich als eigene Zeilen (`*_metrics_daily`) → einfache Zeitreihen und Charts

### Rollen & Rechte (über RLS in der Datenbank)

| Rolle | Darf |
|---|---|
| **Owner** | Alles, inkl. Finanzen, Team, Integrationen |
| **Admin** | Alles außer Organisation löschen / Abrechnung |
| **Teammitglied** | Kunden, Content, Video, Sales, Aufgaben; Finanzen nur lesen (einstellbar) |
| **Freelancer** | Nur zugewiesene Kunden, keine Finanzen, kein Sales |
| **Kunde** | Nur eigene Posts, Freigaben, Reports, Rechnungen; nur lesen + freigeben |

Ein SQL-Grundgerüst für den Start steht im [Anhang](#d-sql-grundgerüst-start-migration).

---

## 8. Plattform-Integrationen: was die APIs wirklich erlauben

> Die Plattformen ändern ihre Regeln regelmäßig. Diese Übersicht ist Stand November 2026. Vor jeder Integration die verlinkte offizielle Doku prüfen.

| Plattform | Schnittstelle | Freigabe nötig | Wichtige Limits & Regeln |
|---|---|---|---|
| **Instagram** | Instagram Platform, Content Publishing ([Doku](https://developers.facebook.com/docs/instagram-platform/content-publishing/)) | Meta App Review + Business-Verifizierung | Nur Business-/Creator-Accounts. 50 API-Posts pro 24 h und Account (Karussell zählt als 1); eine neuere Doku-Fassung nennt 100, deshalb das aktuelle Limit pro Account über `content_publishing_limit` abfragen. Container verfallen nach 24 h, max. 400 Container pro 24 h |
| **Facebook-Seiten** | Graph API / Reels Publishing API ([Doku](https://developers.facebook.com/docs/video-api/guides/reels-publishing)) | Dieselbe Meta-App | Reels: 30 API-Posts pro 24 h pro Seite |
| **TikTok** | Content Posting API: Direct Post ([Doku](https://developers.tiktok.com/doc/content-sharing-guidelines)) | **Audit durch TikTok** | Ohne Audit sind alle Posts **privat**, und nur 5 Nutzer dürfen pro 24 h posten. Tageslimit pro Creator-Account (typisch ca. 15 Posts), geteilt mit allen anderen Apps. Strenge Vorgaben für die Posting-Oberfläche (Datenschutzauswahl, Kommentar/Duett/Stitch-Schalter, Kennzeichnung kommerzieller Inhalte) |
| **LinkedIn** | Community Management API ([Doku](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)) | **Geprüfter Zugang**: erst Development Tier, dann Standard Tier | Antrag braucht verifizierte Geschäfts-E-Mail, Firmenname, Adresse, Website, Datenschutzerklärung. Im Antrag muss der OAuth-Flow und das Posten auf eine Unternehmensseite vorgeführt werden |
| **YouTube** | YouTube Data API ([Doku](https://developers.google.com/youtube/v3/determine_quota_cost)) | OAuth-Verifizierung; mehr Kontingent nur nach Audit | Standard: 10.000 Einheiten/Tag. Uploads (`videos.insert`) laufen laut neuerer Doku über ein eigenes Kontingent von 100 pro Tag. Uploads aus nicht verifizierten API-Projekten wurden bisher auf „privat“ gesetzt → Verifizierung früh einplanen |
| **Threads, Pinterest, X** | jeweils eigene APIs | unterschiedlich | Später. X-API ist kostenpflichtig, Preise vor Integration prüfen |

### Abkürzung: fertige Posting-APIs
Es gibt Dienste, die viele Plattformen hinter einer API bündeln (z. B. Ayrshare, oder das Open-Source-Tool Postiz zum Selbsthosten). Sie helfen beim Start, unterliegen aber **denselben Plattformlimits** und kosten monatlich. Postiz weist z. B. selbst darauf hin, dass TikTok-Posts bis zum Audit privat bleiben ([Postiz-Doku](https://docs.postiz.com/providers/tiktok)).

**Empfehlung:**
1. **Meta (Instagram + Facebook) direkt nativ** anbinden, das ist der Großteil eurer Posts.
2. **TikTok, LinkedIn, YouTube** als Adapter vorbereiten. Bis die eigenen Audits durch sind, optional über eine fertige Posting-API laufen lassen, dann auf nativ umschalten. Dank Adapter-Schicht ändert sich für die App nichts.

### Was alle App-Reviews verlangen (sofort vorbereiten)
- Öffentliche **Datenschutzerklärung**, **Impressum**, **Nutzungsbedingungen** unter eurer Domain
- **Data-Deletion-Callback** bzw. Seite mit Anleitung zur Datenlöschung (Meta)
- **Screencast**, der zeigt, wie ein Nutzer seinen Account verbindet und einen Post erstellt
- **Business-Verifizierung** (Meta Business Manager)
- Eine funktionierende Test-Version der App (deshalb Content-Modul früh bauen)

---

## 9. Automatisierung & Hintergrundjobs

### Wie Jobs laufen
1. **Supabase Cron** startet zeitgesteuert. Es kann Datenbankfunktionen, Edge Functions oder Webhooks aufrufen ([Supabase Cron](https://supabase.com/docs/guides/cron)).
2. Fällige Arbeit wird in eine **Supabase Queue** (pgmq) gelegt, eine Postgres-native Warteschlange mit garantierter Zustellung ([Supabase Queues](https://supabase.com/docs/guides/queues)).
3. Der **Worker** holt Jobs aus der Queue, arbeitet sie ab und schreibt Ergebnis + Status zurück.

**Wichtig:** pgmq hat **keine eingebaute Dead-Letter-Queue und kein Wiederholungslimit** ([Praxisbericht](https://dev.to/mwiginton/supabase-queues-in-production-dead-letter-queues-retries-and-poison-messages-with-pgmq-28dp)). Das bauen wir selbst: nach z. B. 5 Versuchen (`read_ct`) kommt der Job in `dead_letter_jobs` und löst eine Benachrichtigung aus. Supabase empfiehlt außerdem höchstens 8 gleichzeitige Cron-Jobs mit je maximal 10 Minuten Laufzeit. Deshalb macht Cron nur das Einreihen, die schwere Arbeit macht der Worker.

### Job-Übersicht

| Job | Rhythmus | Läuft in |
|---|---|---|
| `enqueue-due-posts` – fällige Posts einreihen | jede Minute | Cron → Queue |
| `publish-post` – veröffentlichen, Status/Link speichern | sofort aus Queue | Worker |
| `render-video` – Videopipeline | sofort aus Queue | Worker |
| `refresh-social-tokens` – Tokens erneuern, Ablauf melden | täglich 03:00 | Worker |
| `sync-post-insights` – Post-Kennzahlen | alle 6 h für Posts < 7 Tage, danach täglich | Worker |
| `sync-account-insights` – Follower & Reichweite | täglich 04:00 | Worker |
| `sync-ads-metrics` – Ads aller Konten | täglich 05:00 + manuell | Worker |
| `sync-invoices` – Rechnungsstatus aus Buchhaltung | stündlich + Webhooks | Edge Function |
| `mrr-snapshot` – MRR festhalten | 1. des Monats 00:05 | Datenbankfunktion |
| `generate-monthly-reports` – Reports als Entwurf | 1. des Monats 07:00 | Worker |
| `sales-follow-up-reminders` | täglich 08:00 | Edge Function |
| `approval-reminders` – Kunde hat nicht freigegeben | täglich 09:00 | Edge Function |
| `storage-cleanup` – alte Rohvideos | wöchentlich | Worker |

### Regeln gegen Doppel-Posts
- Vor jedem Versuch prüfen: Hat `post_targets.external_id` schon einen Wert? → dann nicht nochmal posten
- Status `publishing` als Sperre setzen, bevor die Plattform aufgerufen wird
- Fehlgeschlagene Versuche können je nach Plattform trotzdem auf das Tageslimit zählen → Wiederholungen mit wachsender Pause, nicht in Schleife

---

## 10. Sicherheit & DSGVO

> Kein Rechtsrat. Datenschutz-Dokumente und AV-Verträge mit Datenschutzbeauftragtem oder Anwalt abstimmen.

**Hosting & Verträge**
- Supabase-Projekt in **Frankfurt (eu-central-1)**, Vercel-Funktionen in **Frankfurt (fra1)**, Worker-Server in der EU
- **Auftragsverarbeitungsverträge (AVV/DPA)** mit allen Diensten: Supabase, Vercel, Worker-Hoster, Anthropic, Stripe, Resend, Sentry, Transkriptionsdienst
- Verzeichnis der Verarbeitungstätigkeiten um das neue System ergänzen

**Technische Sicherheit**
- **RLS auf jeder Tabelle**, ohne Ausnahme. Neue Tabelle = neue Policy in derselben Migration
- Der Supabase-Secret-Key (Service-Rolle) nur auf dem Server und im Worker, **nie im Browser**
- **Social-Tokens verschlüsselt** im Supabase Vault, nie im Klartext in normalen Tabellen
- **2-Faktor-Login** für alle Teammitglieder Pflicht
- **Webhooks prüfen** (Signatur von Stripe, Meta etc.), sonst ignorieren
- **Audit-Log:** wer hat wann was geändert / veröffentlicht / gelöscht
- **Freigabe-Links:** zufällige, lange Tokens mit Ablaufdatum, jederzeit widerrufbar
- Secrets nur in Vercel- / Supabase- / Worker-Umgebungsvariablen, nie im Repo. `.env.example` ohne Werte

**Daten & Löschung**
- Tägliche Backups (im Supabase Pro-Plan enthalten, 7 Tage Aufbewahrung), Point-in-Time-Recovery optional dazubuchen
- **Löschkonzept:** Kunde kündigt → Tokens sofort widerrufen, Daten nach definierter Frist (z. B. 6 Monate) löschen, Rechnungsdaten nach gesetzlicher Aufbewahrungsfrist
- Kunden-Medien nur so lange wie nötig speichern

---

## 11. Umgebungen, CI/CD & Deployment

| Umgebung | Web-App | Datenbank | Zweck |
|---|---|---|---|
| **Lokal** | `pnpm dev` | `supabase start` (lokal in Docker) | Entwickeln |
| **Preview** | Vercel-Preview pro Pull Request | Supabase-Projekt „staging“ | Durchklicken vor dem Livegang |
| **Produktion** | Vercel, automatisch aus `main` | Supabase-Projekt „prod“ (Frankfurt) | Echtbetrieb |

**GitHub Actions**
- `ci.yml` (bei jedem PR): Lint → Typecheck → Tests → Build
- `db-migrate.yml` (bei Merge auf `main`): `supabase db push` gegen Produktion
- `worker-deploy.yml` (bei Änderungen in `apps/worker`): Docker-Image bauen und auf dem Worker-Server ausrollen

**Regeln**
- Migrationen werden lokal erzeugt, im PR geprüft, erst nach Merge auf Produktion angewendet
- Nach jeder Migration: `supabase gen types` → Typen in `packages/db` aktualisieren
- Nie im Supabase-Dashboard in Produktion das Schema ändern

---

## 12. Roadmap in Phasen

> Schätzung bei etwa 20–30 Stunden Entwicklungszeit pro Woche zusammen mit Claude. Jede Phase endet mit etwas, das ihr im Alltag sofort nutzen könnt.

### Phase 0 – Fundament (Woche 1)
- Monorepo aufsetzen (Turborepo, Next.js, Tailwind, shadcn/ui), Vercel + Supabase verbinden
- Login (E-Mail + Magic Link + 2FA), Organisation, Rollen, RLS-Grundgerüst
- App-Layout mit Navigation aller Module (leere Seiten)
- CI/CD, Sentry, `.env.example`, `CLAUDE.md`
- Datenschutzerklärung, Impressum, Nutzungsbedingungen online
- **Parallel:** Meta-App + Business-Verifizierung, TikTok-, LinkedIn-, Google-Developer-Apps anlegen, Google-Ads-Developer-Token beantragen

**Fertig, wenn:** Du dich einloggen kannst, Teammitglieder einladen kannst und jede Änderung auf `main` automatisch live geht.

### Phase 1 – Kunden & Sales (Woche 2–3)
- Kundenakte inkl. Vertrag, Brand Kit, Ansprechpartner, Dateien, Notizen, Timeline
- Pakete in den Einstellungen
- Leads + Kanban-Pipeline + Follow-up-Erinnerungen
- „Gewonnen“ → Kunde + Onboarding-Checkliste automatisch
- Import eurer bestehenden Kunden (CSV)

**Fertig, wenn:** Alle aktuellen Kunden und offenen Deals im System sind und ihr eure bisherige Kundenliste nicht mehr braucht.

### Phase 2 – Content & Auto-Publishing (Woche 4–6)
- Medien-Upload, Post-Editor, Redaktionskalender mit Drag & Drop
- Status-Workflow + Kundenfreigabe per Link
- Instagram + Facebook verbinden (OAuth) und automatisch veröffentlichen
- Cron + Queue + Worker (erste Version), Wiederholungslogik, Benachrichtigungen
- Damit: Screencast für das Meta App Review aufnehmen und einreichen (falls noch nicht geschehen)

**Fertig, wenn:** Ein Post für einen echten Kunden ohne manuelles Eingreifen pünktlich auf Instagram und Facebook erscheint.

### Phase 3 – Finanzen & Cockpit (Woche 7–8)
- Anbindung Buchhaltungstool + Stripe, Rechnungen spiegeln
- MRR, Umsatz pro Kunde, offene Posten, Mahnstufen
- Cockpit mit allen MVP-Kacheln

**Fertig, wenn:** Du montags morgens nur noch das Cockpit öffnest, um zu wissen, wie die Agentur steht.

### Phase 4 – Video-Studio v1 (Woche 9–11)
- Worker mit FFmpeg + Remotion + Transkription
- Pipeline: Upload → Transkript → Pausen raus → Untertitel → Template → Export in allen Formaten
- Untertitel-Korrektur im Browser, Templates pro Kunde
- Export direkt als Post-Entwurf

**Fertig, wenn:** Ein Rohvideo ohne manuellen Schnitt als fertiges, gebrandetes Reel im Kalender landet.

### Phase 5 – Analytics, Reports & Ads (Woche 12–13)
- Insights-Sync für Posts und Accounts
- Ads-Sync Meta + Google (+ TikTok Ads), Budget-Pacing, Alarme
- Automatischer Monatsreport mit KI-Zusammenfassung

**Fertig, wenn:** Der Monatsreport für jeden Kunden am 1. als Entwurf bereitliegt.

### Phase 6 – Ausbau (ab Woche 14, laufend)
- TikTok, LinkedIn, YouTube nativ (sobald Audits durch sind)
- KI-Assistent überall (Captions, Hooks, Ideen, Clip-Finder)
- Kundenportal mit Login
- Aufgaben, Zeiterfassung, Rentabilität pro Kunde
- Meta Lead Ads → Sales-Pipeline, Kommentar-Inbox

---

## 13. Laufende Kosten (grob)

> Richtwerte, Stand November 2026. Vor dem Start die aktuellen Preisseiten prüfen.

| Posten | Kosten pro Monat | Hinweis |
|---|---|---|
| Vercel Pro | 20 $ pro Entwickler-Platz | Viewer-Plätze sind kostenlos ([Vercel Preise](https://vercel.com/pricing)) |
| Supabase Pro | ab 25 $ | Enthält 10 $ Compute-Guthaben für ein Micro-Projekt; jedes weitere Projekt (z. B. Staging) ca. +10 $ ([Supabase Preise](https://supabase.com/pricing)) |
| Worker-Server | ca. 10–40 € | z. B. Hetzner-VPS mit 4–8 vCPU, je nach Videovolumen |
| Transkription | nutzungsabhängig | Selbst gehostet auf dem Worker = nur Serverkosten |
| Claude API | nutzungsabhängig | Captions & Reports sind günstig, lange Transkripte kosten mehr |
| Resend, Sentry | 0 € zum Start | Kostenlose Kontingente reichen anfangs |
| Remotion-Firmenlizenz | lizenzabhängig | Siehe 6.5 |
| Fertige Posting-API (optional) | ab ca. 30–150 € | Nur falls als Übergang genutzt |
| **Start realistisch** | **ca. 80–150 € / Monat** | Plus nutzungsabhängige KI- und Speicherkosten |

---

## 14. Risiken & Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
|---|---|
| App-Reviews dauern lange oder werden abgelehnt | In Woche 1 beantragen, Doku-Vorgaben exakt umsetzen, fertige Posting-API als Übergang |
| Plattform ändert API | Adapter-Schicht, Fehler-Monitoring, Entwickler-Newsletter der Plattformen abonnieren |
| Doppelte oder verpasste Posts | Idempotenz, Statussperre, Dead-Letter-Queue, Alarm bei Fehlschlag |
| Social-Tokens laufen ab | Täglicher Refresh-Job, Warnung im Cockpit 7 Tage vorher, Kunde bekommt Link zum Neu-Verbinden |
| Projekt wird zu groß | Pro Modul strikt MVP, alles andere in „Später“; jede Phase muss im Alltag nutzbar sein |
| Video-Kosten & Speicher explodieren | Vorschau-Dateien, automatische Löschregeln, Rendern nur nach Freigabe in voller Qualität |
| Datenverlust | Backups, Migrationen nur über CI, kein manuelles Schema-Ändern in Produktion |
| Abhängigkeit von einer Person | Diese Datei + `CLAUDE.md` + ADRs aktuell halten |

---

## 15. Startcheckliste

**Infrastruktur**
- [ ] GitHub-Repo `agency-os` anlegen (privat), Branch Protection auf `main`
- [ ] Vercel-Projekt mit Repo verbinden, Funktionsregion Frankfurt (`fra1`)
- [ ] Supabase: Projekt **prod** (Frankfurt) + Projekt **staging** anlegen
- [ ] Domain festlegen, z. B. `app.deine-agentur.de`
- [ ] Worker-Server wählen (Hetzner / Railway / Fly.io)

**Rechtliches (Voraussetzung für App-Reviews)**
- [ ] Datenschutzerklärung, Impressum, Nutzungsbedingungen unter eurer Domain
- [ ] Seite / Callback zur Datenlöschung
- [ ] AV-Verträge mit allen Diensten abschließen

**Plattform-Zugänge beantragen**
- [ ] Meta: Business-Verifizierung, Developer-App, Berechtigungen für Instagram-Publishing, Seitenverwaltung, Insights, Ads lesen
- [ ] TikTok: Developer-App, Content Posting API + Direct Post aktivieren, Audit einreichen, sobald die Posting-Oberfläche steht
- [ ] LinkedIn: neue Developer-App, Community Management API (Development Tier) beantragen
- [ ] Google Cloud: Projekt, YouTube Data API, OAuth-Zustimmungsbildschirm verifizieren lassen
- [ ] Google Ads: Developer Token beantragen
- [ ] TikTok for Business: Marketing-API-Zugang für Ads-Daten

**Schlüssel besorgen**
- [ ] Stripe (Test + Live), Buchhaltungstool-API-Key
- [ ] Anthropic API-Key
- [ ] Resend, Sentry

**Entscheidungen**
- [ ] Offene Fragen aus [Kapitel 2](#2-annahmen--offene-entscheidungen) beantworten

---

## 16. So bauen wir es zusammen

1. Diese Datei als `docs/MASTERPLAN.md` ins Repo legen, dazu die `CLAUDE.md` aus dem Anhang ins Hauptverzeichnis.
2. Wir arbeiten **Phase für Phase**, jede Phase in kleinen Schritten (ein Schritt = ein PR = eine Vorschau-URL).
3. Nach jedem Schritt: durchklicken, Feedback, mergen. Erst dann der nächste.
4. Größere Entscheidungen halten wir als kurze Notiz in `docs/adr/` fest (z. B. „Warum eigener Worker statt Remotion Lambda“).
5. Diese Datei wird gepflegt: Was fertig ist, wird abgehakt; was sich ändert, wird angepasst.

**Erster Auftrag zum Start:**
> „Setze Phase 0 aus `docs/MASTERPLAN.md` um: Monorepo mit Turborepo und pnpm, Next.js-App in `apps/web`, Supabase-Anbindung, Login mit Magic Link, Tabellen `organizations` und `memberships` mit RLS, App-Layout mit allen Modulen in der Navigation, CI-Workflow. Arbeite in kleinen Commits.“

---

## 17. Anhang

Die Vorlagen aus dem Anhang liegen inzwischen als echte Dateien im Repo:

| Vorlage | Datei |
|---|---|
| A) `CLAUDE.md` | [`/CLAUDE.md`](../CLAUDE.md) |
| B) `.env.example` | [`/.env.example`](../.env.example) |
| C) Adapter-Interface | [`packages/integrations/src/types.ts`](../packages/integrations/src/types.ts) |
| D) SQL-Grundgerüst (Start-Migration) | [`supabase/migrations/20261128000000_init.sql`](../supabase/migrations/20261128000000_init.sql) |

Änderungen an diesen Dateien bitte direkt dort vornehmen, nicht hier.

---

*Ende des Masterplans. Nächster Schritt: Startcheckliste abarbeiten und Phase 0 beginnen.*
