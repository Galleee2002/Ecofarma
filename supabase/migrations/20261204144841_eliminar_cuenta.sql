-- Eliminación de cuentas por el admin. La función la llama la edge function `eliminar-cuenta` con service role.
-- Prepara la base antes de borrar el usuario de auth.users (el borrado en cascada no alcanza por las claves `restrict`
-- y no libera los medicamentos reservados por el usuario) y devuelve las rutas de Storage que hay que borrar.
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
    and s.estado in ('pendiente_coordinacion', 'en_camino')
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

revoke execute on function public.preparar_eliminacion_cuenta(uuid) from public, anon, authenticated;

grant execute on function public.preparar_eliminacion_cuenta(uuid) to service_role;
