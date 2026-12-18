# Coachframe

Web app in italiano per seguire online i clienti di un percorso di coaching di marketing e vendite.
Si usa soprattutto da desktop. Ha tre ruoli:

- **admin**: la titolare, che fa anche la coach;
- **coach**: tutte le coach vedono e gestiscono tutti i clienti, e ogni cliente ha una coach di
  riferimento scelta dall'admin;
- **cliente**: segue il percorso, guarda i video e scrive alla coach.

| Documento                                                      | A cosa serve                                     |
| -------------------------------------------------------------- | ------------------------------------------------ |
| [Requisiti](https://claude.ai/artifact/4T8sMotMDXPSri9ZJb4BDv) | Cosa fa l'app. In caso di dubbio vale questo     |
| [Mockup](https://claude.ai/artifact/ADnJj8ez9vETXCBcxJ2S8w)    | Come appaiono le schermate                       |
| [CLAUDE.md](CLAUDE.md)                                         | Regole di progetto, architettura e design system |
| [CONTRIBUTING.md](CONTRIBUTING.md)                             | Branch, commit e checklist prima di una PR       |
| [docs/decisioni/](docs/decisioni/)                             | Decisioni architetturali e il loro perché        |

I codici come ST-01, A-05 o B-03 che trovi nelle issue e nelle PR si riferiscono al documento dei
requisiti.

## Stack

- **Next.js** (App Router) con **TypeScript** strict
- **Tailwind CSS** e **shadcn/ui** (Radix), icone **lucide-react**
- **react-hook-form** e **Zod** per i form e la validazione
- **Supabase**: Postgres, Auth, Storage, Realtime e RLS, con `@supabase/ssr`. Region Francoforte
- **Netlify** per il deploy, con il runtime Next.js ufficiale
- **YouTube** per i video, caricati come "Non in elenco"
- **Vitest** e Testing Library per i test unitari, **Playwright** per gli end-to-end

## Prerequisiti

| Strumento                                                              | Versione                | Note                                                      |
| ---------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------- |
| [Node.js](https://nodejs.org) con [nvm](https://github.com/nvm-sh/nvm) | quella di `.nvmrc` (26) | `nvm install` la installa, `nvm use` la attiva            |
| npm                                                                    | 11 o superiore          | Arriva con Node                                           |
| [Docker](https://docs.docker.com/get-docker/)                          | recente                 | Deve essere avviato. Su Windows: Docker Desktop con WSL 2 |
| [Supabase CLI](https://supabase.com/docs/guides/local-development/cli) | quella del progetto     | Già tra le dipendenze: si usa con `npx supabase`          |

Su Windows lavora dentro WSL 2 e attiva in Docker Desktop → Settings → Resources →
WSL integration la tua distribuzione.

## Avvio in 5 comandi

```bash
nvm install && nvm use   # 1. la versione di Node del progetto
npm ci                   # 2. dipendenze
npm run db:start         # 3. Supabase locale con migrazioni e seed (la prima volta scarica le immagini)
npm run env:local        # 4. crea .env.local con URL e chiavi di Supabase locale
npm run dev              # 5. app su http://localhost:3000
```

Alla fine trovi:

- l'app su <http://localhost:3000>;
- il catalogo dei componenti su <http://localhost:3000/dev/ui> (solo in sviluppo);
- Supabase Studio su <http://localhost:54323>;
- le email di prova (Mailpit) su <http://localhost:54324>.

Per spegnere: `Ctrl+C`, poi `npm run db:stop`.

### In alternativa, l'app in Docker

Fai i passi 1–4, poi al posto di `npm run dev`:

```bash
docker compose up --build   # app su http://localhost:3000, con hot reload
```

Il container legge `.env.local`. Il server dentro il container raggiunge Supabase con
`host.docker.internal`, mentre il browser continua a usare `127.0.0.1:54321`.
Per spegnere: `docker compose down`, poi `npm run db:stop`.

### Se qualcosa non parte

- **`npm run db:start` dice che Docker non risponde**: avvia Docker Desktop e riprova.
- **`npm run env:local` dice che `.env.local` esiste già**: per rigenerarlo usa
  `npm run env:local -- --force`.
- **Ogni pagina dà errore 500 con "Variabile d'ambiente mancante"**: manca `.env.local`. Rifai il
  passo 4 e riavvia `npm run dev`.

## Script

| Script                | Cosa fa                                                            |
| --------------------- | ------------------------------------------------------------------ |
| `npm run dev`         | Server di sviluppo con ricarica automatica                         |
| `npm run build`       | Build di produzione                                                |
| `npm run start`       | Avvia la build di produzione                                       |
| `npm run lint`        | ESLint, nessun warning ammesso                                     |
| `npm run typecheck`   | Genera i tipi delle route e controlla i tipi con `tsc`             |
| `npm run format`      | Formatta tutto con Prettier (`format:check` controlla soltanto)    |
| `npm test`            | Test unitari con Vitest (`test:watch` li rilancia a ogni modifica) |
| `npm run test:e2e`    | Test end-to-end con Playwright                                     |
| `npm run db:start`    | Avvia Supabase locale                                              |
| `npm run db:stop`     | Ferma Supabase locale                                              |
| `npm run db:reset`    | Ricrea il database locale da migrazioni e seed                     |
| `npm run db:types`    | Rigenera `src/types/database.ts` dal database locale               |
| `npm run db:advisors` | Security Advisor sul database locale: fallisce se trova errori     |
| `npm run env:local`   | Crea `.env.local` con i valori di Supabase locale                  |

La prima volta che lanci i test e2e serve il browser: `npx playwright install chromium`.
In locale Playwright avvia `next dev`, in CI la build di produzione.

## Struttura delle cartelle

```text
src/
  app/                   solo pagine e route
    (auth)/              login e invito
    (admin)/admin/       area admin e coach (/admin)
    (cliente)/app/       area cliente (/app)
    api/health/          stato del server, usato dall'healthcheck di Docker
    dev/ui/              catalogo dei componenti, solo in sviluppo
  components/
    ui/                  componenti shadcn/ui, adattati al tema Feed
    layout/              pezzi dei layout: menu, link, logo
    empty-state.tsx …    componenti condivisi tra le aree
  features/
    admin/               componenti e menu dell'area admin
    cliente/             componenti e menu dell'area cliente
  server/
    actions/             Server Actions: controllo del ruolo e validazione dell'input
    services/            logica di dominio
    repositories/        unico punto che parla con Supabase
    validation/          schemi Zod
  lib/
    supabase/            client server, browser e admin, e rinnovo della sessione
    constants.ts         costanti di dominio (ruoli, fasi, etichette)
    action-result.ts     tipo di ritorno delle Server Actions
  types/database.ts      tipi del database, generati da db:types
  proxy.ts               rinnova la sessione a ogni richiesta (ex middleware)
supabase/
  config.jsonc           configurazione di Supabase locale
  migrations/            una migrazione SQL per ogni modifica al database
  seed.sql               dati di esempio non sensibili
e2e/                     test Playwright
docs/decisioni/          decisioni architetturali
```

Le regole complete sono in [CLAUDE.md](CLAUDE.md). Le due più importanti:

- i componenti non chiamano mai Supabase: le letture passano dai service, le modifiche dalle
  Server Actions. ESLint blocca `@supabase/*` fuori da `src/server/repositories` e
  `src/lib/supabase`;
- una voce di menu compare solo quando la sua pagina esiste. Le voci si aggiungono in
  `src/features/*/…-navigation.tsx`.

## Variabili d'ambiente

Sono tutte in [`.env.example`](.env.example), con un commento ciascuna. In locale le crea
`npm run env:local`. `.env.local` non va mai committato.

| Variabile                       | Dove si usa      | Note                                                  |
| ------------------------------- | ---------------- | ----------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | browser e server | In locale `http://127.0.0.1:54321`                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser e server | Chiave pubblica: i permessi li decide la RLS          |
| `SUPABASE_SERVICE_ROLE_KEY`     | **solo server**  | Ignora la RLS. Mai con il prefisso `NEXT_PUBLIC_`     |
| `SUPABASE_INTERNAL_URL`         | solo server      | Facoltativa: la imposta docker-compose                |
| `NEXT_PUBLIC_SITE_URL`          | browser e server | URL dell'app, per link nelle email e redirect         |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`  | browser          | Notifiche push, vuota per ora                         |
| `VAPID_PRIVATE_KEY`             | **solo server**  | Notifiche push, vuota per ora                         |
| `VAPID_SUBJECT`                 | solo server      | `mailto:` del mittente delle notifiche, vuota per ora |

Le variabili `NEXT_PUBLIC_` vengono scritte nel codice al momento della build: se le cambi, devi
rifare la build.

## Creare una migrazione

Ogni modifica al database è un file SQL in `supabase/migrations`. Non si modifica mai lo schema
da Studio.

```bash
npx supabase migration new crea_tabella_clients   # 1. crea il file vuoto con data e ora
# 2. scrivi l'SQL nel file. Ogni tabella nuova ha RLS attiva e le sue policy
npm run db:reset                                  # 3. riapplica tutte le migrazioni e il seed
npm run db:types                                  # 4. rigenera src/types/database.ts
npm run db:advisors                               # 5. nessun errore di sicurezza
```

Nella stessa PR vanno committati la migrazione, i tipi rigenerati e, se servono, i dati di
esempio in `supabase/seed.sql`.

## Deploy

L'app gira su **Netlify** con il runtime Next.js ufficiale, che Netlify riconosce da solo. Il
database è un progetto **Supabase** nella region Francoforte (eu-central-1).

**Una volta sola**

1. Su Netlify: _Add new site_ → collega il repo GitHub. Il comando di build è `npm run build`;
   la versione di Node la legge da `.nvmrc`.
2. In _Site configuration_ → _Environment variables_ inserisci le variabili della tabella sopra,
   con i valori del progetto Supabase di produzione (_Project Settings_ → _API_).
3. In Supabase, _Authentication_ → _URL Configuration_: imposta l'URL del sito Netlify come
   _Site URL_ e aggiungilo ai _Redirect URLs_.
4. Collega la CLI al progetto: `npx supabase link --project-ref <id-progetto>`.

**A ogni rilascio**

1. Unisci la PR in `main`: Netlify pubblica in automatico. Ogni PR riceve anche un'anteprima.
2. Se la PR contiene migrazioni, applicale al database di produzione:
   ```bash
   npx supabase db push --remote --dry-run   # mostra cosa verrà applicato
   npx supabase db push --remote
   ```
3. Controlla il Security Advisor del progetto: `npx supabase db advisors --remote`.

Il `Dockerfile` non serve a Netlify. Serve ad avere lo stesso ambiente su ogni computer e in CI:

```bash
docker build -t coachframe \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=... \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 .
docker run --rm -p 3000:3000 --env-file .env.local coachframe
```

## CI

Su ogni PR e su ogni push in `main`, GitHub Actions
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) esegue lint, typecheck, controllo di
Prettier, test unitari, build e test e2e. Se gli e2e falliscono, il report di Playwright si
scarica dagli artifact del workflow.
