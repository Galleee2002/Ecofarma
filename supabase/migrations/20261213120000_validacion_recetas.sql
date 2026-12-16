-- Validación de recetas: si el medicamento requiere receta, la solicitud nace en 'pendiente_receta' y un administrador
-- la aprueba (pasa a 'pendiente_coordinacion') o la rechaza con un motivo (se cancela y el medicamento se libera).
-- Mientras tanto el medicamento sigue 'reservado', no hay chat ni código de retiro y el donante no recibe avisos.

alter table public.solicitudes
  drop constraint solicitudes_estado_check;

alter table public.solicitudes
  add constraint solicitudes_estado_check
  check (estado in ('pendiente_receta', 'pendiente_coordinacion', 'en_camino', 'completado', 'cancelado'));

-- Solo tiene valor en las solicitudes canceladas porque se rechazó la receta.
alter table public.solicitudes
  add column motivo_rechazo text;

grant select (motivo_rechazo) on public.solicitudes to authenticated;

create policy "recetas-medicas: el admin ve todas"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'recetas-medicas'
    and (select public.es_admin())
  );

-- El código de retiro no se entrega hasta que la receta esté aprobada.
create or replace function public.obtener_codigo_confirmacion(p_solicitud_id uuid)
returns varchar
language sql
stable
security definer
set search_path = ''
as $$
  select codigo_confirmacion
  from public.solicitudes
  where id = p_solicitud_id
    and receptor_id = (select auth.uid())
    and estado <> 'pendiente_receta';
$$;

-- Habilita el intercambio. Devuelve false si la solicitud ya no espera la revisión (por ejemplo, la cancelaron).
create or replace function public.aprobar_receta(p_solicitud_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden validar recetas.' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.solicitudes s
    join public.medicamentos m on m.id = s.medicamento_id
    where s.id = p_solicitud_id
      and s.estado = 'pendiente_receta'
      and m.fecha_vencimiento < (now() at time zone 'America/Argentina/Buenos_Aires')::date
  ) then
    raise exception 'El medicamento venció: no se puede aprobar la receta, solo rechazarla.' using errcode = 'P0001';
  end if;

  update public.solicitudes
  set estado = 'pendiente_coordinacion'
  where id = p_solicitud_id
    and estado = 'pendiente_receta';

  return found;
end;
$$;

-- Cancela la solicitud con el motivo y devuelve el medicamento al catálogo, todo en la misma transacción.
-- Devuelve false si la solicitud ya no espera la revisión.
create or replace function public.rechazar_receta(p_solicitud_id uuid, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_medicamento_id uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden validar recetas.' using errcode = '42501';
  end if;

  if v_motivo = '' then
    raise exception 'Escribí el motivo del rechazo.' using errcode = 'P0001';
  end if;

  update public.solicitudes
  set estado = 'cancelado', motivo_rechazo = v_motivo
  where id = p_solicitud_id
    and estado = 'pendiente_receta'
  returning medicamento_id into v_medicamento_id;

  if not found then
    return false;
  end if;

  update public.medicamentos
  set estado = 'disponible'
  where id = v_medicamento_id
    and estado = 'reservado';

  return true;
end;
$$;

revoke execute on function
  public.aprobar_receta(uuid),
  public.rechazar_receta(uuid, text)
from public, anon;

grant execute on function
  public.aprobar_receta(uuid),
  public.rechazar_receta(uuid, text)
to authenticated;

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
    'receta_rechazada'
  ));

alter table public.notificaciones
  drop constraint notificaciones_solicitud_requerida_check;

alter table public.notificaciones
  add constraint notificaciones_solicitud_requerida_check check (
    tipo not in (
      'nueva_solicitud', 'nuevo_mensaje', 'solicitud_cancelada', 'entrega_confirmada', 'donacion_completada',
      'receta_aprobada', 'receta_rechazada'
    )
    or solicitud_id is not null
  );

-- El aviso al donante sale al crear la solicitud o, si hay receta para revisar, recién cuando se aprueba.
drop trigger solicitudes_notificar_nueva on public.solicitudes;

create trigger solicitudes_notificar_nueva
  after insert on public.solicitudes
  for each row
  when (new.estado <> 'pendiente_receta')
  execute function public.notificar_nueva_solicitud();

create trigger solicitudes_notificar_receta_aprobada
  after update of estado on public.solicitudes
  for each row
  when (old.estado = 'pendiente_receta' and new.estado = 'pendiente_coordinacion')
  execute function public.notificar_nueva_solicitud();

-- Suma los avisos de la receta al receptor. El donante no se entera de las solicitudes que no pasaron la revisión.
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

  if old.estado = 'pendiente_receta' and new.estado = 'pendiente_coordinacion' then
    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      new.receptor_id,
      new.id,
      'receta_aprobada',
      format('Aprobamos tu receta de %s. Ya podés coordinar la entrega con el donante.', v_medicamento)
    );
  elsif new.estado = 'completado' then
    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      new.receptor_id,
      new.id,
      'entrega_confirmada',
      format('Se confirmó la entrega de %s. ¡Gracias por usar Ecofarma!', v_medicamento)
    );

    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      v_donante_id,
      new.id,
      'donacion_completada',
      format('Se confirmó la entrega de tu donación de %s. Gracias por aportar a una salud más accesible.', v_medicamento)
    );
  elsif new.estado = 'cancelado' and new.motivo_rechazo is not null then
    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      new.receptor_id,
      new.id,
      'receta_rechazada',
      format('Rechazamos tu receta de %s y la solicitud se canceló. Motivo: %s', v_medicamento, new.motivo_rechazo)
    );
  elsif new.estado = 'cancelado' then
    if new.cancelada_por is distinct from new.receptor_id then
      insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
      values (new.receptor_id, new.id, 'solicitud_cancelada', format('Se canceló tu solicitud de %s.', v_medicamento));
    end if;

    if new.cancelada_por is distinct from v_donante_id and old.estado <> 'pendiente_receta' then
      insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
      values (v_donante_id, new.id, 'solicitud_cancelada', format('Se canceló la solicitud de tu donación de %s.', v_medicamento));
    end if;
  end if;

  return new;
end;
$$;

-- Igual que antes, pero también libera los medicamentos reservados por solicitudes con la receta en revisión.
create or replace function public.preparar_eliminacion_cuenta(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fotos jsonb := '[]'::jsonb;
  v_recetas jsonb := '[]'::jsonb;
  v_dni jsonb;
begin
  -- El bloqueo de la fila del perfil evita que se reserve o publique mientras se elimina.
  perform 1
  from public.profiles pr
  where pr.id = p_usuario_id
  for update;

  if not found then
    raise exception 'No encontramos la cuenta.' using errcode = 'P0001';
  end if;

  -- Medicamentos de otras personas reservados por esta cuenta: vuelven a estar disponibles.
  update public.medicamentos m
  set estado = 'disponible'
  from public.solicitudes s
  where s.medicamento_id = m.id
    and s.receptor_id = p_usuario_id
    and s.estado in ('pendiente_receta', 'pendiente_coordinacion', 'en_camino')
    and m.estado = 'reservado'
    and m.user_id <> p_usuario_id;

  -- Recetas de solicitudes que se borran: las de la cuenta como receptora y las de sus medicamentos.
  -- Las URLs guardadas son públicas: la ruta es lo que sigue a /recetas-medicas/.
  select coalesce(jsonb_agg(substring(s.receta_medica_url from '/recetas-medicas/(.+)$')), '[]'::jsonb)
  into v_recetas
  from public.solicitudes s
  left join public.medicamentos m on m.id = s.medicamento_id
  where s.receta_medica_url is not null
    and (s.receptor_id = p_usuario_id or m.user_id = p_usuario_id);

  -- Las fotos de envase se guardan como URL pública: la ruta es lo que sigue a /fotos-envases/.
  select coalesce(jsonb_agg(substring(f from '/fotos-envases/(.+)$')), '[]'::jsonb)
  into v_fotos
  from public.medicamentos m
  cross join lateral jsonb_array_elements_text(m.fotos_envase) as f
  where m.user_id = p_usuario_id;

  select jsonb_build_object('frente', pr.dni_frente_path, 'dorso', pr.dni_dorso_path)
  into v_dni
  from public.profiles pr
  where pr.id = p_usuario_id;

  -- Solicitudes sobre medicamentos de la cuenta: la clave `restrict` impediría borrar el medicamento.
  delete from public.solicitudes s
  using public.medicamentos m
  where s.medicamento_id = m.id
    and m.user_id = p_usuario_id;

  return jsonb_build_object('fotos', v_fotos, 'recetas', v_recetas, 'dni', v_dni);
end;
$$;
