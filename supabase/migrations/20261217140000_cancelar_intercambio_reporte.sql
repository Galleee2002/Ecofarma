-- Al aceptar un reporte, además de suspender la cuenta se cancela el intercambio del chat reportado (si sigue activo)
-- y el medicamento vuelve al catálogo. cancelada_por queda con el administrador: como no es ninguno de los
-- participantes, el trigger notificar_cambio_estado_solicitud les avisa a los dos. motivo_rechazo no se completa
-- para no caer en el aviso de receta rechazada.
create or replace function public.resolver_reporte(p_reporte_id bigint, p_aceptar boolean, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_reportado_id uuid;
  v_solicitud_id uuid;
  v_medicamento_id uuid;
  v_rol varchar;
  v_validado boolean;
  v_hasta timestamptz;
begin
  select r.reportado_id, r.solicitud_id into v_reportado_id, v_solicitud_id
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

    -- Intercambio del chat reportado: se cancela si sigue activo y el medicamento vuelve a estar disponible.
    if v_solicitud_id is not null then
      update public.solicitudes
      set estado = 'cancelado',
          cancelada_por = (select auth.uid())
      where id = v_solicitud_id
        and estado in ('pendiente_receta', 'pendiente_coordinacion', 'en_camino')
      returning medicamento_id into v_medicamento_id;

      if found then
        update public.medicamentos
        set estado = 'disponible'
        where id = v_medicamento_id
          and estado = 'reservado';
      end if;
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
