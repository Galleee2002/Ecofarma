-- Panel de administración: moderación de donaciones, ABM del vademécum y gestión de cuentas.
-- Los errores esperables usan errcode P0001 con un mensaje en español; 42501 queda reservado a la falta de permisos.

-- Vademécum: solo el admin escribe.

create unique index medicamentos_habilitados_unico_idx
  on public.medicamentos_habilitados (
    lower(btrim(principio_activo)),
    lower(btrim(coalesce(concentracion, ''))),
    lower(btrim(coalesce(forma_farmaceutica, '')))
  );

grant insert (nombre_comercial, principio_activo, concentracion, forma_farmaceutica, presentacion, requiere_receta)
  on public.medicamentos_habilitados to authenticated;
grant update (nombre_comercial, principio_activo, concentracion, forma_farmaceutica, presentacion, requiere_receta)
  on public.medicamentos_habilitados to authenticated;
grant delete on public.medicamentos_habilitados to authenticated;

create policy "medicamentos_habilitados: el admin inserta"
  on public.medicamentos_habilitados for insert to authenticated
  with check ((select public.es_admin()));

create policy "medicamentos_habilitados: el admin edita"
  on public.medicamentos_habilitados for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

create policy "medicamentos_habilitados: el admin elimina"
  on public.medicamentos_habilitados for delete to authenticated
  using ((select public.es_admin()));

-- Una entrada del vademécum en uso no se puede borrar.
alter table public.medicamentos
  drop constraint medicamentos_medicamento_habilitado_id_fkey;

alter table public.medicamentos
  add constraint medicamentos_medicamento_habilitado_id_fkey
  foreign key (medicamento_habilitado_id)
  references public.medicamentos_habilitados (id)
  on delete restrict;

-- Moderación de donaciones

-- Publica una donación en revisión vinculándola a una entrada del vademécum.
-- Devuelve false si la donación ya no está en revisión o venció.
create or replace function public.aprobar_donacion(p_medicamento_id uuid, p_habilitado_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_habilitado public.medicamentos_habilitados%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden aprobar donaciones.' using errcode = '42501';
  end if;

  select * into v_habilitado
  from public.medicamentos_habilitados h
  where h.id = p_habilitado_id;

  if not found then
    raise exception 'La entrada del vademécum elegida ya no existe.' using errcode = 'P0001';
  end if;

  update public.medicamentos m
  set
    medicamento_habilitado_id = v_habilitado.id,
    principio_activo = v_habilitado.principio_activo,
    concentracion = coalesce(v_habilitado.concentracion, m.concentracion),
    forma_farmaceutica = coalesce(v_habilitado.forma_farmaceutica, m.forma_farmaceutica),
    estado = 'disponible',
    motivo_rechazo = null
  where m.id = p_medicamento_id
    and m.estado = 'pendiente_revision'
    and m.fecha_vencimiento >= (now() at time zone 'America/Argentina/Buenos_Aires')::date;

  return found;
end;
$$;

-- Rechaza una donación en revisión o ya publicada. Devuelve false si cambió de estado (por ejemplo, la reservaron).
create or replace function public.rechazar_donacion(p_medicamento_id uuid, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden rechazar donaciones.' using errcode = '42501';
  end if;

  if v_motivo = '' then
    raise exception 'Escribí el motivo del rechazo.' using errcode = 'P0001';
  end if;

  update public.medicamentos m
  set estado = 'rechazado', motivo_rechazo = v_motivo
  where m.id = p_medicamento_id
    and m.estado in ('pendiente_revision', 'disponible');

  return found;
end;
$$;

-- Gestión de cuentas

create or replace function public.listar_usuarios()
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
  email text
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
    p.rol, p.is_validado, p.created_at, u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

-- Primero se bloquean las filas del que llama y del destino (siempre en el mismo orden) y recién
-- después se verifica es_admin(), para que dos administradores no se quiten el rol a la vez.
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
  set is_validado = not p_suspendido
  where id = p_usuario_id;
end;
$$;

create or replace function public.cambiar_rol_usuario(p_usuario_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_validado boolean;
begin
  perform 1
  from public.profiles pr
  where pr.id in ((select auth.uid()), p_usuario_id)
  order by pr.id
  for update;

  if not public.es_admin() then
    raise exception 'Solo los administradores pueden cambiar roles.' using errcode = '42501';
  end if;

  if p_rol is null or p_rol not in ('user', 'admin') then
    raise exception 'El rol elegido no es válido.' using errcode = 'P0001';
  end if;

  if p_usuario_id = (select auth.uid()) then
    raise exception 'No podés cambiar tu propia cuenta.' using errcode = 'P0001';
  end if;

  select pr.is_validado into v_validado
  from public.profiles pr
  where pr.id = p_usuario_id;

  if not found then
    raise exception 'No encontramos esa cuenta.' using errcode = 'P0001';
  end if;

  if p_rol = 'admin' and not v_validado then
    raise exception 'Reactivá la cuenta antes de hacerla administradora.' using errcode = 'P0001';
  end if;

  update public.profiles
  set rol = p_rol
  where id = p_usuario_id;
end;
$$;

revoke execute on function
  public.aprobar_donacion(uuid, bigint),
  public.rechazar_donacion(uuid, text),
  public.listar_usuarios(),
  public.cambiar_suspension_usuario(uuid, boolean),
  public.cambiar_rol_usuario(uuid, text)
from public, anon;

grant execute on function
  public.aprobar_donacion(uuid, bigint),
  public.rechazar_donacion(uuid, text),
  public.listar_usuarios(),
  public.cambiar_suspension_usuario(uuid, boolean),
  public.cambiar_rol_usuario(uuid, text)
to authenticated;
