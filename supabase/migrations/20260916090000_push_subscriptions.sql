-- Dispositivos autorizados por cada integrante para recibir Web Push.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions(user_id);

create trigger push_subscriptions_set_updated_at
before update on public.push_subscriptions
for each row execute function private.set_updated_at();

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_own_read on public.push_subscriptions
for select to authenticated using (user_id = auth.uid());

create policy push_subscriptions_own_insert on public.push_subscriptions
for insert to authenticated with check (
  user_id = auth.uid() and business_id = private.current_business_id()
);

create policy push_subscriptions_own_update on public.push_subscriptions
for update to authenticated using (user_id = auth.uid())
with check (user_id = auth.uid() and business_id = private.current_business_id());

create policy push_subscriptions_own_delete on public.push_subscriptions
for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;

