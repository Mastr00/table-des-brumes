create table public.brumes_campaigns (
 id uuid primary key, title text not null check(length(title) between 1 and 80),
 owner_id uuid not null references auth.users(id) on delete cascade,
 user_ids uuid[] not null, version bigint not null default 1, state jsonb not null,
 updated_at timestamptz not null default now()
);
create index brumes_campaigns_members on public.brumes_campaigns using gin(user_ids);
create index brumes_campaigns_owner on public.brumes_campaigns(owner_id);
create table public.brumes_events (
 seq bigint generated always as identity primary key,
 campaign_id uuid not null references public.brumes_campaigns(id) on delete cascade,
 event_id uuid not null, event jsonb not null, unique(campaign_id,event_id)
);
create index brumes_events_history on public.brumes_events(campaign_id, seq desc);
alter table public.brumes_campaigns enable row level security;
alter table public.brumes_events enable row level security;
revoke all on public.brumes_campaigns, public.brumes_events from public, anon, authenticated;
grant select,insert,update,delete on public.brumes_campaigns,public.brumes_events to service_role;
grant usage,select on sequence public.brumes_events_seq_seq to service_role;
create function public.brumes_store_events() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' or new.state->'game'->'log' is distinct from old.state->'game'->'log' then
 insert into public.brumes_events(campaign_id,event_id,event)
 select new.id,(e->>'id')::uuid,e from jsonb_array_elements(new.state->'game'->'log') e
 on conflict (campaign_id,event_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function public.brumes_store_events() from public,anon,authenticated;
create trigger brumes_event_archive after insert or update on public.brumes_campaigns for each row execute function public.brumes_store_events();