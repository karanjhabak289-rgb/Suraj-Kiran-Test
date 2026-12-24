-- Coupon redemption and reward management foundation.
-- Apply only after review in the dedicated Supabase project.
-- Minimal admin authorization foundation for the isolated coupon test project.
-- Production already has these objects; this migration is intended for the empty test project.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid()) and au.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
alter table public.admin_users enable row level security;
grant select on public.admin_users to authenticated;
drop policy if exists "Admins read admin roster" on public.admin_users;
create policy "Admins read admin roster" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.coupon_import_batches (
  id uuid primary key default gen_random_uuid(),
  source_filename text not null,
  imported_by uuid not null references auth.users(id),
  total_codes integer not null default 0 check (total_codes >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.coupon_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  whatsapp_number text not null,
  upi_id text not null,
  user_type text not null check (user_type in ('customer','retailer','distributor')),
  firm_name text,
  updated_at timestamptz not null default now(),
  constraint coupon_profile_firm_required check (
    (user_type = 'customer' and coalesce(trim(firm_name),'') = '')
    or (user_type in ('retailer','distributor') and length(trim(coalesce(firm_name,''))) >= 2)
  )
);
create unique index if not exists coupon_profiles_whatsapp_unique
  on public.coupon_profiles (regexp_replace(whatsapp_number, '[^0-9]', '', 'g'));

create table if not exists public.coupon_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  reward_amount numeric(10,2) not null check (reward_amount > 0),
  batch_id uuid references public.coupon_import_batches(id) on delete set null,
  status text not null default 'available' check (status in ('available','redeemed')),
  redeemed_by uuid references auth.users(id),
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint coupon_code_uppercase check (code = upper(trim(code)) and length(code) between 4 and 64)
);
create index if not exists coupon_codes_status_idx on public.coupon_codes(status);

create table if not exists public.coupon_reward_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  full_name text not null,
  whatsapp_number text not null,
  upi_id text not null,
  user_type text not null check (user_type in ('customer','retailer','distributor')),
  firm_name text,
  total_amount numeric(10,2) not null check (total_amount > 0),
  coupon_count integer not null check (coupon_count > 0),
  status text not null default 'validation_pass'
    check (status in ('validation_pass','admin_pass','reward_delivered')),
  transaction_reference text,
  proof_path text,
  admin_note text,
  admin_approved_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupon_reward_firm_required check (
    (user_type = 'customer' and coalesce(trim(firm_name),'') = '')
    or (user_type in ('retailer','distributor') and length(trim(coalesce(firm_name,''))) >= 2)
  ),
  constraint coupon_reward_delivery_proof_required check (
    status <> 'reward_delivered'
    or (nullif(trim(transaction_reference),'') is not null and nullif(trim(proof_path),'') is not null and delivered_at is not null)
  )
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null unique references public.coupon_codes(id),
  user_id uuid not null references auth.users(id),
  reward_claim_id uuid references public.coupon_reward_claims(id),
  reward_amount numeric(10,2) not null check (reward_amount > 0),
  redeemed_at timestamptz not null default now()
);
create index if not exists coupon_redemptions_user_pending_idx
  on public.coupon_redemptions(user_id, reward_claim_id);

alter table public.coupon_import_batches enable row level security;
alter table public.coupon_profiles enable row level security;
alter table public.coupon_codes enable row level security;
alter table public.coupon_reward_claims enable row level security;
alter table public.coupon_redemptions enable row level security;

grant select, insert on public.coupon_import_batches to authenticated;
grant select, insert, update on public.coupon_codes to authenticated;
grant select, insert, update on public.coupon_profiles to authenticated;
grant select on public.coupon_redemptions to authenticated;
grant select, update on public.coupon_reward_claims to authenticated;

drop policy if exists "Coupon admins manage import batches" on public.coupon_import_batches;
create policy "Coupon admins manage import batches" on public.coupon_import_batches
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Coupon admins manage codes" on public.coupon_codes;
create policy "Coupon admins manage codes" on public.coupon_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users read own coupon profile" on public.coupon_profiles;
create policy "Users read own coupon profile" on public.coupon_profiles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Users update own coupon profile" on public.coupon_profiles;
create policy "Users update own coupon profile" on public.coupon_profiles
  for update to authenticated using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Users insert own coupon profile" on public.coupon_profiles;
create policy "Users insert own coupon profile" on public.coupon_profiles
  for insert to authenticated with check (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Users read own coupon redemptions" on public.coupon_redemptions;
create policy "Users read own coupon redemptions" on public.coupon_redemptions
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Users read own reward claims" on public.coupon_reward_claims;
create policy "Users read own reward claims" on public.coupon_reward_claims
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Coupon admins update reward claims" on public.coupon_reward_claims;
create policy "Coupon admins update reward claims" on public.coupon_reward_claims
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.redeem_coupon(
  p_code text,
  p_full_name text,
  p_whatsapp_number text,
  p_upi_id text,
  p_user_type text,
  p_firm_name text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email_confirmed_at timestamptz;
  v_coupon public.coupon_codes%rowtype;
  v_code text := upper(regexp_replace(coalesce(p_code,''), '[[:space:]]+', '', 'g'));
  v_type text := lower(trim(coalesce(p_user_type,'')));
  v_phone text := regexp_replace(coalesce(p_whatsapp_number,''), '[^0-9]', '', 'g');
begin
  if v_user_id is null then raise exception 'Please verify your email before redeeming coupons.'; end if;
  select email_confirmed_at into v_email_confirmed_at from auth.users where id = v_user_id;
  if v_email_confirmed_at is null then raise exception 'Please verify your email before redeeming coupons.'; end if;
  if length(trim(coalesce(p_full_name,''))) < 2 then raise exception 'Enter your full name.'; end if;
  if length(v_phone) < 10 or length(v_phone) > 15 then raise exception 'Enter a valid WhatsApp number.'; end if;
  if trim(coalesce(p_upi_id,'')) !~* '^[a-z0-9._-]+@[a-z0-9.-]+$' then raise exception 'Enter a valid UPI ID.'; end if;
  if v_type not in ('customer','retailer','distributor') then raise exception 'Select customer, retailer or distributor.'; end if;
  if v_type in ('retailer','distributor') and length(trim(coalesce(p_firm_name,''))) < 2 then
    raise exception 'Enter your firm name.';
  end if;

  insert into public.coupon_profiles(user_id,full_name,whatsapp_number,upi_id,user_type,firm_name,updated_at)
  values(v_user_id,trim(p_full_name),v_phone,lower(trim(p_upi_id)),v_type,
    case when v_type='customer' then null else trim(p_firm_name) end,now())
  on conflict(user_id) do update set full_name=excluded.full_name, whatsapp_number=excluded.whatsapp_number,
    upi_id=excluded.upi_id, user_type=excluded.user_type, firm_name=excluded.firm_name, updated_at=now();

  select * into v_coupon from public.coupon_codes where code=v_code for update;
  if not found then return jsonb_build_object('valid',false,'reason','invalid'); end if;
  if v_coupon.status <> 'available' then return jsonb_build_object('valid',false,'reason','used'); end if;

  update public.coupon_codes set status='redeemed', redeemed_by=v_user_id, redeemed_at=now()
    where id=v_coupon.id and status='available';
  if not found then return jsonb_build_object('valid',false,'reason','used'); end if;

  insert into public.coupon_redemptions(coupon_id,user_id,reward_amount)
    values(v_coupon.id,v_user_id,v_coupon.reward_amount);
  return jsonb_build_object('valid',true,'amount',v_coupon.reward_amount,'message','Coupon added to your reward wallet.');
end;
$$;

create or replace function public.claim_coupon_rewards()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email_confirmed_at timestamptz;
  v_profile public.coupon_profiles%rowtype;
  v_total numeric(10,2);
  v_count integer;
  v_claim_id uuid;
begin
  if v_user_id is null then raise exception 'Please verify your email before claiming rewards.'; end if;
  select email_confirmed_at into v_email_confirmed_at from auth.users where id = v_user_id;
  if v_email_confirmed_at is null then raise exception 'Please verify your email before claiming rewards.'; end if;
  select * into v_profile from public.coupon_profiles where user_id=v_user_id for update;
  if not found then raise exception 'Add a valid coupon before claiming your reward.'; end if;

  select coalesce(sum(reward_amount),0), count(*) into v_total,v_count
    from public.coupon_redemptions where user_id=v_user_id and reward_claim_id is null;
  if v_count=0 then raise exception 'There are no pending coupons in your wallet.'; end if;

  insert into public.coupon_reward_claims(user_id,full_name,whatsapp_number,upi_id,user_type,firm_name,total_amount,coupon_count)
  values(v_user_id,v_profile.full_name,v_profile.whatsapp_number,v_profile.upi_id,v_profile.user_type,v_profile.firm_name,v_total,v_count)
  returning id into v_claim_id;

  update public.coupon_redemptions set reward_claim_id=v_claim_id
    where user_id=v_user_id and reward_claim_id is null;
  return jsonb_build_object('claim_id',v_claim_id,'amount',v_total,'coupon_count',v_count,'status','validation_pass');
end;
$$;

revoke all on function public.redeem_coupon(text,text,text,text,text,text) from public, anon;
grant execute on function public.redeem_coupon(text,text,text,text,text,text) to authenticated;
revoke all on function public.claim_coupon_rewards() from public, anon;
grant execute on function public.claim_coupon_rewards() to authenticated;

create or replace function public.enforce_coupon_reward_delivery_proof()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status='admin_pass' and old.status is distinct from 'admin_pass' then
    new.admin_approved_at := coalesce(new.admin_approved_at,now());
  end if;
  if new.status='reward_delivered' then
    if nullif(trim(new.transaction_reference),'') is null or nullif(trim(new.proof_path),'') is null then
      raise exception 'Add transaction reference and payment screenshot before marking reward delivered.';
    end if;
    new.delivered_at := coalesce(new.delivered_at,now());
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists coupon_reward_delivery_proof_guard on public.coupon_reward_claims;
create trigger coupon_reward_delivery_proof_guard
before update on public.coupon_reward_claims
for each row execute function public.enforce_coupon_reward_delivery_proof();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('coupon-payment-proofs','coupon-payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do nothing;

drop policy if exists "Coupon admins upload payment proofs" on storage.objects;
create policy "Coupon admins upload payment proofs" on storage.objects
for insert to authenticated with check (bucket_id='coupon-payment-proofs' and public.is_admin());
drop policy if exists "Coupon admins read payment proofs" on storage.objects;
create policy "Coupon admins read payment proofs" on storage.objects
for select to authenticated using (bucket_id='coupon-payment-proofs' and public.is_admin());
