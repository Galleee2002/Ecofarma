-- El donante elimina una donación propia mientras sigue disponible. Se borran también sus
-- solicitudes canceladas (y por cascade, sus mensajes), todo en la misma transacción.
-- Devuelve las URLs de las fotos para borrarlas de Storage, o null si la donación no se puede eliminar.
create or replace function public.eliminar_donacion(p_medicamento_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fotos jsonb;
begin
  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and is_validado
  ) then
    raise exception 'La cuenta no está habilitada.' using errcode = '42501';
  end if;

  -- El bloqueo de la fila evita que se reserve mientras se elimina.
  select fotos_envase into v_fotos
  from public.medicamentos
  where id = p_medicamento_id
    and user_id = (select auth.uid())
    and estado = 'disponible'
  for update;

  if not found then
    return null;
  end if;

  -- Si quedara una solicitud en otro estado, la clave foránea aborta la eliminación completa.
  delete from public.solicitudes
  where medicamento_id = p_medicamento_id
    and estado = 'cancelado';

  delete from public.medicamentos
  where id = p_medicamento_id;

  return v_fotos;
end;
$$;

revoke execute on function public.eliminar_donacion(uuid) from public, anon;

grant execute on function public.eliminar_donacion(uuid) to authenticated;
