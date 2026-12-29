-- Tema WellUp: nome predefinito dello studio. Cambia la riga solo se ha ancora il nome di
-- partenza; un nome scelto nelle Impostazioni resta com'è.
alter table public.app_settings alter column app_name set default 'WellUp';

update public.app_settings set app_name = 'WellUp' where app_name = 'Coachframe';
