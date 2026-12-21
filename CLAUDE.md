# Coachframe: app di coaching online

## Prodotto
Web app in italiano, usata soprattutto da desktop, per seguire online i clienti di un percorso di coaching di marketing e vendite.
Ruoli: admin (titolare, fa anche da coach), coach, cliente. I clienti sono condivisi: tutto il team vede e gestisce tutti i clienti; ogni cliente ha uno o più coach di riferimento, uno per tema (i temi della bacheca), scelti dall’admin.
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
- Costanti di dominio (stati account, fasi) in src/lib/constants.ts, solo i valori; tipi ricavati da lì, etichette in messages.
- Ogni modifica al database è una migrazione in supabase/migrations, con RLS attiva su ogni tabella. Dopo ogni migrazione: tipi rigenerati con supabase gen types e Security Advisor senza errori.
- La service role key si usa solo lato server.
- Ogni pagina ha stato vuoto, caricamento ed errore. Testi tutti in italiano, tono semplice e diretto, sempre in messages/it.json.
- Accessibilità: contrasto WCAG AA, aree cliccabili di almeno 44 px, tutto usabile da tastiera.
- Una voce di menu compare solo quando la sua funzione esiste. Niente pagine segnaposto.
- File in kebab-case, componenti in PascalCase, suffissi .service.ts, .actions.ts, .repository.ts, .schema.ts.
- Prima di aprire una PR: lint, typecheck, test e build verdi.

## Testi e localizzazione
- Tutti i testi dell'interfaccia sono in messages/it.json (next-intl, senza prefisso della lingua negli indirizzi): etichette, placeholder, titoli, aria-label, alt, toast, title e description delle pagine, messaggio WhatsApp, oggetto e testo delle email.
- Aree: common, nav, auth, invite, profile, clients, team, settings, videos, home, validation, emails, whatsapp, meta. Chiavi in inglese e in camelCase, testi in italiano.
- getTranslations nei Server Component asincroni e lato server, useTranslations negli altri componenti. Mai testi scritti a mano nel JSX: ESLint (i18next/no-literal-string) blocca lint e CI.
- Errori: schemi Zod e Server Actions restituiscono codici (errorKey("validation.phoneRequired")), mai frasi; li traduce il componente con useErrorText (FormField lo fa da solo).
- Valori di dominio in snake_case → chiave con enumKey: t(`phase.${enumKey(phase)}`).
- Date, ore e numeri solo con il formatter di next-intl, formati con nome in src/i18n/config.ts, fuso Europe/Rome.
- Nuova chiave: aggiungila in messages/it.json. Il typecheck blocca le chiavi inesistenti, src/i18n/messages.test.ts quelle inutilizzate.
- Email di Supabase: testi nell'area emails, poi npm run emails:build.
- Nuova lingua: copia di it.json in messages/<lingua>.json, lingua in LOCALES (src/i18n/config.ts) e scelta della lingua in src/i18n/request.ts.
- I coach possono essere uomini o donne. Nei testi niente articoli, aggettivi o participi che diano un genere a un coach; preferisci forme senza articolo (Coach di riferimento, Scrivi a Sara, Chiedi come sbloccarlo, Invita coach). Gli stati si riferiscono all’account (Account attivo, Account disattivato).
- Non si traducono i contenuti scritti dagli utenti o salvati nel database (titoli dei moduli, post, messaggi).

## Design system “Feed”
Font Outfit. Sfondo #F6F2FF, superfici #FFFFFF, testo #1E1336 e #554B6B, bordi #E4DCF5.
Viola #5B21B6 (card in evidenza, selezioni), arancio #FF8A3D per azioni principali e novità (testo #1E1336 sopra), glicine #EBDDFF, pesca #FFE1CC, acqua #D4F5EE.
Raggi 14 / 20 / 28 px. Tutti i colori come variabili CSS, così si cambiano senza toccare i componenti.


Leggi CLAUDE.md. Branch setup/design-test-docs.
1. Tema Feed in src/app/globals.css come variabili CSS (colori, raggi, ombre) collegate a Tailwind e shadcn/ui; font Outfit con next/font. Inizializza shadcn/ui e aggiungi button, input, label, textarea, select, card, badge, tabs, dialog, dropdown-menu, avatar, sonner, skeleton.
2. Layout vuoti: admin desktop-first con menu laterale; cliente con menu laterale da 1024 px e barra in basso sotto. Componenti condivisi EmptyState, PageHeader e error.tsx / loading.tsx di esempio.
3. Una pagina /dev/ui (solo in sviluppo) che mostra tutti i componenti nel tema.
4. Test: Vitest + Testing Library + jsdom con un test d’esempio; Playwright con un test che apre la pagina iniziale; configurazione per farli girare anche in CI.
5. Documentazione:
   - README.md: cos’è l’app, stack, prerequisiti (Node, Docker, Supabase CLI), avvio in 5 comandi, script disponibili, struttura delle cartelle, variabili d’ambiente, come si crea una migrazione, come si fa il deploy, link a requisiti e mockup.
   - CLAUDE.md con il testo del Prompt 0.
   - CONTRIBUTING.md: branch, Conventional Commits, PR piccole, checklist prima della PR.
   - docs/decisioni/ con le prime decisioni architetturali (stack, YouTube per i video, clienti condivisi tra le coach).
Criteri: un collega che legge solo il README avvia il progetto; npm run test e npm run test:e2e verdi.