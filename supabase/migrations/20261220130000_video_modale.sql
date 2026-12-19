-- Modale "Aggiungi video" / "Modifica video" (A-08…A-10).
-- videos: titolo e canale originali di YouTube, anteprima, nota in formato ricco (JSON di
-- Tiptap), titolo fino a 120 caratteri, ultima modifica con autore.

alter table public.videos
  add column youtube_title text not null default ''
    check (char_length(youtube_title) <= 300),
  add column youtube_channel text not null default ''
    check (char_length(youtube_channel) <= 200),
  add column thumbnail_url text
    check (thumbnail_url ~ '^https://i\.ytimg\.com/[A-Za-z0-9_./-]+$'),
  add column updated_by uuid references public.profiles (id) on delete set null
    default auth.uid(),
  add column updated_at timestamptz not null default now();

comment on column public.videos.youtube_title is 'Titolo originale su YouTube, letto da oEmbed.';
comment on column public.videos.youtube_channel is 'Canale YouTube, letto da oEmbed.';
comment on column public.videos.thumbnail_url is 'Anteprima indicata da oEmbed (i.ytimg.com).';

create index videos_updated_by_idx on public.videos (updated_by);

alter table public.videos drop constraint videos_title_check;
alter table public.videos add constraint videos_title_check
  check (char_length(btrim(title)) between 1 and 120);

-- Nota: da testo semplice a documento Tiptap. Ogni riga diventa un paragrafo.
alter table public.videos add column note_doc jsonb;
update public.videos v
set note_doc = (
  select jsonb_build_object(
    'type', 'doc',
    'content', jsonb_agg(
      case
        when l.line = '' then jsonb_build_object('type', 'paragraph')
        else jsonb_build_object(
          'type', 'paragraph',
          'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', l.line))
        )
      end
      order by l.n
    )
  )
  from regexp_split_to_table(v.note, E'\\r?\\n') with ordinality as l(line, n)
)
where btrim(v.note) <> '';
alter table public.videos drop column note;
alter table public.videos rename column note_doc to note;
-- La forma esatta la controlla il server (schema Zod): qui solo tipo e dimensione.
alter table public.videos add constraint videos_note_check
  check (
    note is null
    or (jsonb_typeof(note) = 'object' and note ->> 'type' = 'doc' and octet_length(note::text) <= 20000)
  );

comment on column public.videos.note is
  'Nota per i clienti: documento Tiptap (paragrafi, titoli, elenchi, grassetto, corsivo, barrato, link).';

-- Ultima modifica: solo i campi che la coach cambia dalla modale. Non contano l'ordine
-- (trascinamento) e la durata letta dal player.
create function private.set_video_updated()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

revoke all on function private.set_video_updated() from public;

create trigger videos_set_updated
before update of module_id, title, youtube_id, youtube_title, youtube_channel, thumbnail_url,
  note, status
on public.videos
for each row execute function private.set_video_updated();

-- Video spostato in un altro modulo: va in fondo al nuovo elenco.
create trigger videos_move_to_end
before update of module_id on public.videos
for each row
when (old.module_id is distinct from new.module_id)
execute function private.set_next_position();
