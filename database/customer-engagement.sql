-- Private, verified-account referral attribution and support notifications.
create table saw_admin.referral_codes(
 user_id uuid primary key references auth.users(id) on delete cascade,
 code text not null unique check(code ~ '^[A-F0-9]{12}$'),
 created_at timestamptz not null default now()
);
create table saw_admin.referrals(
 referred_user_id uuid primary key references auth.users(id) on delete cascade,
 referrer_user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 check(referred_user_id<>referrer_user_id)
);
create index saw_referrals_referrer on saw_admin.referrals(referrer_user_id);
create table saw_admin.notifications(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 120),
 ticket_id uuid references saw_admin.tickets(id) on delete cascade,
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index saw_notifications_owner_created on saw_admin.notifications(user_id,created_at desc);
alter table saw_admin.referral_codes enable row level security;
alter table saw_admin.referrals enable row level security;
alter table saw_admin.notifications enable row level security;
revoke all on saw_admin.referral_codes,saw_admin.referrals,saw_admin.notifications from public,anon,authenticated;

create function saw_admin.support_notice() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.reply is distinct from old.reply or new.status is distinct from old.status then
  insert into saw_admin.notifications(user_id,title,ticket_id) values(new.user_id,case when new.status='closed' then 'Support ticket closed — view response' else 'Your support ticket has a new response' end,new.id);
 end if;
 return new;
end
$$;
revoke execute on function saw_admin.support_notice() from public,anon,authenticated;
create trigger saw_support_notice after update of reply,status on saw_admin.tickets for each row execute function saw_admin.support_notice();

create function saw_admin.engagement(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); referral_code text; referrer uuid; result jsonb; retry integer;
begin
 if saw_admin.current_role() is null then raise exception 'Verified account required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>1000 then raise exception 'Invalid request'; end if;
 case p_action
 when 'referral' then
   select code into referral_code from saw_admin.referral_codes where user_id=actor;
   if referral_code is null then
     for retry in 1..5 loop
       begin
         insert into saw_admin.referral_codes(user_id,code) values(actor,upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))) on conflict(user_id) do nothing;
         select code into referral_code from saw_admin.referral_codes where user_id=actor;
         exit when referral_code is not null;
       exception when unique_violation then null;
       end;
     end loop;
   end if;
   if referral_code is null then raise exception 'Could not create referral code'; end if;
   result:=jsonb_build_object('code',referral_code,'verified_referrals',(select count(*) from saw_admin.referrals where referrer_user_id=actor),'already_applied',exists(select 1 from saw_admin.referrals where referred_user_id=actor),'eligible',exists(select 1 from auth.users u where u.id=actor and u.created_at>=now()-interval '7 days'));
 when 'apply_referral' then
   if not exists(select 1 from auth.users u where u.id=actor and u.created_at>=now()-interval '7 days') then raise exception 'Referral attribution is available for seven days after registration'; end if;
   referral_code:=upper(trim(p_payload->>'code'));
   if referral_code is null or referral_code !~ '^[A-F0-9]{12}$' then raise exception 'Invalid referral code'; end if;
   select c.user_id into referrer from saw_admin.referral_codes c join auth.users u on u.id=c.user_id where c.code=referral_code and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now());
   if referrer is null or referrer=actor then raise exception 'Invalid referral code'; end if;
   insert into saw_admin.referrals(referred_user_id,referrer_user_id) values(actor,referrer) on conflict(referred_user_id) do nothing;
   if not found then raise exception 'A referral was already applied'; end if;
   result:=jsonb_build_object('ok',true);
 when 'notifications' then
   select jsonb_build_object('unread',(select count(*) from saw_admin.notifications where user_id=actor and read_at is null),'items',coalesce((select jsonb_agg(to_jsonb(n)) from (select id,title,ticket_id,created_at,read_at from saw_admin.notifications where user_id=actor order by created_at desc limit 50)n),'[]'::jsonb)) into result;
 when 'mark_read' then
   update saw_admin.notifications set read_at=coalesce(read_at,now()) where user_id=actor and id=(p_payload->>'id')::uuid;
   result:=jsonb_build_object('ok',true);
 when 'mark_all_read' then
   update saw_admin.notifications set read_at=now() where user_id=actor and read_at is null;
   result:=jsonb_build_object('ok',true);
 else raise exception 'Unknown action';
 end case;
 return result;
end
$$;
revoke execute on function saw_admin.engagement(text,jsonb) from public,anon,authenticated;
grant execute on function saw_admin.engagement(text,jsonb) to authenticated;
create function public.saw_engagement(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select saw_admin.engagement(p_action,p_payload) $$;
revoke execute on function public.saw_engagement(text,jsonb) from public,anon,authenticated;
grant execute on function public.saw_engagement(text,jsonb) to authenticated;
