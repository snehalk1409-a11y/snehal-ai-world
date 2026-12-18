-- Deployment template: replace both VERIFIED_FOUNDER placeholders privately with the confirmed founder account. Actual production migration was applied via Supabase; never commit personal account IDs or email. No payment or AI provider is activated.
begin;
create schema saw_admin;
revoke all on schema saw_admin from public, anon, authenticated;
grant usage on schema saw_admin to authenticated, anon;

create table saw_admin.staff_roles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check (role='support'),
 assigned_at timestamptz not null default now()
);
create table saw_admin.platform_config (
 id integer primary key check(id=1),
 starter_inr integer not null default 100 check(starter_inr between 1 and 10000),
 creator_inr integer not null default 299 check(creator_inr between 1 and 10000),
 pro_inr integer not null default 499 check(pro_inr between 1 and 10000),
 monthly_limit_inr integer not null default 1000 check(monthly_limit_inr between 0 and 1000),
 premium_paused boolean not null default true,
 updated_at timestamptz not null default now(),
 check(starter_inr <= creator_inr and creator_inr <= pro_inr)
);
insert into saw_admin.platform_config(id) values(1);
create table saw_admin.audit_events (
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 action text not null,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table saw_admin.manual_ledger (
 id bigint generated always as identity primary key,
 actor uuid not null references auth.users(id),
 kind text not null check(kind in ('income','expense')),
 amount_paise integer not null check(amount_paise between 1 and 100000000),
 note text not null check(char_length(note) between 3 and 160),
 occurred_on date not null,
 created_at timestamptz not null default now()
);
create table saw_admin.tickets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check(char_length(subject) between 3 and 100),
 message text not null check(char_length(message) between 3 and 2000),
 status text not null default 'open' check(status in('open','closed')),
 reply text check(char_length(reply)<=2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index saw_tickets_owner_created on saw_admin.tickets(user_id,created_at desc);
create index saw_tickets_status_created on saw_admin.tickets(status,created_at desc);
create index saw_ledger_occurred on saw_admin.manual_ledger(occurred_on desc);
create index saw_audit_created on saw_admin.audit_events(created_at desc);
alter table saw_admin.staff_roles enable row level security;
alter table saw_admin.platform_config enable row level security;
alter table saw_admin.audit_events enable row level security;
alter table saw_admin.manual_ledger enable row level security;
alter table saw_admin.tickets enable row level security;
revoke all on all tables in schema saw_admin from public, anon, authenticated;
revoke all on all sequences in schema saw_admin from public, anon, authenticated;

-- Server-side live identity check; never trust browser user_metadata or email alone.
create function saw_admin.current_role() returns text language sql stable security definer set search_path='' as $$
 select case
 when u.id='__VERIFIED_FOUNDER_UUID__'::uuid and lower(u.email)='__VERIFIED_FOUNDER_EMAIL__' and u.raw_app_meta_data->>'founder_access'='true' then 'founder'
 else coalesce((select r.role from saw_admin.staff_roles r where r.user_id=u.id),'customer') end
 from auth.users u
 where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and exists(select 1 from auth.sessions s where s.user_id=u.id and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
$$;
create function saw_admin.is_mfa() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
   select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and s.aal::text='aal2' and (s.not_after is null or s.not_after>now())
 )
$$;
create function saw_admin.access_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('role',coalesce(saw_admin.current_role(),'guest'),'mfa',saw_admin.is_mfa())
$$;
create function saw_admin.public_config() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('starter_inr',starter_inr,'creator_inr',creator_inr,'pro_inr',pro_inr,
 'monthly_limit_inr',monthly_limit_inr,'premium_paused',premium_paused,'trial_hours',24,'payments_enabled',false,'credits_configured',false) from saw_admin.platform_config where id=1
$$;

create function saw_admin.console(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r text := saw_admin.current_role();
 actor_id uuid := auth.uid();
 result jsonb;
 target uuid;
 n integer;
 note_text text;
begin
 if r is null or r not in ('founder','support') or not saw_admin.is_mfa() then raise exception 'Admin role and verified MFA required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>12000 then raise exception 'Invalid request'; end if;
 -- support role cannot access finances, customer list, settings, role assignments or audit.
 if r<>'founder' and p_action not in('overview','tickets','reply_ticket') then raise exception 'Founder role required' using errcode='42501'; end if;
 case p_action
 when 'overview' then
 select jsonb_build_object(
 'total_users',(select count(*) from auth.users u where u.deleted_at is null),
 'verified_users',(select count(*) from auth.users u where u.email_confirmed_at is not null and u.deleted_at is null),
 'active_30d',(select count(*) from auth.users u where u.last_sign_in_at>now()-interval '30 days' and u.deleted_at is null),
 'new_30d',(select count(*) from auth.users u where u.created_at>now()-interval '30 days' and u.deleted_at is null),
 'previous_30d',(select count(*) from auth.users u where u.created_at>now()-interval '60 days' and u.created_at<=now()-interval '30 days' and u.deleted_at is null),
 'projects',(select count(*) from public.projects),
 'studio_drafts',(select count(*) from public.talking_studio_projects where kind='draft'),
 'studio_exports',(select count(*) from public.talking_studio_projects where kind='export'),
 'video_projects',(select count(*) from public.video_projects),
 'open_tickets',(select count(*) from saw_admin.tickets where status='open'),
 'verified_trials',(select count(*) from auth.users u where u.email_confirmed_at is not null and u.deleted_at is null and u.created_at>now()-interval '24 hours' and coalesce(u.raw_app_meta_data->>'founder_access','false')<>'true')
 ) into result;
 when 'customers' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
  select u.id,u.email,u.email_confirmed_at is not null as verified,u.created_at,u.last_sign_in_at,
   coalesce(p.display_name,'') display_name,
   case when u.id='__VERIFIED_FOUNDER_UUID__'::uuid then 'founder' else coalesce(sr.role,'customer') end as role,
   (select count(*) from public.talking_studio_projects d where d.user_id=u.id and d.kind='export') as saved_exports
  from auth.users u left join public.profiles p on p.id=u.id left join saw_admin.staff_roles sr on sr.user_id=u.id
  where u.deleted_at is null order by u.created_at desc limit 100
 ) x;
 when 'settings' then result := saw_admin.public_config();
 when 'save_settings' then
 update saw_admin.platform_config set starter_inr=(p_payload->>'starter_inr')::int,creator_inr=(p_payload->>'creator_inr')::int,pro_inr=(p_payload->>'pro_inr')::int,monthly_limit_inr=(p_payload->>'monthly_limit_inr')::int,
 premium_paused=(p_payload->>'premium_paused')::boolean,updated_at=now() where id=1;
 result := saw_admin.public_config();
 insert into saw_admin.audit_events(actor,action,details) values(actor_id,p_action,result);
 when 'ledger' then
 select jsonb_build_object(
 'income_paise',coalesce(sum(amount_paise) filter(where kind='income'),0),
 'expense_paise',coalesce(sum(amount_paise) filter(where kind='expense'),0),
 'month',to_char(now() at time zone 'Asia/Kolkata','YYYY-MM'),
 'entries',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select id,kind,amount_paise,note,occurred_on,created_at from saw_admin.manual_ledger order by occurred_on desc,id desc limit 100)x)
 ) into result from saw_admin.manual_ledger where occurred_on>=date_trunc('month',now() at time zone 'Asia/Kolkata')::date and occurred_on<(date_trunc('month',now() at time zone 'Asia/Kolkata')+interval '1 month')::date;
 when 'record_ledger' then
 insert into saw_admin.manual_ledger(actor,kind,amount_paise,note,occurred_on)
 values(actor_id,p_payload->>'kind',(p_payload->>'amount_paise')::int,trim(p_payload->>'note'),(p_payload->>'occurred_on')::date);
 insert into saw_admin.audit_events(actor,action,details) values(actor_id,p_action,jsonb_build_object('kind',p_payload->>'kind','amount_paise',(p_payload->>'amount_paise')::int));
 result := jsonb_build_object('ok',true);
 when 'tickets' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
  select t.id,t.subject,t.message,t.status,t.reply,t.created_at,t.updated_at,u.email from saw_admin.tickets t join auth.users u on u.id=t.user_id order by t.status='open' desc,t.updated_at desc limit 100
 )x;
 when 'reply_ticket' then
 target := (p_payload->>'id')::uuid;
 note_text := trim(p_payload->>'reply');
 if note_text is null or char_length(note_text)<3 or char_length(note_text)>2000 then raise exception 'Reply must contain 3–2000 characters'; end if;
 update saw_admin.tickets set reply=note_text,status=case when (p_payload->>'close')::boolean then 'closed' else 'open' end,updated_at=now() where id=target;
 get diagnostics n=row_count; if n<>1 then raise exception 'Ticket not found'; end if;
 insert into saw_admin.audit_events(actor,action,details) values(actor_id,p_action,jsonb_build_object('ticket_id',target,'closed',coalesce((p_payload->>'close')::boolean,false)));
 result := jsonb_build_object('ok',true);
 when 'audit' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,actor,action,details,created_at from saw_admin.audit_events order by id desc limit 100)x;
 when 'set_support_role' then
 target := (p_payload->>'user_id')::uuid;
 if target=actor_id or target='__VERIFIED_FOUNDER_UUID__'::uuid then raise exception 'Founder role is protected'; end if;
 if not exists(select 1 from auth.users u where u.id=target and u.email_confirmed_at is not null and u.deleted_at is null) then raise exception 'Verified customer required'; end if;
 if p_payload->>'role'='support' then insert into saw_admin.staff_roles(user_id,role) values(target,'support') on conflict(user_id) do update set role='support',assigned_at=now();
 elsif p_payload->>'role'='customer' then delete from saw_admin.staff_roles where user_id=target;
 else raise exception 'Unsupported role'; end if;
 insert into saw_admin.audit_events(actor,action,details) values(actor_id,p_action,jsonb_build_object('user_id',target,'role',p_payload->>'role'));
 result := jsonb_build_object('ok',true);
 else raise exception 'Unknown admin action';
 end case;
 return result;
end
$$;
create function saw_admin.customer_support(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; actor_id uuid:=auth.uid();
begin
 if saw_admin.current_role() is null then raise exception 'Verified account required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>10000 then raise exception 'Invalid request'; end if;
 if p_action='list' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,subject,message,status,reply,created_at,updated_at from saw_admin.tickets where user_id=actor_id order by updated_at desc limit 50)x;
 elsif p_action='create' then
 perform pg_advisory_xact_lock(hashtextextended(actor_id::text,0));
 if (select count(*) from saw_admin.tickets where user_id=actor_id and created_at>now()-interval '1 day')>=5 then raise exception 'Maximum five tickets per day'; end if;
 insert into saw_admin.tickets(user_id,subject,message) values(actor_id,trim(p_payload->>'subject'),trim(p_payload->>'message'));
 result:=jsonb_build_object('ok',true);
 else raise exception 'Unknown support action'; end if;
 return result;
end
$$;

-- Expose only thin invoker RPC wrappers; privileged bodies stay in the private schema.
revoke execute on all functions in schema saw_admin from public, anon, authenticated;
grant execute on function saw_admin.access_status(),saw_admin.console(text,jsonb),saw_admin.customer_support(text,jsonb) to authenticated;
grant execute on function saw_admin.public_config() to anon,authenticated;
create function public.saw_admin_access() returns jsonb language sql security invoker set search_path='' as $$ select saw_admin.access_status() $$;
create function public.saw_admin_console(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select saw_admin.console(p_action,p_payload) $$;
create function public.saw_customer_support(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select saw_admin.customer_support(p_action,p_payload) $$;
create function public.saw_public_config() returns jsonb language sql stable security invoker set search_path='' as $$ select saw_admin.public_config() $$;
revoke execute on function public.saw_admin_access(), public.saw_admin_console(text,jsonb), public.saw_customer_support(text,jsonb), public.saw_public_config() from public,anon,authenticated;
grant execute on function public.saw_admin_access(), public.saw_admin_console(text,jsonb),public.saw_customer_support(text,jsonb) to authenticated;
grant execute on function public.saw_public_config() to anon,authenticated;
commit;
