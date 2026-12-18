# Coachframe

Web app per seguire online i clienti di un percorso di coaching di marketing e vendite.
Regole di progetto e architettura: [CLAUDE.md](CLAUDE.md).

## Requisiti

- Node LTS indicato in `.nvmrc` (`nvm use`) e npm 11
- Docker, per Supabase in locale

## Avvio

```bash
nvm use
npm ci
npm run db:start   # Supabase locale
npm run dev
```

## Script

| Script              | Cosa fa                                              |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Server di sviluppo                                   |
| `npm run build`     | Build di produzione                                  |
| `npm run start`     | Avvia la build di produzione                         |
| `npm run lint`      | ESLint, nessun warning ammesso                       |
| `npm run typecheck` | Genera i tipi delle route e lancia `tsc`             |
| `npm run format`    | Prettier su tutto il progetto                        |
| `npm test`          | Test unitari (Vitest)                                |
| `npm run test:e2e`  | Test end-to-end (Playwright)                         |
| `npm run db:start`  | Avvia Supabase locale                                |
| `npm run db:stop`   | Ferma Supabase locale                                |
| `npm run db:reset`  | Ricrea il database locale dalle migrazioni           |
| `npm run db:types`  | Rigenera `src/types/database.types.ts` dal DB locale |

Per i test e2e, la prima volta: `npx playwright install chromium`.

## Commit

I messaggi seguono [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `chore: …`).
Husky lancia lint-staged prima di ogni commit e commitlint sul messaggio.
