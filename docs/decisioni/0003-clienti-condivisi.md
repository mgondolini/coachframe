# 0003. Clienti condivisi tra tutte le coach

- **Stato**: accettata
- **Data**: 2026-12-18

## Contesto

All'avvio ci sono due coach, una delle quali è la titolare (admin). Lavorano insieme sugli stessi
clienti: si sostituiscono a vicenda, rispondono in chat a chiunque scriva e seguono il percorso di
tutti. Serve comunque sapere chi è la persona di riferimento di ogni cliente, per gli avvisi e
per la responsabilità del percorso.

## Decisione

- **Tutte le coach vedono e gestiscono tutti i clienti.** Nelle policy RLS il permesso dipende dal
  ruolo (`coach` o `admin`), non dall'assegnazione.
- **Ogni cliente ha una coach di riferimento**, scelta dall'admin. È un'informazione: serve per
  filtri ("i miei clienti"), avvisi e notifiche, non per i permessi.
- Solo l'admin sceglie e cambia la coach di riferimento.
- Un cliente vede solo i propri dati.

## Conseguenze

- Le policy restano semplici: "sei coach o admin" invece di "sei la coach di questo cliente".
- Nessuna riservatezza tra coach: una coach vede le note e le chat dei clienti seguiti dall'altra.
  Va detto alle coach e ai clienti.
- Le notifiche, come i messaggi nuovi, vanno di default alla coach di riferimento, ma chiunque può
  rispondere.
- Se in futuro le coach diventano molte o lavorano in team separati, servirà una nuova decisione:
  permessi per assegnazione o per team. Il campo "coach di riferimento" c'è già e potrà fare da
  base.

## Alternative scartate

- **Ogni coach vede solo i suoi clienti**: complica le sostituzioni e la chat condivisa, e non
  serve con due coach che lavorano insieme.
- **Team di coach**: un'entità in più (team, appartenenze) senza un'esigenza reale oggi.
