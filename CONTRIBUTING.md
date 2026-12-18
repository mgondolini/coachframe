# Come contribuire

Prima di iniziare leggi il [README](README.md), per avviare il progetto, e [CLAUDE.md](CLAUDE.md),
per regole e architettura.

## Branch

- `main` è sempre pubblicabile: ogni merge va in produzione su Netlify.
- Non si fa push diretto su `main`: ogni modifica passa da una PR.
- Un branch per ogni modifica, creato da `main` aggiornato, con il nome `tipo/descrizione-breve`:

  | Tipo        | Quando                                  | Esempio                    |
  | ----------- | --------------------------------------- | -------------------------- |
  | `feat/`     | nuova funzione                          | `feat/invito-clienti`      |
  | `fix/`      | correzione di un errore                 | `fix/login-redirect`       |
  | `chore/`    | configurazione, dipendenze, strumenti   | `chore/aggiorna-next`      |
  | `docs/`     | solo documentazione                     | `docs/guida-migrazioni`    |
  | `refactor/` | stesso comportamento, codice più chiaro | `refactor/clients-service` |
  | `setup/`    | impianto iniziale del progetto          | `setup/docker-supabase`    |

## Messaggi di commit

Si usa [Conventional Commits](https://www.conventionalcommits.org/it/). Un hook (commitlint)
rifiuta i messaggi che non rispettano il formato.

```text
tipo(ambito facoltativo): descrizione breve in minuscolo

Corpo facoltativo: cosa cambia e perché. Righe di massimo 100 caratteri.
Riferimento ai requisiti, se c'è: A-05
```

Tipi ammessi: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`,
`chore`, `revert`.

Esempi:

- `feat(clients): invito di un cliente via email (A-05)`
- `fix(chat): il badge dei non letti si azzera all'apertura`
- `chore: aggiorna supabase-js`

Prima di ogni commit un altro hook (lint-staged) lancia ESLint e Prettier sui file modificati.

## PR piccole

- **Una PR, un argomento.** Una funzione o una correzione. Se la descrizione contiene "e
  inoltre", probabilmente sono due PR.
- **Sotto le 400 righe modificate**, esclusi `package-lock.json` e i tipi generati. Se è più
  grande, dividila: prima la migrazione e il repository, poi il service e l'action, poi
  l'interfaccia.
- **Il titolo segue Conventional Commits**, come i commit.
- **Nella descrizione**: cosa cambia, perché, i codici dei requisiti coinvolti, come provarla e
  uno screenshot se cambia l'interfaccia.
- Le migrazioni stanno nella stessa PR del codice che le usa, insieme ai tipi rigenerati.

## Checklist prima di aprire la PR

**Verifiche automatiche** (le rifà anche la CI):

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `npm run test:e2e`

**Database**, se la PR lo modifica:

- [ ] ogni modifica è una migrazione in `supabase/migrations`
- [ ] RLS attiva su ogni tabella nuova, con le sue policy
- [ ] `npm run db:reset` funziona da zero
- [ ] tipi rigenerati con `npm run db:types` e committati
- [ ] `npm run db:advisors` senza errori

**Codice e interfaccia**:

- [ ] i componenti non importano Supabase. Le letture passano dai service, le modifiche dalle
      Server Actions
- [ ] le Server Actions controllano ruolo e input e restituiscono `{ ok, data }` o `{ ok, error }`
- [ ] ogni pagina nuova ha stato vuoto, caricamento ed errore
- [ ] testi in italiano, tono semplice e diretto
- [ ] usabile da tastiera, aree cliccabili di almeno 44 px, contrasto AA
- [ ] nessuna voce di menu per funzioni che non esistono ancora
- [ ] nessun segreto nel codice e nessuna variabile nuova senza voce in `.env.example`
- [ ] se una scelta architetturale cambia, c'è una nuova decisione in `docs/decisioni/`
