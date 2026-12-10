-- =====================================================================
-- دوائي Dawaï — 001_init.sql
-- صيدليات المناوبة في نواكشوط
-- يُلصق كما هو في Supabase SQL Editor. قابل لإعادة التشغيل.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- الجداول
-- ---------------------------------------------------------------------

create table if not exists public.pharmacies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) between 2 and 120),
  quartier    text not null check (length(btrim(quartier)) between 2 and 80),
  phone       text not null check (phone ~ '^\+222[0-9]{8}$'),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  owner_id    uuid not null unique references auth.users(id) on delete cascade,
  is_open     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.medicines (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  dci      text not null,
  form     text not null,
  barcode  text unique,
  unique (name, form)
);

create table if not exists public.inventory (
  pharmacy_id  uuid not null references public.pharmacies(id) on delete cascade,
  medicine_id  uuid not null references public.medicines(id)  on delete cascade,
  quantity     integer not null default 0 check (quantity >= 0),
  updated_at   timestamptz not null default now(),
  primary key (pharmacy_id, medicine_id)
);

create table if not exists public.availability (
  pharmacy_id  uuid not null references public.pharmacies(id) on delete cascade,
  medicine_id  uuid not null references public.medicines(id)  on delete cascade,
  in_stock     boolean not null default false,
  updated_at   timestamptz not null default now(),
  primary key (pharmacy_id, medicine_id)
);

create index if not exists availability_medicine_idx on public.availability (medicine_id) where in_stock;
create index if not exists pharmacies_open_idx       on public.pharmacies (is_open);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- updated_at تلقائي
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists pharmacies_touch on public.pharmacies;
create trigger pharmacies_touch
  before update on public.pharmacies
  for each row execute function public.touch_updated_at();

drop trigger if exists inventory_touch on public.inventory;
create trigger inventory_touch
  before update on public.inventory
  for each row execute function public.touch_updated_at();

-- inventory -> availability (المصدر الوحيد للكتابة في availability)
create or replace function public.sync_availability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- UPDATE فقط: عند حذف صيدلية بالـ cascade لا نُدرج صفاً يتيماً
    update public.availability
       set in_stock = false, updated_at = now()
     where pharmacy_id = old.pharmacy_id
       and medicine_id = old.medicine_id
       and in_stock;
    return old;
  end if;

  insert into public.availability as a (pharmacy_id, medicine_id, in_stock, updated_at)
  values (new.pharmacy_id, new.medicine_id, new.quantity > 0, now())
  on conflict (pharmacy_id, medicine_id) do update
    set in_stock = excluded.in_stock, updated_at = now()
    where a.in_stock is distinct from excluded.in_stock;  -- لا ضجيج realtime بلا تغيير
  return new;
end;
$$;

drop trigger if exists inventory_sync_availability on public.inventory;
create trigger inventory_sync_availability
  after insert or update of quantity or delete on public.inventory
  for each row execute function public.sync_availability();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------

alter table public.pharmacies   enable row level security;
alter table public.medicines    enable row level security;
alter table public.inventory    enable row level security;
alter table public.availability enable row level security;

drop policy if exists pharmacies_read   on public.pharmacies;
drop policy if exists medicines_read    on public.medicines;
drop policy if exists availability_read on public.availability;
drop policy if exists inventory_owner   on public.inventory;

create policy pharmacies_read   on public.pharmacies   for select to anon, authenticated using (true);
create policy medicines_read    on public.medicines    for select to anon, authenticated using (true);
create policy availability_read on public.availability for select to anon, authenticated using (true);

create policy inventory_owner on public.inventory
  for select to authenticated
  using (exists (
    select 1 from public.pharmacies p
     where p.id = inventory.pharmacy_id
       and p.owner_id = (select auth.uid())
  ));

-- لا توجد سياسات insert/update/delete: كل الكتابة عبر RPC أدناه.

-- ---------------------------------------------------------------------
-- الصلاحيات الصريحة (Supabase يمنح كل شيء افتراضياً: نسحبه)
-- ---------------------------------------------------------------------

revoke all on public.pharmacies, public.medicines, public.inventory, public.availability
  from public, anon, authenticated;

grant select on public.pharmacies, public.medicines, public.availability to anon, authenticated;
grant select on public.inventory to authenticated;

grant all on public.pharmacies, public.medicines, public.inventory, public.availability to service_role;

-- ---------------------------------------------------------------------
-- RPC (security definer + auth.uid())
-- ---------------------------------------------------------------------

-- إنشاء صيدلية المستخدم الحالي (واحدة لكل مالك)
create or replace function public.create_pharmacy(
  p_name text, p_quartier text, p_phone text, p_lat double precision, p_lng double precision
)
returns public.pharmacies
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pharmacies;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  insert into public.pharmacies (name, quartier, phone, lat, lng, owner_id)
  values (btrim(p_name), btrim(p_quartier), replace(p_phone, ' ', ''), p_lat, p_lng, v_uid)
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    raise exception 'pharmacy_already_exists' using errcode = '23505';
end;
$$;

-- فتح/إغلاق المناوبة
create or replace function public.set_open(p_open boolean)
returns public.pharmacies
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.pharmacies;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  update public.pharmacies
     set is_open = p_open
   where owner_id = auth.uid()
  returning * into v_row;

  if not found then
    raise exception 'no_pharmacy' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

-- تحديد الكمية المطلقة لدواء
create or replace function public.set_stock(p_medicine_id uuid, p_qty integer)
returns public.inventory
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pharmacy uuid;
  v_row public.inventory;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_qty is null or p_qty < 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select id into v_pharmacy from public.pharmacies where owner_id = auth.uid();
  if v_pharmacy is null then
    raise exception 'no_pharmacy' using errcode = 'P0002';
  end if;

  insert into public.inventory (pharmacy_id, medicine_id, quantity)
  values (v_pharmacy, p_medicine_id, p_qty)
  on conflict (pharmacy_id, medicine_id) do update set quantity = excluded.quantity
  returning * into v_row;

  return v_row;
end;
$$;

-- بيع وحدة (أو أكثر) بالمعرّف أو بالباركود، بشكل ذرّي
create or replace function public.sell_medicine(
  p_medicine_id uuid default null, p_barcode text default null, p_qty integer default 1
)
returns public.inventory
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pharmacy uuid;
  v_medicine uuid := p_medicine_id;
  v_row public.inventory;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select id into v_pharmacy from public.pharmacies where owner_id = auth.uid();
  if v_pharmacy is null then
    raise exception 'no_pharmacy' using errcode = 'P0002';
  end if;

  if v_medicine is null then
    if p_barcode is null or btrim(p_barcode) = '' then
      raise exception 'medicine_or_barcode_required' using errcode = '22023';
    end if;
    select id into v_medicine from public.medicines where barcode = btrim(p_barcode);
    if v_medicine is null then
      raise exception 'unknown_barcode' using errcode = 'P0002';
    end if;
  end if;

  update public.inventory
     set quantity = quantity - p_qty
   where pharmacy_id = v_pharmacy
     and medicine_id = v_medicine
     and quantity >= p_qty
  returning * into v_row;

  if not found then
    raise exception 'out_of_stock' using errcode = 'P0001';
  end if;
  return v_row;
end;
$$;

revoke all on function public.create_pharmacy(text, text, text, double precision, double precision) from public, anon;
revoke all on function public.set_open(boolean)                     from public, anon;
revoke all on function public.set_stock(uuid, integer)              from public, anon;
revoke all on function public.sell_medicine(uuid, text, integer)    from public, anon;
revoke all on function public.sync_availability()                   from public, anon, authenticated;
revoke all on function public.touch_updated_at()                    from public, anon, authenticated;

grant execute on function public.create_pharmacy(text, text, text, double precision, double precision) to authenticated;
grant execute on function public.set_open(boolean)                  to authenticated;
grant execute on function public.set_stock(uuid, integer)           to authenticated;
grant execute on function public.sell_medicine(uuid, text, integer) to authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pharmacies') then
    alter publication supabase_realtime add table public.pharmacies;
  end if;
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'availability') then
    alter publication supabase_realtime add table public.availability;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- بيانات: 20 دواءً شائعاً (barcode فارغ: يُضاف لاحقاً من علب حقيقية)
-- ---------------------------------------------------------------------

insert into public.medicines (name, dci, form) values
  ('Doliprane 500 mg',          'Paracétamol',                   'Comprimé'),
  ('Doliprane 1000 mg',         'Paracétamol',                   'Comprimé'),
  ('Ibuprofène 400 mg',         'Ibuprofène',                    'Comprimé'),
  ('Aspirine 500 mg',           'Acide acétylsalicylique',       'Comprimé'),
  ('Amoxicilline 500 mg',       'Amoxicilline',                  'Gélule'),
  ('Augmentin 1 g',             'Amoxicilline + Acide clavulanique', 'Comprimé'),
  ('Flagyl 500 mg',             'Métronidazole',                 'Comprimé'),
  ('Cotrimoxazole 480 mg',      'Sulfaméthoxazole + Triméthoprime', 'Comprimé'),
  ('Ciprofloxacine 500 mg',     'Ciprofloxacine',                'Comprimé'),
  ('Coartem 20/120',            'Artéméther + Luméfantrine',     'Comprimé'),
  ('SRO',                       'Sels de réhydratation orale',   'Sachet'),
  ('Smecta 3 g',                'Diosmectite',                   'Sachet'),
  ('Spasfon 80 mg',             'Phloroglucinol',                'Comprimé'),
  ('Oméprazole 20 mg',          'Oméprazole',                    'Gélule'),
  ('Maalox',                    'Hydroxyde d''aluminium + Hydroxyde de magnésium', 'Suspension buvable'),
  ('Ventoline 100 µg',          'Salbutamol',                    'Aérosol'),
  ('Metformine 850 mg',         'Metformine',                    'Comprimé'),
  ('Glibenclamide 5 mg',        'Glibenclamide',                 'Comprimé'),
  ('Amlodipine 5 mg',           'Amlodipine',                    'Comprimé'),
  ('Fer + Acide folique',       'Sulfate ferreux + Acide folique', 'Comprimé')
on conflict (name, form) do nothing;

-- ---------------------------------------------------------------------
-- تحقق
-- ---------------------------------------------------------------------

select c.relname                                   as table_name,
       c.relrowsecurity                            as rls,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.relname) as policies,
       has_table_privilege('anon', c.oid, 'SELECT')          as anon_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') as auth_insert,
       exists (select 1 from pg_publication_tables t
                where t.pubname = 'supabase_realtime' and t.tablename = c.relname) as realtime,
       (select count(*) from public.medicines)     as medicines_seeded
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('pharmacies', 'medicines', 'inventory', 'availability')
 order by c.relname;
