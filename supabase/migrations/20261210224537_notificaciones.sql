-- Notificaciones in-app.
-- Las filas las crean triggers de la base (nunca el cliente): así cualquier camino que inserte
-- una solicitud o un mensaje, o cambie el estado de una solicitud, genera el aviso, y el
-- destinatario se calcula de este lado. El cliente solo lee las suyas y las marca como leídas.

create table public.notificaciones (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- on delete cascade: eliminar_donacion y la eliminación de cuentas borran solicitudes.
  solicitud_id uuid not null references public.solicitudes (id) on delete cascade,
  tipo varchar not null check (tipo in ('nueva_solicitud', 'nuevo_mensaje', 'solicitud_cancelada', 'entrega_confirmada')),
  mensaje text not null,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);

create index notificaciones_user_id_created_at_idx on public.notificaciones (user_id, created_at desc);
create index notificaciones_solicitud_id_idx on public.notificaciones (solicitud_id);

-- cancelar-solicitud escribe con service role, así que auth.uid() es null dentro del trigger:
-- la función guarda quién canceló para avisarle solo a la otra parte.
alter table public.solicitudes
  add column cancelada_por uuid references public.profiles (id) on delete set null;

-- RLS: cada usuario ve y marca solo sus notificaciones.
alter table public.notificaciones enable row level security;

create policy "notificaciones: leer las propias"
  on public.notificaciones for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notificaciones: marcar las propias como leídas"
  on public.notificaciones for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Solo se puede modificar la columna leida; no hay insert ni delete para el cliente.
grant select on public.notificaciones to authenticated;
grant update (leida) on public.notificaciones to authenticated;

-- Nueva solicitud: avisa al donante del medicamento.
create or replace function public.notificar_nueva_solicitud()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_donante_id uuid;
  v_medicamento varchar;
  v_receptor varchar;
begin
  select m.user_id, m.nombre_comercial
  into v_donante_id, v_medicamento
  from public.medicamentos m
  where m.id = new.medicamento_id;

  select coalesce(p.name, 'Alguien')
  into v_receptor
  from public.profiles p
  where p.id = new.receptor_id;

  insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
  values (
    v_donante_id,
    new.id,
    'nueva_solicitud',
    format('%s pidió tu donación de %s.', coalesce(v_receptor, 'Alguien'), v_medicamento)
  );

  return new;
end;
$$;

create trigger solicitudes_notificar_nueva
  after insert on public.solicitudes
  for each row execute function public.notificar_nueva_solicitud();

-- Mensaje nuevo: avisa al participante que no lo escribió.
create or replace function public.notificar_nuevo_mensaje()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receptor_id uuid;
  v_donante_id uuid;
  v_destinatario_id uuid;
  v_medicamento varchar;
  v_remitente varchar;
begin
  select s.receptor_id, m.user_id, m.nombre_comercial
  into v_receptor_id, v_donante_id, v_medicamento
  from public.solicitudes s
  join public.medicamentos m on m.id = s.medicamento_id
  where s.id = new.solicitud_id;

  if new.user_id = v_receptor_id then
    v_destinatario_id := v_donante_id;
  else
    v_destinatario_id := v_receptor_id;
  end if;

  select coalesce(p.name, 'Alguien')
  into v_remitente
  from public.profiles p
  where p.id = new.user_id;

  insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
  values (
    v_destinatario_id,
    new.solicitud_id,
    'nuevo_mensaje',
    format('%s te escribió sobre %s: «%s»', coalesce(v_remitente, 'Alguien'), v_medicamento, left(new.mensaje, 80))
  );

  return new;
end;
$$;

create trigger solicitud_mensajes_notificar_nuevo
  after insert on public.solicitud_mensajes
  for each row execute function public.notificar_nuevo_mensaje();

-- Cambio de estado: entrega confirmada (avisa al receptor) o solicitud cancelada
-- (avisa a quien no canceló; si no se sabe quién fue, a ambos).
create or replace function public.notificar_cambio_estado_solicitud()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_donante_id uuid;
  v_medicamento varchar;
begin
  select m.user_id, m.nombre_comercial
  into v_donante_id, v_medicamento
  from public.medicamentos m
  where m.id = new.medicamento_id;

  if new.estado = 'completado' then
    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      new.receptor_id,
      new.id,
      'entrega_confirmada',
      format('Se confirmó la entrega de %s. ¡Gracias por usar Ecofarma!', v_medicamento)
    );
  elsif new.estado = 'cancelado' then
    if new.cancelada_por is distinct from new.receptor_id then
      insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
      values (new.receptor_id, new.id, 'solicitud_cancelada', format('Se canceló tu solicitud de %s.', v_medicamento));
    end if;

    if new.cancelada_por is distinct from v_donante_id then
      insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
      values (v_donante_id, new.id, 'solicitud_cancelada', format('Se canceló la solicitud de tu donación de %s.', v_medicamento));
    end if;
  end if;

  return new;
end;
$$;

create trigger solicitudes_notificar_cambio_estado
  after update of estado on public.solicitudes
  for each row
  when (old.estado is distinct from new.estado)
  execute function public.notificar_cambio_estado_solicitud();

-- Las funciones solo las ejecutan los triggers.
revoke execute on function
  public.notificar_nueva_solicitud(),
  public.notificar_nuevo_mensaje(),
  public.notificar_cambio_estado_solicitud()
from public, anon, authenticated;

-- Postgres Changes evalúa la política de select para cada suscriptor:
-- cada usuario recibe en vivo solo sus notificaciones.
alter publication supabase_realtime add table public.notificaciones;
