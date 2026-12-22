-- Video di benvenuto: la pagina Video lo propone a chi non ha ancora aperto nessun video.
-- Ne vale uno solo: segnarne uno nuovo toglie il segno al precedente.

alter table public.videos add column is_welcome boolean not null default false;

comment on column public.videos.is_welcome is
  'Video di benvenuto: proposto nella pagina Video a chi non ha ancora aperto nessun video.';

create unique index videos_single_welcome_idx on public.videos ((true)) where is_welcome;

create function private.keep_single_welcome_video()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.is_welcome then
    update public.videos set is_welcome = false where is_welcome and id <> new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.keep_single_welcome_video() from public;

create trigger videos_single_welcome
before insert or update of is_welcome on public.videos
for each row
when (new.is_welcome)
execute function private.keep_single_welcome_video();
