# 0001. Stack: Next.js, Supabase, Netlify

- **Stato**: accettata
- **Data**: 2026-12-18

## Contesto

Coachframe è una web app in italiano, usata soprattutto da desktop, per seguire online i clienti
di un percorso di coaching. All'inizio la usano due coach con i loro clienti. Lo stack deve
permettere di consegnare in fretta senza gestire server, e restare economico con pochi utenti.

Servono: autenticazione con inviti, dati relazionali (clienti, moduli, fasi), permessi diversi
per ruolo, caricamento di file, chat in tempo reale e notifiche.

## Decisione

- **Next.js (App Router) con TypeScript strict.** Server Component per leggere i dati, Server
  Action per modificarli. Un solo progetto per interfaccia e backend.
- **Supabase**: Postgres, Auth, Storage e Realtime in un solo servizio, region Francoforte
  (eu-central-1) per tenere i dati nell'UE. I permessi stanno nel database, con la Row Level
  Security su ogni tabella.
- **Netlify** per il deploy, con il runtime Next.js ufficiale e un'anteprima per ogni PR.
- **Tailwind e shadcn/ui** per l'interfaccia: i componenti stanno nel repo e si adattano al
  design system Feed.
- **Architettura a livelli**: action → service → repository. Solo i repository parlano con
  Supabase, e una regola ESLint lo impone.

## Conseguenze

- La sicurezza dipende dalle policy RLS: ogni migrazione deve averle e passare il Security
  Advisor (`npm run db:advisors`).
- Il livello gratuito o base di Supabase e Netlify basta per l'avvio. Sopra certi volumi i costi
  crescono con l'uso.
- Siamo legati a Supabase per Auth e Realtime. Il database resta un Postgres standard, quindi i
  dati e le migrazioni SQL si possono portare altrove.
- Il `Dockerfile` serve per lo sviluppo e la CI. In produzione Netlify fa la sua build.

## Alternative scartate

- **Backend separato (per esempio NestJS) e frontend SPA**: due progetti da mantenere e un
  server da gestire, sproporzionati per questo team.
- **Firebase**: database non relazionale, scomodo per relazioni come clienti, coach, moduli e
  fasi. Permessi meno espressivi della RLS di Postgres.
- **Vercel**: equivalente per Next.js. È stato scelto Netlify (motivo da completare).
