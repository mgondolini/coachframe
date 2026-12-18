# Coachframe

Web app per seguire online i clienti di un percorso di coaching di marketing e vendite.
Regole di progetto e architettura: [CLAUDE.md](CLAUDE.md).

## Requisiti

- Node LTS indicato in `.nvmrc` (`nvm use`) e npm 11
- Docker, per Supabase in locale e per l'ambiente containerizzato

## Avvio

Supabase locale lo gestisce sempre la Supabase CLI, che usa Docker da sola. L'app puoi avviarla
direttamente con Node oppure in un container.

### Con Node

```bash
nvm use
npm ci
npm run db:start            # 1. Supabase locale (la prima volta scarica le immagini)
npx supabase status         # 2. copia URL, anon key e service role key
cp .env.example .env.local  # 3. incolla i valori in .env.local
npm run db:reset            # 4. applica migrazioni e seed
npm run dev                 # 5. app su http://localhost:3000
```

### Con Docker

Stessi passi 1–4, poi al posto di `npm run dev`:

```bash
docker compose up --build   # app su http://localhost:3000, con hot reload
```

Il container legge `.env.local`. Il server dentro il container raggiunge Supabase con
`host.docker.internal`; il browser continua a usare `127.0.0.1:54321`.
Per spegnere tutto: `docker compose down`, poi `npm run db:stop`.

Dopo ogni nuova migrazione: `npm run db:reset` e `npm run db:types`.

### Immagine di produzione

Il `Dockerfile` crea un'immagine con il server standalone di Next, per avere lo stesso ambiente su
ogni computer e in CI. Netlify non la usa: fa la sua build con il runtime Next ufficiale.

```bash
docker build -t coachframe \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=... \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 .
docker run --rm -p 3000:3000 --env-file .env.local coachframe
```

Le variabili `NEXT_PUBLIC_` vanno passate alla build, perché finiscono nel codice del browser.
Lo stato del container lo dà `GET /api/health`.

## Script

| Script              | Cosa fa                                        |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Server di sviluppo                             |
| `npm run build`     | Build di produzione                            |
| `npm run start`     | Avvia la build di produzione                   |
| `npm run lint`      | ESLint, nessun warning ammesso                 |
| `npm run typecheck` | Genera i tipi delle route e lancia `tsc`       |
| `npm run format`    | Prettier su tutto il progetto                  |
| `npm test`          | Test unitari (Vitest)                          |
| `npm run test:e2e`  | Test end-to-end (Playwright)                   |
| `npm run db:start`  | Avvia Supabase locale                          |
| `npm run db:stop`   | Ferma Supabase locale                          |
| `npm run db:reset`  | Ricrea il database locale dalle migrazioni     |
| `npm run db:types`  | Rigenera `src/types/database.ts` dal DB locale |

Per i test e2e, la prima volta: `npx playwright install chromium`.

## Commit

I messaggi seguono [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `chore: …`).
Husky lancia lint-staged prima di ogni commit e commitlint sul messaggio.
