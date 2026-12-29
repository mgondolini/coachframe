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
- Aree: common, nav, auth, invite, profile, clients, team, settings, videos, validation, emails, whatsapp, meta. Chiavi in inglese e in camelCase, testi in italiano.
- getTranslations nei Server Component asincroni e lato server, useTranslations negli altri componenti. Mai testi scritti a mano nel JSX: ESLint (i18next/no-literal-string) blocca lint e CI.
- Errori: schemi Zod e Server Actions restituiscono codici (errorKey("validation.phoneRequired")), mai frasi; li traduce il componente con useErrorText (FormField lo fa da solo).
- Valori di dominio in snake_case → chiave con enumKey: t(`phase.${enumKey(phase)}`).
- Date, ore e numeri solo con il formatter di next-intl, formati con nome in src/i18n/config.ts, fuso Europe/Rome.
- Nuova chiave: aggiungila in messages/it.json. Il typecheck blocca le chiavi inesistenti, src/i18n/messages.test.ts quelle inutilizzate.
- Email di Supabase: testi nell'area emails, poi npm run emails:build.
- Nuova lingua: copia di it.json in messages/<lingua>.json, lingua in LOCALES (src/i18n/config.ts) e scelta della lingua in src/i18n/request.ts.
- I coach possono essere uomini o donne. Nei testi niente articoli, aggettivi o participi che diano un genere a un coach; preferisci forme senza articolo (Coach di riferimento, Scrivi a Sara, Chiedi come sbloccarlo, Invita coach). Gli stati si riferiscono all’account (Account attivo, Account disattivato).
- Non si traducono i contenuti scritti dagli utenti o salvati nel database (titoli dei moduli, post, messaggi).

## Design system WellUp “Foresta rifinita”
Font: Montserrat 600/700/800 per titoli (h1–h3, titoli delle card, numeri dei riepiloghi admin: 800, letter-spacing -0.3px) e Inter 400–700 per il testo (15 px), con next/font come --font-heading e --font-body.
Colori solo come token in src/app/globals.css (--color-*): brand e ink #0F2D2B, muted #5B6461, subtle #8A918E, bg #FAF8F4, surface #FFF, surface-2 #F2EFE8, line #ECE7DD, cta #B6E21E con on-cta #0F2D2B, progress #B6E21E su scuro e #9BC70F su chiaro, accent (Sage) #547C68, tag #E3F0E0, tag-2 #F3ECDD, new #FFD9B8 con on-new #7A3B0C, success #DDEFD9. Un test blocca i colori scritti a mano negli altri file .tsx e .css.
- Il Lime non è mai testo o bordo sottile su fondo chiaro: solo riempimento con testo Deep Green. Unica eccezione: “UP” nel logo.
- Un solo pulsante Lime per schermata (azione principale e voce attiva del menu laterale). I secondari sono bianchi, bordo 1,5 px Deep Green, testo Deep Green.
- Le novità (badge Nuovo, conteggi nuovi, notifiche, non letti) usano solo l’albicocca.
- Menu laterale Deep Green con testo bianco, testi secondari #CFE3CB, voce attiva Lime; barra in basso bianca con voce attiva a pillola Mint; card in evidenza Deep Green con barra e pulsante Lime; segnaposto delle miniature Sage, Deep Green o Mint, mai Lime.
- Logo: BrandLogo (src/components/layout/brand-logo.tsx), file in public/brand (npm run brand:build rigenera icone e PNG). Un logo caricato nelle Impostazioni studio prende il suo posto; il nome predefinito “WellUp” sta solo nel database e nel service, mai nei componenti.
- Contrasto AA controllato con axe in e2e/contrast.spec.ts. Raggi 14 / 20 / 28 px.
