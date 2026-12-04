-- Verificación de identidad: el usuario sube frente y dorso del DNI y un administrador los aprueba o rechaza.

alter table public.profiles
  add column dni_estado varchar not null default 'pendiente'
    check (dni_estado in ('pendiente', 'aprobado', 'rechazado')),
  add column dni_frente_path varchar,
  add column dni_dorso_path varchar;

-- Las cuentas que ya existen no se bloquean.
update public.profiles set dni_estado = 'aprobado';

-- Bucket privado: cada usuario sube en su carpeta y el administrador puede ver todas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dni-verificacion',
  'dni-verificacion',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "dni-verificacion: subir en su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dni-verificacion'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "dni-verificacion: ver las de su carpeta"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dni-verificacion'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "dni-verificacion: el admin ve todas"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dni-verificacion'
    and (select public.es_admin())
  );

create policy "dni-verificacion: borrar las de su carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'dni-verificacion'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- El usuario guarda las rutas de sus fotos. Solo se permite desde 'pendiente' o 'rechazado' y deja la cuenta en 'pendiente'.
-- Devuelve las rutas anteriores para que el cliente las borre de Storage.
create or replace function public.enviar_verificacion_dni(p_frente text, p_dorso text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefijo text := (select auth.uid())::text || '/';
  v_estado varchar;
  v_anteriores jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Tenés que iniciar sesión.' using errcode = '42501';
  end if;

  if p_frente is null or p_dorso is null
     or left(p_frente, length(v_prefijo)) <> v_prefijo
     or left(p_dorso, length(v_prefijo)) <> v_prefijo then
    raise exception 'Las fotos del DNI no son válidas.' using errcode = 'P0001';
  end if;

  select pr.dni_estado, jsonb_build_array(pr.dni_frente_path, pr.dni_dorso_path)
  into v_estado, v_anteriores
  from public.profiles pr
  where pr.id = (select auth.uid())
  for update;

  if not found then
    raise exception 'No encontramos tu cuenta.' using errcode = 'P0001';
  end if;

  if v_estado = 'aprobado' then
    raise exception 'Tu DNI ya está verificado.' using errcode = 'P0001';
  end if;

  update public.profiles
  set dni_estado = 'pendiente', dni_frente_path = p_frente, dni_dorso_path = p_dorso
  where id = (select auth.uid());

  return v_anteriores;
end;
$$;

create or replace function public.resolver_verificacion_dni(p_usuario_id uuid, p_aprobado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden verificar el DNI.' using errcode = '42501';
  end if;

  update public.profiles
  set dni_estado = case when p_aprobado then 'aprobado' else 'rechazado' end
  where id = p_usuario_id
    and dni_estado = 'pendiente'
    and dni_frente_path is not null
    and dni_dorso_path is not null;

  if not found then
    raise exception 'Esta cuenta no tiene un DNI pendiente de verificación.' using errcode = 'P0001';
  end if;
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
  dni_dorso_path varchar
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
    p.dni_estado, p.dni_frente_path, p.dni_dorso_path
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

revoke execute on function
  public.enviar_verificacion_dni(text, text),
  public.resolver_verificacion_dni(uuid, boolean),
  public.listar_usuarios()
from public, anon;

grant execute on function
  public.enviar_verificacion_dni(text, text),
  public.resolver_verificacion_dni(uuid, boolean),
  public.listar_usuarios()
to authenticated;
