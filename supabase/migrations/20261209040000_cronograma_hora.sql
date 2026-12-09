-- Horário do evento (cerimônia), mostrado na capa do PDF do cronograma.
alter table public.cronogramas add column if not exists hora time;
