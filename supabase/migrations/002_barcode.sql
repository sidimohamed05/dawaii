-- =====================================================================
-- دوائي Dawaï — 002_barcode.sql
-- ربط باركود بدواء في الكتالوج من طرف صيدلي (عند أول مسح لعلبة).
-- يُلصق في Supabase SQL Editor بعد 001_init.sql. قابل لإعادة التشغيل.
-- =====================================================================

create or replace function public.link_barcode(p_medicine_id uuid, p_barcode text)
returns public.medicines
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := btrim(coalesce(p_barcode, ''));
  v_row  public.medicines;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  -- EAN-8 / EAN-13 / GTIN-14 (يُطبَّع في العميل من DataMatrix GS1)
  if v_code !~ '^[0-9]{8,14}$' then
    raise exception 'invalid_barcode' using errcode = '22023';
  end if;

  -- لا يربط الصيدلي إلا دواءً موجوداً في مخزونه
  if not exists (
    select 1
      from public.inventory i
      join public.pharmacies p on p.id = i.pharmacy_id
     where p.owner_id = auth.uid()
       and i.medicine_id = p_medicine_id
  ) then
    raise exception 'not_in_inventory' using errcode = 'P0002';
  end if;

  -- لا يُستبدل باركود موجود: الكتالوج مشترك بين كل الصيدليات
  update public.medicines
     set barcode = v_code
   where id = p_medicine_id
     and barcode is null
  returning * into v_row;

  if not found then
    raise exception 'already_has_barcode' using errcode = '23505';
  end if;
  return v_row;
exception
  when unique_violation then
    raise exception 'barcode_taken' using errcode = '23505';
end;
$$;

revoke all on function public.link_barcode(uuid, text) from public, anon;
grant execute on function public.link_barcode(uuid, text) to authenticated;

-- تحقق
select p.proname, p.prosecdef as security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE')          as anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.proname = 'link_barcode';
