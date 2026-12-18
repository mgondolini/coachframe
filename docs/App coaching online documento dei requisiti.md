# App coaching online: documento dei requisiti

Dec 18, 2026 · @Monica

## Panoramica e obiettivi

La versione 1.0 è una web app, usata soprattutto da desktop, con cui le coach seguono online i loro clienti. Ci sono quattro aree: video organizzati in moduli che la coach sblocca a ogni persona in base al pacchetto acquistato, una bacheca di gruppo filtrabile per tema, una chat e un’area admin per gestire clienti e contenuti.

Obiettivi della 1.0:

- Dare a ogni cliente un’area riservata con i video del proprio percorso e l’avanzamento.
- Creare una comunità: bacheca con post e commenti, menzioni e chat tra partecipanti.
- Far gestire alla coach in autonomia clienti, sblocco dei moduli, video e temi.
- Restare nei piani gratuiti finché i clienti attivi sono circa 100, video compresi (sono su YouTube).

Nome del prodotto: lo sceglie l’admin da “Impostazioni studio”, insieme al logo facoltativo (nel mockup l’esempio è Coachframe). Mockup di riferimento: [Mockup app coaching](https://claude.ai/artifact/ADnJj8ez9vETXCBcxJ2S8w). Note tecniche iniziali: [App coaching online: architettura e modello dati](https://claude.ai/artifact/ThyyPk4Z3CMxjtoEJmgeMe).

| Termine                | Significato                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Coach                  | Chi segue i clienti (all’inizio due coach con clienti condivisi); l’admin è la titolare che gestisce anche il team |
| Cliente o partecipante | Persona che segue il percorso                                                                                      |
| Modulo                 | Raccolta di video; può contenere sottomoduli (al massimo due livelli)                                              |
| Sblocco                | Permesso di un cliente di vedere un modulo, dato dalla coach                                                       |
| Tema                   | Tag della bacheca (es. Marketing, Vendite) che si usa per filtrare                                                 |

## Architettura, stack e hosting

L’app è un unico progetto Next.js ospitato su Netlify, con Supabase come backend per database, login, file e messaggi in tempo reale. I video sono su YouTube come video “Non in elenco”.

| Ambito             | Scelta                                                           | Motivazione                                                                  |
| ------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Framework          | Next.js (App Router) + TypeScript strict                         | Frontend e backend nello stesso progetto                                     |
| UI                 | shadcn/ui + Tailwind CSS, icone lucide-react                     | Fedeltà al design system scelto, tema con variabili CSS                      |
| Form e validazione | react-hook-form + Zod                                            | Stesse regole su client e server                                             |
| Backend            | Supabase: Postgres, Auth, Storage, Realtime, RLS, Edge Functions | Backend gestito, piano gratuito, region UE (Francoforte)                     |
| Video              | YouTube, video “Non in elenco”, con il player incorporato        | Nessun costo di hosting; Supabase salva solo id del video, stato e posizione |
| Tempo reale        | Supabase Realtime: Postgres Changes, Presence, Broadcast         | Chat, bacheca e notifiche senza server dedicato                              |
| Notifiche push     | Web Push (chiavi VAPID) con la libreria web-push                 | Nessun costo né servizio esterno                                             |
| Email              | SMTP dedicato gratuito (Brevo o Resend)                          | Solo recupero password e avvisi ad account attivo                            |
| Hosting            | Netlify con il runtime Next.js ufficiale (OpenNext)              | Deploy automatico da GitHub, anteprima per ogni PR                           |

Organizzazione del codice a livelli, come nell’app per nutrizionisti: `src/app` (solo pagine e route, gruppi `(admin)` sotto `/admin` e `(cliente)` sotto `/app`), `src/server/actions` (Server Actions: autorizzazione e validazione), `src/server/services` (logica), `src/server/repositories` (unico accesso a Supabase), `src/server/validation` (schemi Zod), `src/components`, `src/features/admin`, `src/features/cliente`, `src/lib`, `src/types`. Un middleware rinnova la sessione e manda ogni utente all’area del suo ruolo.

Variabili d’ambiente su Netlify: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (solo server), chiavi VAPID.

**Linee guida di sviluppo** (riprese dall’app per nutrizionisti, da riportare anche in `CLAUDE.md`)

- **DEV-01** I componenti non accedono mai direttamente a Supabase: le pagine leggono tramite i service, le modifiche passano dalle Server Actions. I Route Handler (`app/api`) servono solo per webhook (es. video pronto) e cron.
- **DEV-02** Le Server Actions restituiscono sempre `{ ok: true, data }` oppure `{ ok: false, error }`.
- **DEV-03** Un file per dominio in ogni livello: clients, invites, modules, videos, posts, chat, notifications.
- **DEV-04** Costanti di dominio (stati account, fasi del percorso, temi predefiniti, etichette) in un unico file, con i tipi ricavati da lì.
- **DEV-05** Tipi del database generati con `supabase gen types`; schemi Zod condivisi tra form e Server Actions.
- **DEV-06** Ogni sezione ha stati vuoti, di caricamento e di errore (`EmptyState`, `loading.tsx`, `error.tsx`).
- **DEV-07** File in kebab-case, componenti in PascalCase, suffissi `.service.ts`, `.actions.ts`, `.repository.ts`, `.schema.ts`.
- **DEV-08** ESLint, Prettier, Husky e lint-staged; GitHub Action con lint, typecheck e build a ogni push.
- **DEV-09** Test unitari con Vitest sulle funzioni pure e test end-to-end con Playwright sui flussi critici: attivazione dal link, sblocco di un modulo, invio di un messaggio.
- **DEV-10** Ogni modifica al database passa da una migrazione versionata in `supabase/migrations`.

## Ruoli, stato dell’account e fase del percorso

Nella 1.0 ci sono tre ruoli: admin, coach e cliente. All’inizio le coach sono due e seguono insieme tutti i clienti; ogni cliente ha anche una coach di riferimento, scelta dall’admin. Ogni cliente ha due informazioni indipendenti: lo stato dell’account (può entrare?) e la fase del percorso (a che punto è?).

| Ruolo   | Cosa fa                                                                                                                                                                                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Admin   | La titolare: fa tutto quello che fa una coach, in più gestisce il team (invita e disattiva coach), sceglie o cambia la coach di riferimento di ogni cliente. Può seguire clienti anche lei |
| Coach   | Vede e gestisce tutti i clienti, condivisi con l’altra coach (invito, sblocco dei moduli, fase, chat); carica video e temi, condivisi da tutto il team; modera la bacheca e fissa i post   |
| Cliente | Guarda i video sbloccati, scrive in bacheca, chatta con la coach, con i gruppi e con gli altri partecipanti                                                                                |

| Stato account  | Significato                                                     |
| -------------- | --------------------------------------------------------------- |
| Da invitare    | Cliente creato dalla coach, invito mai inviato                  |
| Invito inviato | Link inviato su WhatsApp e non ancora usato                     |
| Invito scaduto | Link non usato entro 14 giorni (calcolato, non salvato)         |
| Attivo         | Il cliente ha completato la registrazione                       |
| Disattivato    | Accesso sospeso dalla coach; dati, moduli e avanzamento restano |

| Fase del percorso | Significato                     | Come si entra                                  |
| ----------------- | ------------------------------- | ---------------------------------------------- |
| In percorso       | Cliente seguito attivamente     | Automatico all’attivazione dell’account        |
| In pausa          | Percorso sospeso per un periodo | Pulsante “Metti in pausa” nella scheda cliente |
| Concluso          | Percorso terminato              | Pulsante “Concludi percorso”                   |

- **ST-01** Stato dell’account e fase del percorso cambiano in modo indipendente: un cliente In percorso può avere l’account Disattivato.
- **ST-02** Ogni cambio di fase, ogni sblocco o blocco di un modulo e ogni invito vengono registrati con data e autore (coach o automatico) nello Storico del percorso della scheda cliente.
- **ST-03** Un cliente In pausa o Concluso può ancora entrare. Vede i video dei moduli sbloccati fino a quel momento, senza i video pubblicati dopo, e la bacheca in sola lettura con i post fino alla data di pausa o conclusione. La chat con la coach resta aperta; le altre chat in sola lettura.
- **ST-04** Il ruolo non lo può cambiare l’utente: si imposta solo lato server. L'admin cambia il ruolo delle coach dalla pagina Team; il primo admin si crea lato server.
- **ST-05** All’inizio le coach sono due e i clienti sono condivisi: ogni coach vede e gestisce tutti i clienti. L’admin sceglie comunque per ogni cliente una coach di riferimento (di default sé stessa), che entra nella chat “coach e cliente” e si cambia dalla scheda, riquadro “Coach di riferimento”. Ogni cambio va nello storico.
- **ST-06** Una coach non si può disattivare finché è coach di riferimento di qualche cliente: prima l’admin li riassegna.

## Registrazione con invito WhatsApp e accesso

I clienti non si registrano da soli: la coach crea il cliente e gli manda un link di invito personale su WhatsApp. Non servono l’API di WhatsApp Business né costi, e la coach non genera mai password.

1. La coach crea il cliente con nome e cellulare (obbligatorio), da “Invita cliente” nell’elenco Clienti. Sceglie già i moduli da sbloccare.
2. Preme “Invia invito su WhatsApp”: l’app genera un link personale (monouso, valido 14 giorni, salvato solo come hash) e apre WhatsApp con un messaggio precompilato verso il numero del cliente, tramite il link `wa.me`.
3. La coach invia il messaggio dal proprio WhatsApp; l’app registra la data dell’invio e lo stato passa a Invito inviato.
4. Il cliente apre il link e compila: nome, cognome, immagine del profilo, email e password. Nome e cellulare inseriti dalla coach arrivano precompilati.
5. Alla conferma l’account diventa Attivo, la fase In percorso, e il cliente entra nella Home.

- **N-01** Per i clienti non ancora attivi “Invia invito su WhatsApp” è l’azione principale della riga in tabella; nella scheda (riquadro “Invito su WhatsApp”) lo stesso pulsante gestisce reinvio e inviti scaduti, con data dell’ultimo invio e di utilizzo del link.
- **N-02** Un nuovo invito annulla il precedente. Chi dimentica la password e non riceve email ottiene dalla coach un nuovo link con lo stesso pulsante.
- **N-03** Un link scaduto, già usato o annullato mostra una pagina che spiega cosa fare (“Chiedi alla coach un nuovo link”), senza dire se il numero esiste.
- **N-04** Nessuna email di invito: le email partono solo ad account attivo (recupero password, avvisi).
- **N-05** Il messaggio WhatsApp contiene solo il nome dell’app e il link.
- **N-06** Accesso con email e password; recupero password via email. Sessione nei cookie con `@supabase/ssr`, rinnovata dal middleware.
- **N-07** L’attivazione usa una Server Action che verifica l’hash del link, crea l’utente con la service key e collega il cliente all’utente in un’unica transazione.

## Profilo utente

Ogni utente ha nome, cognome, immagine del profilo ed email, tutti obbligatori alla registrazione. Il profilo si apre dall’avatar in alto a destra (smartphone) o in basso nel menu laterale (desktop).

| Campo                | Regole                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| Nome, Cognome        | Obbligatori, massimo 50 caratteri ciascuno                                                                  |
| Immagine del profilo | Obbligatoria alla registrazione; JPG, PNG o HEIC fino a 5 MB, ritagliata quadrata e ridimensionata a 512 px |
| Email                | Obbligatoria e unica; si cambia con conferma via email                                                      |
| Cellulare            | Inserito dalla coach; il cliente lo vede ma non lo modifica                                                 |

- **P-01** L’immagine va nel bucket `avatars`, leggibile da tutti gli utenti loggati e scrivibile da ognuno solo nella propria cartella `avatars/<user_id>/`.
- **P-02** Senza immagine (es. utenti creati prima della regola) si mostrano le iniziali su un colore fisso per persona.
- **P-03** L’avatar compare accanto a post, commenti, menzioni, chat ed elenchi admin.
- **P-04** Dal profilo il cliente cambia foto, nome, cognome, email e password, ed esce dall’account.
- **P-05** Nella scheda admin la coach vede gli stessi dati in “Dati del cliente” e li può correggere con “Modifica”.

## Area cliente: Home e video

La prima schermata è la Home, che mette insieme le novità delle tre aree; i video sono organizzati in moduli e sottomoduli, visibili solo se sbloccati dalla coach.

**Home**

- **H-01** Saluto con nome e data, ultimo messaggio della coach con risposta rapida, “Continua a guardare” (ultimo video iniziato con barra di avanzamento), nuovi video e ultimi post della bacheca.
- **H-02** Navigazione: barra in basso su smartphone (Home, Video, Bacheca, Chat) e menu laterale da 1024 px in su, con badge dei non letti.

**Video**

- **V-01** Elenco dei moduli con numero di video, badge “N nuovi” e barra di avanzamento “X di Y visti”. In cima, “Ultimo aggiunto” in evidenza.
- **V-02** Un modulo può avere sottomoduli (al massimo due livelli). La pagina del modulo mostra descrizione, sottomoduli come card, poi i video con filtro “Tutti / Da guardare” e spunta sui video già visti.
- **V-03** Un modulo non sbloccato resta in elenco con il lucchetto, la scritta “Non incluso nel tuo percorso” e il link “Chiedi alla coach come sbloccarlo”, che apre la chat con la coach. Titoli e contenuti dei suoi video non si vedono.
- **V-04** Pagina di riproduzione: player, titolo, percorso modulo › sottomodulo, data, badge “Nuovo”, nota della coach in testo ricco con link, “Video successivo” ed elenco dei video del modulo.
- **V-05** Il badge “Nuovo” resta per 14 giorni o finché il cliente non apre il video.
- **V-06** L’app salva apertura, ultima posizione e completamento (oltre il 90%) di ogni video; “Riprendi” riparte dal punto lasciato.
- **V-07** I video sono su YouTube come “Non in elenco”. L’app mostra il player solo se il modulo è sbloccato, e l’id del video arriva al browser solo in quel caso. Limite da sapere: chi ha il link lo può condividere fuori dall’app, perché YouTube non ha link a scadenza.
- **V-08** Ricerca dei video per titolo tra quelli sbloccati (desktop: campo in alto nella pagina Video).

## Bacheca

La bacheca è un feed di gruppo simile a Facebook, solo testo, filtrabile per tema e caricato con lo scroll infinito.

- **B-01** Post di solo testo, massimo 2.000 caratteri, niente foto. Chi scrive sceglie da 1 a 3 temi tra quelli attivi.
- **B-02** I temi appaiono come chip colorati sul post, senza il simbolo #. Filtri in alto (smartphone) o nella colonna a sinistra con il conteggio dei post (desktop); l’indirizzo cambia in `/app/bacheca?tema=marketing`.
- **B-03** Scroll infinito: 10 post alla volta, ordinati dal più recente, con paginazione a cursore su (data, id). Un segnaposto e “Carico altri post…” in fondo; i post fissati dalla coach stanno sempre in cima.
- **B-04** Commenti con una risposta di un livello e “Mi piace” su post e commenti. Nuovi post e commenti arrivano in tempo reale.
- **B-05** Menzioni: scrivendo @ si apre l’elenco dei partecipanti filtrato mentre si digita. La menzione si mostra evidenziata, notifica la persona e su desktop compare nel riquadro “Ti hanno menzionato”. Massimo 10 menzioni per testo, solo verso utenti attivi.
- **B-06** Tutti gli utenti attivi possono pubblicare post. I post delle coach sono evidenziati con uno sfondo diverso e l’etichetta “Coach”. Solo le coach fissano un post in cima e lo tolgono. L’autore modifica ed elimina i propri post e commenti; le coach possono nascondere qualsiasi contenuto e correggerne i temi.
- **B-07** Eliminazioni logiche (`deleted_at`), così la moderazione resta tracciata.

## Chat

La chat ha tre tipi di conversazione: con la coach, private 1 a 1 tra partecipanti e di gruppo. Su desktop elenco e conversazione stanno affiancati.

| Tipo            | Chi la crea                                        | Chi scrive     |
| --------------- | -------------------------------------------------- | -------------- |
| Coach e cliente | Automatica all’attivazione, con la coach assegnata | Entrambi       |
| Privata 1 a 1   | Un partecipante, da “Nuova chat”                   | I due membri   |
| Gruppo          | La coach                                           | Tutti i membri |
| Annunci         | La coach                                           | Solo la coach  |

- **C-01** “Nuova chat” mostra la coach e i partecipanti del percorso con ricerca per nome; se la chat con quella persona esiste già si riapre quella (una sola chat diretta per coppia).
- **C-02** Le chat private le leggono solo i due membri: né le coach né l’admin possono aprirle.
- **C-03** Messaggi di testo fino a 2.000 caratteri, con un allegato opzionale (immagine o PDF fino a 10 MB) nel bucket privato `chat-attachments`, aperto con link firmati.
- **C-04** Messaggi in tempo reale; indicatore online e “sta scrivendo” senza scritture sul database; spunta “Letto”.
- **C-05** Badge dei non letti per conversazione e nel menu; elenco ordinato per ultimo messaggio; ricerca nelle chat.
- **C-06** Ogni membro può silenziare una conversazione e segnalarla alla coach.

## Notifiche

Le notifiche nascono da trigger nel database, compaiono nella campanella in tempo reale e, se l’utente le attiva, arrivano come notifiche push.

| Evento                             | Chi la riceve                                                         |
| ---------------------------------- | --------------------------------------------------------------------- |
| Nuovo messaggio in chat            | I membri della conversazione, tranne chi scrive e chi l’ha silenziata |
| Menzione in un post o commento     | La persona menzionata                                                 |
| Commento a un proprio post         | L’autore del post                                                     |
| Nuovo video in un modulo sbloccato | I clienti con quel modulo sbloccato                                   |
| Modulo sbloccato                   | Il cliente                                                            |

- **NT-01** Tutte le notifiche passano da un unico servizio applicativo, così email o altri canali si aggiungono senza toccare il resto.
- **NT-02** Push con Web Push (chiavi VAPID); su iPhone arrivano solo con l’app installata sulla schermata Home.
- **NT-03** Le notifiche contengono solo nome dell’app, tipo di evento e link, mai il testo dei messaggi privati.
- **NT-04** Le email di avviso sono escluse dalla 1.0.

## Area admin

L’area admin è desktop-first, con un menu laterale: Clienti, Team (solo admin), Video, Temi della bacheca, Bacheca, Chat, Impostazioni studio (solo admin). Admin e coach usano la stessa area; le voci e i dati cambiano in base al ruolo.

**Clienti**

- **A-01** Elenco con persona (avatar, nome, email), data di registrazione e attivazione, coach di riferimento, stato del percorso, moduli sbloccati (“3 di 4”) e avanzamento video in percentuale. Filtri per stato con conteggio, filtro per coach di riferimento e ricerca per nome o email. Tutte le coach vedono tutti i clienti.
- **A-02** “Invita cliente” crea il cliente (nome, cellulare, moduli da sbloccare) e porta all’invio su WhatsApp.
- **A-03** La scheda cliente ha un’intestazione con avatar, nome, chip di stato account e fase, data di inizio e “Scrivi in chat”, poi due tab: **Dettaglio** e **Moduli e avanzamento**.
- **A-04** Tab Dettaglio, colonna sinistra: “Dati del cliente” (nome, cognome, cellulare, email, data di nascita, con “Modifica”), “Storico del percorso” (invito, attivazione, cambi di fase, sblocchi, ognuno con data e autore) e “Nota interna sul pacchetto”, visibile solo alla coach.
- **A-05** Tab Dettaglio, colonna destra: “Coach di riferimento” (con “Cambia coach”, solo admin), “Account” (stato, data di attivazione, ultimo accesso, notifiche, “Disattiva account”), “Invito su WhatsApp” (ultimo invio, link usato il, “Invia nuovo link su WhatsApp”) e “Fase del percorso” (“Metti in pausa”, “Concludi percorso”; ogni cambio va nello storico).
- **A-06** Tab Moduli e avanzamento: moduli sbloccati, video visti e ultimo video guardato in tre riquadri; poi ogni modulo con interruttore Sbloccato/Bloccato, data di sblocco, avanzamento e avanzamento per sottomodulo. “Sblocca tutti” e moduli “Sempre incluso” (es. Benvenuto) senza interruttore.
- **A-07** Lo sblocco è manuale, in base a quanto il cliente ha pagato fuori dall’app: nella 1.0 non ci sono pagamenti online. Bloccare di nuovo un modulo nasconde i video ma non cancella l’avanzamento.

**Video**

- **A-08** Albero dei moduli e sottomoduli ordinabile con il trascinamento; tabella dei video del modulo con anteprima, stato (Pubblicato, Bozza), data e “Aperto da N clienti”.
- **A-09** Nuovo modulo: nome (40 caratteri), descrizione (200), “Sempre incluso” sì o no. Un modulo vuoto non si vede; uno con contenuti non si elimina finché non è vuoto.
- **A-10** “Aggiungi video”: si incolla il link di un video YouTube caricato come “Non in elenco”; titolo e anteprima si leggono in automatico. Campi: titolo, modulo, nota per i clienti (1.000 caratteri), pubblicazione subito o bozza. Anteprima di come lo vedranno i clienti.

**Temi della bacheca**

- **A-11** Elenco dei temi con colore, numero di post e stato; ordine con il trascinamento (è l’ordine dei filtri nell’app). Temi iniziali: Marketing e Vendite.
- **A-12** Nuovo tema: nome (30 caratteri) e colore da una palette di 6, con anteprima. Archiviare un tema lo toglie dalla scelta per i nuovi post; i post vecchi restano filtrabili.

**Team** (solo admin)

- **A-13** Elenco delle coach con nome, email, ruolo (Admin e coach, oppure Coach), numero di clienti di cui è coach di riferimento e stato (Attiva, Invito inviato, Disattivata), con il link ai loro clienti.
- **A-14** “Invita una coach”: nome, cellulare e ruolo, poi invio del link su WhatsApp come per i clienti. Alla registrazione la coach inserisce gli stessi dati del profilo (nome, cognome, foto, email, password).

### Impostazioni studio (solo admin)

- **A-15** “Impostazioni studio” ha il nome dell’app (massimo 30 caratteri) e il logo, facoltativo. Il nome compare nel menu dell’app, nel messaggio di invito su WhatsApp e sotto l’icona sul telefono.
- **A-16** Il logo è un’immagine PNG, JPEG o WebP di almeno 512 px (meglio 1024), ritagliata quadrata e salvata nel bucket pubblico `branding`. Se non c’è il logo, l’app mostra solo il nome, senza segnaposto. L’icona della PWA in quel caso usa l’iniziale del nome.
- **A-17** Il manifest della PWA e il titolo delle pagine si leggono dalle impostazioni, così cambiare nome o logo non richiede un nuovo deploy.

## Modello dati e sicurezza

Il cliente è una riga separata dall’account di login: esiste da quando la coach lo crea e si collega a un utente quando attiva l’account. Tutte le tabelle hanno chiavi `uuid`, `created_at` e Row Level Security attiva.

| Tabella                                             | Contenuto                                                                                                                                                                     |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                                          | Utente: nome, cognome, email, avatar, ruolo (admin, coach o client), stato, ultimo accesso                                                                                    |
| `clients`                                           | Cliente: cellulare, data di nascita, stato account, fase del percorso, coach di riferimento (coach\_id), data di pausa o conclusione, nota interna, collegamento a `profiles` |
| `client_events`                                     | Storico: invito, attivazione, cambio di fase, cambio di coach, sblocco o blocco modulo; data, autore o automatico                                                             |
| `client_invites`                                    | Link di invito monouso (solo hash), data di invio, scadenza, data di utilizzo, annullato                                                                                      |
| `modules`                                           | Modulo o sottomodulo (`parent_id`), titolo, descrizione, sempre incluso, posizione                                                                                            |
| `module_access`                                     | Moduli sbloccati per cliente, con data e autore                                                                                                                               |
| `videos`                                            | Modulo, titolo, id del video YouTube, stato (pubblicato o bozza), durata, nota, posizione, data di pubblicazione                                                              |
| `video_views`                                       | Cliente, video, prima apertura, ultima posizione, completato                                                                                                                  |
| `topics`                                            | Temi della bacheca: nome, colore, posizione, archiviato                                                                                                                       |
| `posts`, `post_topics`                              | Post (testo, fissato, modificato, eliminato) e i loro temi (da 1 a 3)                                                                                                         |
| `comments`, `reactions`                             | Commenti con una risposta di un livello; “Mi piace” su post e commenti                                                                                                        |
| `mentions`                                          | Persone menzionate in post e commenti                                                                                                                                         |
| `conversations`, `conversation_members`, `messages` | Chat: tipo (coach, diretta, gruppo, annunci), membri con ultimo letto e silenziato, messaggi con allegato                                                                     |
| `notifications`, `push_subscriptions`               | Notifiche per utente e sottoscrizioni Web Push                                                                                                                                |
| `app_settings`                                      | Una sola riga: nome dell’app e percorso del logo (vuoto se non caricato); la modifica solo l’admin                                                                            |

Storage: `avatars` (lettura per gli utenti loggati, scrittura solo nella propria cartella, 5 MB), `chat-attachments` (privato, link firmati, 10 MB). I video stanno su YouTube.

- **S-01** Funzioni `security definer` riusate dalle policy: `is_admin()`, `is_staff()` (admin o coach), `is_member(conversation_id)` e `has_module_access(module_id)`, che per un sottomodulo guarda il modulo genitore e, per un cliente In pausa o Concluso, solo i video pubblicati prima della data di pausa.
- **S-02** `modules`: i clienti leggono tutti i moduli (per mostrare il lucchetto); `videos` solo con `has_module_access`. Scrittura solo coach.
- **S-03** `clients`, `client_events`, `client_invites`, `module_access`: lettura e scrittura per tutto lo staff (`is_staff`), il cambio della coach di riferimento (`coach_id`) solo l’admin; il cliente solo le proprie righe in lettura, mai la nota interna (esposta da una vista separata per lo staff).
- **S-04** `posts`, `comments`, `reactions`, `mentions`: lettura per gli account attivi (per un cliente In pausa o Concluso solo fino alla data di pausa o conclusione); scrittura per i clienti In percorso e per lo staff, con `author_id = auth.uid()`; fissare un post e moderare solo lo staff.
- **S-05** `conversations`, `messages`: solo i membri, senza eccezioni per lo staff, quindi coach e admin non leggono le chat private tra partecipanti; invio con `sender_id = auth.uid()`. Le chat dirette si aprono con la funzione `start_direct_chat(user_id)`, che riusa quella esistente.
- **S-06** La chiave service role si usa solo lato server; ogni input è validato con Zod; dopo ogni migrazione si fanno girare i Security Advisor di Supabase.
- **S-07** Un account Disattivato non ottiene sessioni nuove e le policy lo escludono (controllo sullo stato in `profiles`).

## Requisiti non funzionali

L’app si usa soprattutto da desktop, ma deve funzionare bene anche da smartphone, ed è tutta in italiano.

- **NF-01** Layout responsive: menu laterale e più colonne da 1024 px in su; barra in basso e una colonna sotto 768 px. Area admin desktop-first.
- **NF-02** Installabile come PWA (manifest e icona), necessaria per le push su iPhone.
- **NF-03** Design system Feed del mockup (colori definitivi in arrivo); colori e font come variabili CSS, così cambiarli non tocca i componenti.
- **NF-04** Contrasto del testo almeno WCAG AA (4,5:1), aree cliccabili di almeno 44 px, tutto usabile da tastiera, etichette su campi e icone.
- **NF-05** Dati e server in UE (Supabase region Francoforte). Informativa privacy e consenso alla registrazione.
- **NF-06** Dimensionamento per circa 100 clienti attivi. Piano Free di Supabase per partire (200 connessioni in tempo reale, 1 GB di file); Pro (da 25 $/mese) consigliato in produzione per backup giornalieri e nessuna pausa del progetto.
- **NF-07** Pagine principali sotto i 2 secondi su una connessione 4G; bacheca e chat caricano a blocchi.
- **NF-08** Deploy automatico da GitHub su Netlify; anteprima per ogni pull request collegata a un progetto Supabase di sviluppo.

## Fasi di sviluppo e decisioni aperte

Lo sviluppo è diviso in cinque fasi, ognuna usabile appena finita e con una pull request da rivedere prima di passare alla successiva. I clienti veri entrano dalla fase 2. I prompt di sviluppo sono nel documento “App coaching online: fasi di sviluppo e prompt”.

| Fase                      | Contenuto                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Admin e clienti        | Repo, progetto Next.js, Supabase, design system, inviti WhatsApp, registrazione con profilo e foto, login, elenco e scheda cliente (tab Dettaglio), Team, Impostazioni studio, deploy su Netlify |
| 2. Video                  | Moduli e sottomoduli, video da YouTube, player e avanzamento, sblocco per cliente, tab Moduli e avanzamento                                                                                      |
| 3. Bacheca                | Post, temi, filtri, scroll infinito, commenti, Mi piace, menzioni, moderazione, campanella delle notifiche                                                                                       |
| 4. Chat                   | Chat con la coach, private 1 a 1, gruppi e annunci, allegati, non letti                                                                                                                          |
| 5. Notifiche e rifiniture | Campanella, push, PWA, Home completa, test end-to-end                                                                                                                                            |

**Decisioni**

Prese il 18 dicembre 2026:

- Video su YouTube, caricati come “Non in elenco”.
- Design system Feed per ora; i colori definitivi arrivano più avanti.
- All’inizio due coach con clienti condivisi; l’admin sceglie la coach di riferimento.
- In bacheca scrivono tutti; i post delle coach sono evidenziati e solo le coach fissano i post.
- Le coach non leggono le chat private tra partecipanti.
- In pausa o Concluso: video sbloccati fino a quel momento e bacheca fino alla data di pausa o conclusione.
- Nessuna fase Onboarding.
- Pagamenti fuori dall’app con sblocco manuale; Stripe eventualmente in futuro.
- Temi iniziali della bacheca: Marketing e Vendite.
- Codice nel repo GitHub mgondolini/coachframe, backend nell’organizzazione Supabase di Monica.

Ancora aperte:

- Nome dell’app.
- Colori definitivi del design system.
- Chat di un cliente In pausa o Concluso (oggi: resta aperta quella con la coach, le altre in sola lettura).
- Collegamento del sito Netlify al repo.
