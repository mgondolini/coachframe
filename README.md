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
- Supabase Studio su <http://localhost:55323>;
- le email di prova (Mailpit) su <http://localhost:55324>.

Per spegnere: `Ctrl+C`, poi `npm run db:stop`.

### Il primo accesso

La registrazione libera è disattivata: i clienti entreranno con l'invito, e il primo admin si crea
da terminale (ST-04).

```bash
npm run create-admin -- --email tu@esempio.it --nome Monica --cognome Rossi
```

Lo script chiede la password (non si vede mentre la scrivi), crea l'utente e gli dà il ruolo admin.
Poi entri da <http://localhost:3000/login>. Se l'email esiste già, l'utente diventa admin e riceve
la nuova password.

Le email di recupero password in locale non partono davvero: le trovi in Mailpit.

### In alternativa, l'app in Docker

Fai i passi 1–4, poi al posto di `npm run dev`:

```bash
docker compose up --build   # app su http://localhost:3000, con hot reload
```

Il container legge `.env.local`. Il server dentro il container raggiunge Supabase con
`host.docker.internal`, mentre il browser continua a usare `127.0.0.1:55321`.
Per spegnere: `docker compose down`, poi `npm run db:stop`.

### Se qualcosa non parte

- **`npm run db:start` dice che Docker non risponde**: avvia Docker Desktop e riprova.
- **`npm run env:local` dice che `.env.local` esiste già**: per rigenerarlo usa
  `npm run env:local -- --force`.
- **Ogni pagina dà errore 500 con "Variabile d'ambiente mancante"**: manca `.env.local`. Rifai il
  passo 4 e riavvia `npm run dev`.

## Script

| Script                 | Cosa fa                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run dev`          | Server di sviluppo con ricarica automatica                         |
| `npm run build`        | Build di produzione                                                |
| `npm run start`        | Avvia la build di produzione                                       |
| `npm run lint`         | ESLint, nessun warning ammesso                                     |
| `npm run typecheck`    | Genera i tipi delle route e controlla i tipi con `tsc`             |
| `npm run format`       | Formatta tutto con Prettier (`format:check` controlla soltanto)    |
| `npm test`             | Test unitari con Vitest (`test:watch` li rilancia a ogni modifica) |
| `npm run test:e2e`     | Test end-to-end con Playwright                                     |
| `npm run db:start`     | Avvia Supabase locale                                              |
| `npm run db:stop`      | Ferma Supabase locale                                              |
| `npm run db:reset`     | Ricrea il database locale da migrazioni e seed                     |
| `npm run db:types`     | Rigenera `src/types/database.ts` dal database locale               |
| `npm run db:advisors`  | Security Advisor sul database locale: fallisce se trova errori     |
| `npm run env:local`    | Crea `.env.local` con i valori di Supabase locale                  |
| `npm run create-admin` | Crea il primo admin, o rende admin un utente che c'è già           |
| `npm run emails:build` | Rigenera le email di Supabase dai testi in `messages/it.json`      |

La prima volta che lanci i test e2e serve il browser: `npx playwright install chromium`.
In locale Playwright avvia `next dev`, in CI la build di produzione. I test di login usano
Supabase locale (deve essere avviato): prima di partire creano i propri utenti di prova.

## Struttura delle cartelle

```text
src/
  app/                   solo pagine e route
    (auth)/              login, recupero password e registrazione da invito (/invito/…)
    auth/confirm/        link delle email di Supabase (recupero password)
    (admin)/admin/       area admin e coach (/admin)
    (cliente)/app/       area cliente (/app)
    api/health/          stato del server e commit pubblicato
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
    constants.ts         costanti di dominio: solo i valori (ruoli, stati, fasi)
    action-result.ts     tipo di ritorno delle Server Actions
  i18n/                  configurazione di next-intl, formati delle date, tipi delle chiavi
  types/database.ts      tipi del database, generati da db:types
  proxy.ts               rinnova la sessione e manda ognuno all'area del suo ruolo (ex middleware)
messages/
  it.json                tutti i testi dell'interfaccia, divisi per aree
supabase/
  config.jsonc           configurazione di Supabase locale
  migrations/            una migrazione SQL per ogni modifica al database
  seed.sql               dati di esempio non sensibili
  templates/             email di Supabase, generate da messages/ con emails:build
e2e/                     test Playwright (global-setup crea gli utenti di prova)
scripts/                 env:local, create-admin ed emails:build
docs/decisioni/          decisioni architetturali
```

Le regole complete sono in [CLAUDE.md](CLAUDE.md). Le due più importanti:

- i componenti non chiamano mai Supabase: le letture passano dai service, le modifiche dalle
  Server Actions. ESLint blocca `@supabase/*` fuori da `src/server/repositories` e
  `src/lib/supabase`;
- una voce di menu compare solo quando la sua pagina esiste. Le voci si aggiungono in
  `src/features/*/…-navigation.tsx`.

## Testi e localizzazione

Tutti i testi dell'interfaccia stanno in [`messages/it.json`](messages/it.json), gestiti con
[next-intl](https://next-intl.dev). Per ora c'è solo l'italiano e gli indirizzi non hanno il
prefisso della lingua.

- **Dove stanno.** Il file è diviso per aree: `common` (pulsanti, campi, stati vuoti, errori
  generici), `nav`, `auth`, `invite`, `profile`, `clients`, `team`, `home`, `validation`,
  `emails`, `whatsapp`, `meta` (titoli delle pagine). Le chiavi sono in inglese e in camelCase.
- **Come si usano.** Nei Server Component asincroni `await getTranslations("clients")`, negli
  altri componenti `useTranslations("clients")`; poi `t("list.title")`. Date e orari sempre con
  il formatter di next-intl (`format.dateTime(data, "day")`), con i formati di
  `src/i18n/config.ts` e il fuso di Roma.
- **Errori.** Schemi Zod e Server Actions restituiscono codici, cioè chiavi
  (`errorKey("validation.phoneRequired")`), mai frasi. Il componente li traduce con
  `useErrorText()`; `FormField` lo fa da solo.
- **Valori di dominio.** In `src/lib/constants.ts` ci sono solo i valori (es. `in_progress`);
  le etichette sono in messages: ``t(`phase.${enumKey(phase)}`)``.
- **Aggiungere un testo.** Aggiungi la chiave in `messages/it.json` e usala nel codice. Il
  typecheck blocca una chiave inesistente, un test (`src/i18n/messages.test.ts`) blocca le
  chiavi inutilizzate e ESLint blocca i testi scritti a mano nel JSX.
- **Email.** Le manda Supabase: dopo aver cambiato l'area `emails` lancia `npm run emails:build`
  (rigenera `supabase/templates/` e gli oggetti in `supabase/config.jsonc`) e, in produzione,
  incolla i testi nella dashboard come spiegato in [Deploy](#deploy).
- **I contenuti degli utenti non si traducono**: titoli dei moduli, post, messaggi e tutto ciò
  che è salvato nel database restano come sono.

**Aggiungere una lingua** (es. inglese): copia `messages/it.json` in `messages/en.json` e
traduci i testi senza cambiare le chiavi; aggiungi `"en"` a `LOCALES` in `src/i18n/config.ts`
e scegli come decidere la lingua in `src/i18n/request.ts` (preferenza salvata nel profilo o
prefisso negli indirizzi con il routing di next-intl).

## Variabili d'ambiente

Sono tutte in [`.env.example`](.env.example), con un commento ciascuna. In locale le crea
`npm run env:local`. `.env.local` non va mai committato.

| Variabile                              | Dove si usa      | Note                                              |
| -------------------------------------- | ---------------- | ------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | browser e server | In locale `http://127.0.0.1:55321`                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser e server | Chiave pubblica: i permessi li decide la RLS      |
| `SUPABASE_SECRET_KEY`                  | **solo server**  | Ignora la RLS. Mai con il prefisso `NEXT_PUBLIC_` |
| `SUPABASE_INTERNAL_URL`                | solo server      | Facoltativa: la imposta docker-compose            |
| `NEXT_PUBLIC_SITE_URL`                 | browser e server | URL dell'app, per link nelle email e redirect     |
| `VAPID_PUBLIC_KEY`                     | server           | Notifiche push: il server la passa al browser     |
| `VAPID_PRIVATE_KEY`                    | **solo server**  | Notifiche push                                    |
| `VAPID_SUBJECT`                        | solo server      | `mailto:` del mittente delle notifiche            |

Le variabili `NEXT_PUBLIC_` vengono scritte nel codice al momento della build: se le cambi, devi
rifare la build.

Le tre chiavi delle notifiche push si generano una volta con `npx web-push generate-vapid-keys`
(`VAPID_SUBJECT` è `mailto:` seguito da un indirizzo dello studio). Senza, la campanella funziona
e le push restano spente. Se cambi le chiavi, ogni dispositivo deve riattivare le notifiche dal
Profilo.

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

L'app gira su **Netlify** con il runtime Next.js ufficiale. La configurazione è in
[`netlify.toml`](netlify.toml): comando di build, versione di Node e plugin Next.js. I valori
segreti non stanno mai nel repo, si inseriscono nella dashboard di Netlify.

Ci sono due ambienti, ognuno con il suo progetto Supabase nella region Francoforte:

| Ambiente   | Quando si pubblica              | Progetto Supabase |
| ---------- | ------------------------------- | ----------------- |
| Anteprima  | a ogni PR, con un indirizzo suo | sviluppo          |
| Produzione | a ogni merge su `main`          | produzione        |

Così le anteprime non toccano mai i dati veri dei clienti.

### Istruzioni per Monica (una volta sola)

**1. Creare i due progetti Supabase**

1. Su <https://supabase.com/dashboard> il progetto di produzione esiste già: è **coaching**.
2. Crea un secondo progetto per le anteprime, per esempio **coaching-dev**: _New project_, region
   **Central EU (Frankfurt)**, password del database generata e salvata nel tuo gestore di
   password.
3. In ognuno dei due progetti, _Authentication_ → _URL Configuration_:
   - produzione: _Site URL_ = l'indirizzo del sito Netlify, aggiunto anche ai _Redirect URLs_;
   - sviluppo: aggiungi ai _Redirect URLs_ `https://deploy-preview-*--coachframe.netlify.app/**`,
     così i link nelle email funzionano anche nelle anteprime.
4. Sempre in ognuno dei due progetti, _Authentication_:
   - _Sign In / Providers_: disattiva **Allow new users to sign up**. Si entra solo con un
     account creato dallo studio;
   - _Sign In / Providers_ → _Email_: lunghezza minima della password **8**;
   - _Emails_ → _Reset password_: oggetto `Reimposta la password` e come testo il contenuto di
     [`supabase/templates/recovery.html`](supabase/templates/recovery.html). Così il link del
     recupero password funziona anche aprendolo da un altro dispositivo;
   - _Emails_ → _Change email address_: oggetto `Conferma la nuova email` e come testo il
     contenuto di [`supabase/templates/email-change.html`](supabase/templates/email-change.html);
   - _Sign In / Providers_ → _Email_: disattiva **Secure email change**, così per cambiare email
     basta confermare dal nuovo indirizzo.
5. Applica le migrazioni a entrambi i progetti (la prima volta e ogni volta che una PR ne
   aggiunge):
   ```bash
   npx supabase link --project-ref <id-progetto>   # l'id è nell'indirizzo della dashboard
   npx supabase db push --remote --dry-run         # mostra cosa verrà applicato
   npx supabase db push --remote
   ```
   `link` collega la CLI a un progetto alla volta: rifallo con l'altro id per passare all'altro.
6. Crea il primo admin in produzione, con il file delle variabili di produzione (deve contenere
   `SUPABASE_SECRET_KEY`):
   ```bash
   npm run create-admin -- --env .env.netlify.local --email tu@esempio.it --nome Monica --cognome Rossi
   ```

**2. Collegare il repo a Netlify**

1. Il progetto **coachframe** su Netlify esiste già. Apri _Project configuration_ → _Build &
   deploy_ → _Continuous deployment_ e controlla che:
   - il repository sia `mgondolini/coachframe` e il _Production branch_ sia `main`;
   - _Deploy Previews_ sia su _Any pull request against your production branch_.
2. Comando di build, cartella e versione di Node li legge da `netlify.toml`: lascia vuoti i campi
   della dashboard, così non c'è il rischio che due configurazioni si contraddicano.

**3. Inserire le variabili d'ambiente**

In _Project configuration_ → _Environment variables_ → _Add a variable_, scegli _Different value
for each deploy context_ e inserisci:

| Variabile                              | Production                 | Deploy Previews e Branch deploys | Note                                                                     |
| -------------------------------------- | -------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del progetto coaching  | URL del progetto coaching-dev    | _Project Settings_ → _API_                                               |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key coaching   | publishable key coaching-dev     | _Project Settings_ → _API Keys_, quella che inizia con `sb_publishable_` |
| `SUPABASE_SECRET_KEY`                  | secret key coaching        | secret key coaching-dev          | Quella che inizia con `sb_secret_`. Spunta _Contains secret values_      |
| `NEXT_PUBLIC_SITE_URL`                 | indirizzo del sito Netlify | lascia vuoto per ora             | Serve per i link nelle email                                             |

Per `SUPABASE_SECRET_KEY` imposta lo _Scope_ su _Functions_: serve solo al server, non
alla build. Le variabili `NEXT_PUBLIC_` finiscono nel codice al momento della build: dopo averle
cambiate rilancia il deploy (_Deploys_ → _Trigger deploy_ → _Clear cache and deploy site_).

**4. Proteggere `main`**

Su GitHub: _Settings_ → _Rules_ → _Rulesets_ → _New branch ruleset_:

1. _Ruleset name_ `main`, _Enforcement status_ **Active**, _Target branches_ → _Include default
   branch_.
2. Spunta:
   - **Restrict deletions** e **Block force pushes**;
   - **Require a pull request before merging**, con _Required approvals_ = **1**;
   - **Require status checks to pass**, con _Require branches to be up to date before merging_.
     Aggiungi i controlli **Lint, tipi, test e build** e **Build Docker** (compaiono nell'elenco
     dopo la prima esecuzione della CI) e, se vuoi, quello dell'anteprima Netlify.
3. Salva con _Create_.

GitHub non permette di approvare le proprie PR. Finché lavori da sola, in _Bypass list_ aggiungi
_Repository admin_ con _For pull requests only_: potrai unire le tue PR dopo che la CI è verde,
ma nessuno potrà più scrivere su `main` senza una PR. Quando arriva una seconda persona, togli il
bypass.

### A ogni rilascio

1. La PR mostra i controlli della CI e il link all'anteprima Netlify. Prova l'anteprima.
2. Se la PR contiene migrazioni, applicale prima al progetto di sviluppo e poi, prima del merge,
   a quello di produzione (comandi al punto 1.5). Poi controlla il Security Advisor:
   `npx supabase db advisors --remote`.
3. Unisci la PR in `main`: Netlify pubblica il sito in automatico.
4. Controlla che sia uscita la versione giusta: `https://<sito>/api/health` risponde
   `{ "ok": true, "version": "<commit>" }`, e il commit deve essere quello del merge.

### Docker

Il `Dockerfile` non serve a Netlify. Serve ad avere lo stesso ambiente su ogni computer, e la CI
controlla che continui a funzionare:

```bash
docker build -t coachframe \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 \
  --build-arg APP_COMMIT=$(git rev-parse HEAD) .
docker run --rm -p 3000:3000 --env-file .env.local coachframe
```

## CI

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) parte su ogni PR, a ogni
push sul suo branch, e su ogni push in `main`. Ha due job in parallelo:

- **Lint, tipi, test e build**: `npm ci`, lint, typecheck, controllo di Prettier, test unitari,
  build e test e2e con Playwright sulla build di produzione. La cache di npm accorcia
  l'installazione. Se gli e2e falliscono, il report di Playwright si scarica dagli artifact del
  workflow;
- **Build Docker**: costruisce l'immagine di produzione, avvia il container e controlla che
  `/api/health` risponda.
