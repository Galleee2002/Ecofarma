-- Aportes voluntarios en dinero (Checkout Pro de Mercado Pago, entorno de prueba).
-- No tienen relación con las donaciones de medicamentos, que siguen siendo gratuitas.
-- Las filas las crean y actualizan solo las edge functions (service role): el cliente únicamente lee las suyas.

create table public.aportes (
  id uuid primary key default gen_random_uuid(),
  -- on delete set null: si se elimina la cuenta, el registro del aporte se conserva sin dueño.
  user_id uuid references public.profiles (id) on delete set null,
  monto integer not null check (monto between 500 and 100000),
  estado varchar not null default 'iniciado'
    check (estado in ('iniciado', 'pendiente', 'aprobado', 'rechazado', 'devuelto')),
  preferencia_id text,
  pago_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index aportes_user_id_created_at_idx on public.aportes (user_id, created_at desc);

alter table public.aportes enable row level security;

create policy "aportes: leer los propios"
  on public.aportes for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.aportes to authenticated;

-- Aplica el estado de un pago a su aporte con las reglas de transición en un solo lugar.
-- Un aporte aprobado solo puede pasar a devuelto (y solo por el mismo pago); uno devuelto no cambia más.
-- Así, un aviso tardío de un intento rechazado no pisa un pago ya aprobado. Devuelve el estado final.
create or replace function public.aplicar_pago_aporte(p_aporte_id uuid, p_pago_id text, p_estado text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual text;
  v_pago_actual text;
begin
  if p_estado not in ('pendiente', 'aprobado', 'rechazado', 'devuelto') then
    raise exception 'Estado de pago no válido.' using errcode = 'P0001';
  end if;

  select a.estado, a.pago_id
  into v_actual, v_pago_actual
  from public.aportes a
  where a.id = p_aporte_id
  for update;

  if not found then
    raise exception 'No encontramos el aporte.' using errcode = 'P0001';
  end if;

  if v_actual = 'devuelto' then
    return v_actual;
  end if;

  if v_actual = 'aprobado' and (p_estado <> 'devuelto' or v_pago_actual is distinct from p_pago_id) then
    return v_actual;
  end if;

  update public.aportes
  set estado = p_estado,
      pago_id = p_pago_id,
      updated_at = now()
  where id = p_aporte_id;

  return p_estado;
end;
$$;

revoke execute on function public.aplicar_pago_aporte(uuid, text, text) from public, anon, authenticated;

grant execute on function public.aplicar_pago_aporte(uuid, text, text) to service_role;
