# Coachframe: app di coaching online

## Prodotto
Web app in italiano, usata soprattutto da desktop, per seguire online i clienti di un percorso di coaching di marketing e vendite.
Ruoli: admin (titolare, fa anche la coach), coach, cliente. All’inizio 2 coach con clienti condivisi: tutte le coach vedono e gestiscono tutti i clienti; ogni cliente ha una coach di riferimento scelta dall’admin.
Documento dei requisiti: https://claude.ai/artifact/4T8sMotMDXPSri9ZJb4BDv
Mockup: https://claude.ai/artifact/ADnJj8ez9vETXCBcxJ2S8w
In caso di dubbio vale il documento dei requisiti; i codici (ST-01, A-05, B-03…) si riferiscono a quello.

## Stack
Next.js App Router + TypeScript strict, Tailwind + shadcn/ui, icone lucide-react, react-hook-form + Zod.
Supabase (Postgres, Auth, Storage, Realtime, RLS) con @supabase/ssr, region Francoforte.
Netlify con il runtime Next.js ufficiale. Video su YouTube (“Non in elenco”).

## Architettura
src/app solo pagine e route: gruppo (admin) sotto /admin, gruppo (cliente) sotto /app, (auth) per login e invito.
src/server/actions (Server Actions: autorizzazione + validazione), src/server/services (logica), src/server/repositories (unico accesso a Supabase), src/server/validation (schemi Zod), src/components, src/features/admin, src/features/cliente, src/lib, src/types.
Un middleware rinnova la sessione e manda ogni utente all’area del suo ruolo.

## Regole
- I componenti non chiamano mai Supabase direttamente. Le letture passano dai service, le modifiche dalle Server Actions.
- Le Server Actions restituiscono { ok: true, data } oppure { ok: false, error } e controllano sempre ruolo e input.
- Un file per dominio in ogni livello (clients, invites, modules, videos, posts, chat, notifications, settings).
- Costanti di dominio (stati account, fasi, etichette) in src/lib/constants.ts, tipi ricavati da lì.
- Ogni modifica al database è una migrazione in supabase/migrations, con RLS attiva su ogni tabella. Dopo ogni migrazione: tipi rigenerati con supabase gen types e Security Advisor senza errori.
- La service role key si usa solo lato server.
- Ogni pagina ha stato vuoto, caricamento ed errore. Testi tutti in italiano, tono semplice e diretto.
- Accessibilità: contrasto WCAG AA, aree cliccabili di almeno 44 px, tutto usabile da tastiera.
- Una voce di menu compare solo quando la sua funzione esiste. Niente pagine segnaposto.
- File in kebab-case, componenti in PascalCase, suffissi .service.ts, .actions.ts, .repository.ts, .schema.ts.
- Prima di aprire una PR: lint, typecheck, test e build verdi.

## Design system “Feed”
Font Outfit. Sfondo #F6F2FF, superfici #FFFFFF, testo #1E1336 e #554B6B, bordi #E4DCF5.
Viola #5B21B6 (card in evidenza, selezioni), arancio #FF8A3D per azioni principali e novità (testo #1E1336 sopra), glicine #EBDDFF, pesca #FFE1CC, acqua #D4F5EE.
Raggi 14 / 20 / 28 px. Tutti i colori come variabili CSS, così si cambiano senza toccare i componenti.
