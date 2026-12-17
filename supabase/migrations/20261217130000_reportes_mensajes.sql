-- Reportes de mensajes del chat y suspensión temporal.
-- Donante y receptor pueden reportar un mensaje de la otra persona con un motivo. Un administrador lo revisa en
-- /admin/usuarios: si lo acepta, la cuenta reportada queda suspendida 7 días (is_validado = false, como la
-- suspensión manual, así siguen valiendo todos los chequeos que ya existen) y un job de pg_cron la reactiva al vencer.

-- Suspensión temporal

-- null en suspendida_hasta: la cuenta no está suspendida o la suspensión no tiene fecha de fin (la manual).
alter table public.profiles
  add column suspendida_hasta timestamptz,
  add column motivo_suspension text;

-- Reportes

create table public.reportes_mensajes (
  id bigint generated always as identity primary key,
  -- set null: si se borra el chat (eliminar_donacion, eliminación de cuentas), el reporte conserva la copia del texto.
  mensaje_id bigint references public.solicitud_mensajes (id) on delete set null,
  solicitud_id uuid references public.solicitudes (id) on delete set null,
  mensaje_texto text not null,
  reportante_id uuid not null references public.profiles (id) on delete cascade,
  reportado_id uuid not null references public.profiles (id) on delete cascade,
  motivo text not null check (length(btrim(motivo)) between 1 and 500),
  estado varchar not null default 'pendiente' check (estado in ('pendiente', 'aceptado', 'descartado')),
  resuelto_por uuid references public.profiles (id) on delete set null,
  resuelto_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index reportes_mensajes_mensaje_reportante_idx on public.reportes_mensajes (mensaje_id, reportante_id);
create index reportes_mensajes_reportado_estado_idx on public.reportes_mensajes (reportado_id, estado);
create index reportes_mensajes_reportante_id_idx on public.reportes_mensajes (reportante_id);
create index reportes_mensajes_solicitud_id_idx on public.reportes_mensajes (solicitud_id);
create index reportes_mensajes_resuelto_por_idx on public.reportes_mensajes (resuelto_por);

-- Sin policies ni grants: el cliente solo llega a los reportes por las RPC de abajo.
alter table public.reportes_mensajes enable row level security;

-- Cualquiera de los dos participantes reporta un mensaje de la otra persona (aunque el chat ya esté cerrado).
create or replace function public.reportar_mensaje(p_mensaje_id bigint, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_solicitud_id uuid;
  v_autor_id uuid;
  v_texto text;
begin
  if (select auth.uid()) is null then
    raise exception 'Iniciá sesión para reportar un mensaje.' using errcode = '42501';
  end if;

  if v_motivo = '' then
    raise exception 'Escribí el motivo del reporte.' using errcode = 'P0001';
  end if;

  if length(v_motivo) > 500 then
    raise exception 'El motivo puede tener hasta 500 caracteres.' using errcode = 'P0001';
  end if;

  select sm.solicitud_id, sm.user_id, sm.mensaje
  into v_solicitud_id, v_autor_id, v_texto
  from public.solicitud_mensajes sm
  where sm.id = p_mensaje_id;

  if not found or not public.es_participante(v_solicitud_id) then
    raise exception 'No encontramos ese mensaje.' using errcode = 'P0001';
  end if;

  if v_autor_id = (select auth.uid()) then
    raise exception 'No podés reportar tus propios mensajes.' using errcode = 'P0001';
  end if;

  insert into public.reportes_mensajes (mensaje_id, solicitud_id, mensaje_texto, reportante_id, reportado_id, motivo)
  values (p_mensaje_id, v_solicitud_id, v_texto, (select auth.uid()), v_autor_id, v_motivo)
  on conflict (mensaje_id, reportante_id) do nothing;

  if not found then
    raise exception 'Ya reportaste este mensaje.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.listar_reportes_usuario(p_usuario_id uuid)
returns table (
  id bigint,
  estado varchar,
  motivo text,
  mensaje_texto text,
  created_at timestamptz,
  reportante_nombre varchar,
  medicamento varchar
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden ver los reportes.' using errcode = '42501';
  end if;

  return query
  select
    r.id, r.estado, r.motivo, r.mensaje_texto, r.created_at,
    p.name, m.nombre_comercial
  from public.reportes_mensajes r
  join public.profiles p on p.id = r.reportante_id
  left join public.solicitudes s on s.id = r.solicitud_id
  left join public.medicamentos m on m.id = s.medicamento_id
  where r.reportado_id = p_usuario_id
  order by (r.estado = 'pendiente') desc, r.created_at desc;
end;
$$;

-- Acepta (suspende 7 días a la cuenta reportada) o descarta un reporte.
-- Devuelve false si el reporte ya se había resuelto.
create or replace function public.resolver_reporte(p_reporte_id bigint, p_aceptar boolean, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_reportado_id uuid;
  v_rol varchar;
  v_validado boolean;
  v_hasta timestamptz;
begin
  select r.reportado_id into v_reportado_id
  from public.reportes_mensajes r
  where r.id = p_reporte_id;

  if not found then
    raise exception 'No encontramos ese reporte.' using errcode = 'P0001';
  end if;

  -- Mismo orden de bloqueo que cambiar_suspension_usuario y cambiar_rol_usuario.
  perform 1
  from public.profiles pr
  where pr.id in ((select auth.uid()), v_reportado_id)
  order by pr.id
  for update;

  if not public.es_admin() then
    raise exception 'Solo los administradores pueden resolver reportes.' using errcode = '42501';
  end if;

  if v_reportado_id = (select auth.uid()) then
    raise exception 'No podés resolver reportes sobre tu propia cuenta.' using errcode = 'P0001';
  end if;

  perform 1
  from public.reportes_mensajes r
  where r.id = p_reporte_id and r.estado = 'pendiente'
  for update;

  if not found then
    return false;
  end if;

  if p_aceptar then
    if v_motivo = '' then
      raise exception 'Escribí el motivo de la suspensión.' using errcode = 'P0001';
    end if;

    if length(v_motivo) > 500 then
      raise exception 'El motivo puede tener hasta 500 caracteres.' using errcode = 'P0001';
    end if;

    select pr.rol, pr.is_validado, pr.suspendida_hasta
    into v_rol, v_validado, v_hasta
    from public.profiles pr
    where pr.id = v_reportado_id;

    if v_rol = 'admin' then
      raise exception 'Quitale el rol de administrador antes de suspender la cuenta.' using errcode = 'P0001';
    end if;

    if not v_validado and v_hasta is null then
      -- Ya estaba suspendida sin fecha de fin: no se acorta a 7 días.
      update public.profiles
      set motivo_suspension = v_motivo
      where id = v_reportado_id;
    else
      update public.profiles
      set is_validado = false,
          suspendida_hasta = now() + interval '7 days',
          motivo_suspension = v_motivo
      where id = v_reportado_id;
    end if;
  end if;

  update public.reportes_mensajes
  set estado = case when p_aceptar then 'aceptado' else 'descartado' end,
      resuelto_por = (select auth.uid()),
      resuelto_at = now()
  where id = p_reporte_id;

  return true;
end;
$$;

-- La suspensión manual no tiene fecha de fin, y reactivar corta también la temporal.
create or replace function public.cambiar_suspension_usuario(p_usuario_id uuid, p_suspendido boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol varchar;
begin
  perform 1
  from public.profiles pr
  where pr.id in ((select auth.uid()), p_usuario_id)
  order by pr.id
  for update;

  if not public.es_admin() then
    raise exception 'Solo los administradores pueden suspender cuentas.' using errcode = '42501';
  end if;

  if p_usuario_id = (select auth.uid()) then
    raise exception 'No podés cambiar tu propia cuenta.' using errcode = 'P0001';
  end if;

  select pr.rol into v_rol
  from public.profiles pr
  where pr.id = p_usuario_id;

  if not found then
    raise exception 'No encontramos esa cuenta.' using errcode = 'P0001';
  end if;

  if p_suspendido and v_rol = 'admin' then
    raise exception 'Quitale el rol de administrador antes de suspender la cuenta.' using errcode = 'P0001';
  end if;

  update public.profiles
  set is_validado = not p_suspendido,
      suspendida_hasta = null,
      motivo_suspension = null
  where id = p_usuario_id;
end;
$$;

-- Cambia el tipo de retorno, por eso se recrea.
drop function public.listar_usuarios();

create function public.listar_usuarios()
returns table (
  id uuid,
  name varchar,
  dni varchar,
  telefono varchar,
  provincia varchar,
  direccion varchar,
  localidad varchar,
  rol varchar,
  is_validado boolean,
  created_at timestamptz,
  email text,
  dni_estado varchar,
  dni_frente_path varchar,
  dni_dorso_path varchar,
  suspendida_hasta timestamptz,
  motivo_suspension text,
  reportes_pendientes bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden ver las cuentas.' using errcode = '42501';
  end if;

  return query
  select
    p.id, p.name, p.dni, p.telefono, p.provincia, p.direccion, p.localidad,
    p.rol, p.is_validado, p.created_at, u.email::text,
    p.dni_estado, p.dni_frente_path, p.dni_dorso_path,
    p.suspendida_hasta, p.motivo_suspension,
    (
      select count(*)
      from public.reportes_mensajes r
      where r.reportado_id = p.id and r.estado = 'pendiente'
    )
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

revoke execute on function
  public.reportar_mensaje(bigint, text),
  public.listar_reportes_usuario(uuid),
  public.resolver_reporte(bigint, boolean, text),
  public.listar_usuarios()
from public, anon;

grant execute on function
  public.reportar_mensaje(bigint, text),
  public.listar_reportes_usuario(uuid),
  public.resolver_reporte(bigint, boolean, text),
  public.listar_usuarios()
to authenticated;

-- Reactivación automática

create extension if not exists pg_cron;

create or replace function public.reactivar_suspensiones_vencidas()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set is_validado = true,
      suspendida_hasta = null,
      motivo_suspension = null
  where not is_validado
    and suspendida_hasta is not null
    and suspendida_hasta <= now();
$$;

revoke execute on function public.reactivar_suspensiones_vencidas() from public, anon, authenticated;

select cron.schedule(
  'reactivar-suspensiones-vencidas',
  '*/15 * * * *',
  'select public.reactivar_suspensiones_vencidas()'
);

-- Notificaciones

alter table public.notificaciones
  drop constraint notificaciones_tipo_check;

alter table public.notificaciones
  add constraint notificaciones_tipo_check check (tipo in (
    'nueva_solicitud',
    'nuevo_mensaje',
    'solicitud_cancelada',
    'entrega_confirmada',
    'donacion_completada',
    'donacion_aprobada',
    'donacion_rechazada',
    'perfil_actualizado',
    'bienvenida',
    'verificacion_pendiente',
    'verificacion_aprobada',
    'verificacion_rechazada',
    'receta_aprobada',
    'receta_rechazada',
    'cuenta_suspendida',
    'cuenta_reactivada'
  ));

-- Avisa al suspender (o al cambiar la fecha de fin) y al reactivar, sea por un reporte, a mano o por el job.
create or replace function public.notificar_suspension_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.is_validado and (old.is_validado or old.suspendida_hasta is distinct from new.suspendida_hasta) then
    if new.suspendida_hasta is not null then
      insert into public.notificaciones (user_id, tipo, mensaje)
      values (
        new.id,
        'cuenta_suspendida',
        format(
          'Suspendimos tu cuenta hasta el %s por mala conducta en el chat. Motivo: %s',
          to_char(new.suspendida_hasta at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI'),
          coalesce(new.motivo_suspension, 'no especificado')
        )
      );
    else
      insert into public.notificaciones (user_id, tipo, mensaje)
      values (
        new.id,
        'cuenta_suspendida',
        'Suspendimos tu cuenta: no vas a poder donar, solicitar ni escribir en los chats. Escribinos si creés que es un error.'
      );
    end if;
  elsif new.is_validado and not old.is_validado then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.id,
      'cuenta_reactivada',
      'Tu cuenta está activa de nuevo. Recordá tratar con respeto a las demás personas en los chats.'
    );
  end if;

  return new;
end;
$$;

create trigger profiles_notificar_suspension
  after update of is_validado, suspendida_hasta on public.profiles
  for each row
  when (
    old.is_validado is distinct from new.is_validado
    or old.suspendida_hasta is distinct from new.suspendida_hasta
  )
  execute function public.notificar_suspension_cuenta();

revoke execute on function public.notificar_suspension_cuenta() from public, anon, authenticated;
