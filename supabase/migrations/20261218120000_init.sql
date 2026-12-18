-- Prima migrazione di prova: non crea nulla.
-- Serve a verificare che `npm run db:reset` applichi le migrazioni in ordine.
-- Le prossime migrazioni creano tabelle con RLS attiva (vedi CLAUDE.md).

select 1;
