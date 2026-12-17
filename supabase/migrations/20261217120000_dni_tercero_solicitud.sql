-- Solicitudes para terceros: el solicitante carga el DNI del destinatario y las fotos del frente y del dorso.
-- La solicitud nace en 'pendiente_receta' (la misma revisión del administrador que las recetas) y se aprueba o rechaza
-- con aprobar_receta / rechazar_receta.

alter table public.solicitudes
  add column dni_destinatario varchar(8) check (dni_destinatario ~ '^[0-9]{7,8}$'),
  add column dni_destinatario_frente_path varchar,
  add column dni_destinatario_dorso_path varchar;

-- `not valid`: las solicitudes para terceros anteriores no tienen DNI y no se revisan.
alter table public.solicitudes
  add constraint solicitudes_dni_tercero_check check (
    not es_para_tercero
    or (
      dni_destinatario is not null
      and dni_destinatario_frente_path is not null
      and dni_destinatario_dorso_path is not null
    )
  ) not valid;

-- Las columnas nuevas no se otorgan a `authenticated`: el donante es participante de la solicitud y no tiene que ver
-- el DNI del destinatario. El administrador lo lee con obtener_dni_tercero().
-- Las fotos van al bucket privado 'dni-verificacion', en la carpeta del solicitante (`{user_id}/terceros/...`).

create or replace function public.obtener_dni_tercero(p_solicitud_id uuid)
returns table (dni varchar, frente_path varchar, dorso_path varchar)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden ver el DNI del destinatario.' using errcode = '42501';
  end if;

  return query
  select s.dni_destinatario, s.dni_destinatario_frente_path, s.dni_destinatario_dorso_path
  from public.solicitudes s
  where s.id = p_solicitud_id;
end;
$$;

revoke execute on function public.obtener_dni_tercero(uuid) from public, anon;
grant execute on function public.obtener_dni_tercero(uuid) to authenticated;

-- Los avisos de la revisión hablan de la receta solo cuando hay una.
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
      case
        when new.receta_medica_url is null then
          format('Verificamos los datos de tu solicitud de %s. Ya podés coordinar la entrega con el donante.', v_medicamento)
        else
          format('Aprobamos tu receta de %s. Ya podés coordinar la entrega con el donante.', v_medicamento)
      end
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
      case
        when new.receta_medica_url is null then
          format('Rechazamos tu solicitud de %s y se canceló. Motivo: %s', v_medicamento, new.motivo_rechazo)
        else
          format('Rechazamos tu receta de %s y la solicitud se canceló. Motivo: %s', v_medicamento, new.motivo_rechazo)
      end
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

-- Igual que antes, pero también devuelve las fotos del DNI de los destinatarios de las solicitudes que se borran.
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
  v_dni_terceros jsonb := '[]'::jsonb;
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

  -- Fotos del DNI de los destinatarios de esas mismas solicitudes (rutas dentro de 'dni-verificacion').
  select coalesce(jsonb_agg(ruta), '[]'::jsonb)
  into v_dni_terceros
  from public.solicitudes s
  left join public.medicamentos m on m.id = s.medicamento_id
  cross join lateral (values (s.dni_destinatario_frente_path), (s.dni_destinatario_dorso_path)) as r(ruta)
  where r.ruta is not null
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

  return jsonb_build_object('fotos', v_fotos, 'recetas', v_recetas, 'dni', v_dni, 'dni_terceros', v_dni_terceros);
end;
$$;
