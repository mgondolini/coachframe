# 0002. Video su YouTube "Non in elenco"

- **Stato**: accettata
- **Data**: 2026-12-18

## Contesto

Il percorso di coaching è fatto in buona parte di video: lezioni dei moduli e registrazioni. I
clienti li guardano da computer e da telefono, anche con connessioni lente. Ospitare video in
proprio significa occuparsi di storage, banda, transcodifica in più risoluzioni e di un player,
con costi che crescono a ogni visualizzazione.

## Decisione

I video si caricano su **YouTube come "Non in elenco"**. L'app salva solo l'ID del video e lo
mostra con il player incorporato, usando il dominio `youtube-nocookie.com`. Nell'app si incolla il
link del video e l'app ne ricava l'ID.

## Conseguenze

- **Nessun costo** di storage o banda per i video, e qualità adattiva gratis.
- **Un video "Non in elenco" non è privato**: chiunque abbia il link può vederlo. L'app controlla
  chi vede la pagina, ma non può impedire che un link venga condiviso. Va bene per i contenuti del
  percorso. Non va usato per contenuti riservati di un singolo cliente.
- Le statistiche di visione stanno su YouTube. Se servono dati come "il cliente ha visto il
  video", l'app li registra da sé (per esempio con un tasto "Fatto").
- Dipendiamo dalle regole di YouTube: un video rimosso o bloccato sparisce anche dall'app. Conviene
  tenere una copia originale dei file.
- Il player incorporato carica script di Google. La privacy policy deve citarlo, e
  `youtube-nocookie.com` riduce i cookie fino alla riproduzione.

## Alternative scartate

- **Supabase Storage**: costi di banda e nessuna transcodifica. Un file da 1 GB è pesante da
  vedere da telefono.
- **Vimeo, Mux, Bunny Stream**: più controllo, cioè video davvero privati e restrizione per
  dominio, ma a pagamento. Da riconsiderare se servono video riservati.
