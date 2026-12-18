-- Keep the founder's budget private; the public catalog contains only public prices and availability.
create function saw_admin.catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('starter_inr',starter_inr,'creator_inr',creator_inr,'pro_inr',pro_inr,
 'trial_hours',24,'payments_enabled',false,'credits_configured',false,'premium_available',false)
 from saw_admin.platform_config where id=1
$$;
revoke execute on function saw_admin.catalog() from public,anon,authenticated;
grant execute on function saw_admin.catalog() to anon,authenticated;
revoke execute on function saw_admin.public_config() from anon,authenticated;
create or replace function public.saw_public_config() returns jsonb language sql stable security invoker set search_path='' as $$ select saw_admin.catalog() $$;
