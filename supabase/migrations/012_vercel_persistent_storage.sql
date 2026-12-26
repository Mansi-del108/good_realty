create table if not exists public.good_realty_app_state (
  id text primary key check (id = 'primary'),
  state jsonb not null,
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);

alter table public.good_realty_app_state enable row level security;
revoke all on public.good_realty_app_state from anon, authenticated;
grant select, insert, update on public.good_realty_app_state to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'good-realty-media',
  'good-realty-media',
  false,
  26214400,
  array['image/jpeg', 'image/png', 'application/pdf', 'video/mp4']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
