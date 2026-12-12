-- Avisos de cuenta y donaciones.
-- Suma a las notificaciones los avisos que no dependen de una solicitud (bienvenida, perfil, DNI,
-- moderación de donaciones) y el aviso de donación completada para el donante.
-- Igual que los anteriores, los crean triggers de la base: el cliente nunca inserta.

-- Los avisos de cuenta no tienen solicitud.
alter table public.notificaciones
  alter column solicitud_id drop not null;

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
    'verificacion_rechazada'
  ));

-- Los avisos que nacen de una solicitud siguen exigiendo su solicitud: el frontend arma el enlace al chat con ella.
alter table public.notificaciones
  add constraint notificaciones_solicitud_requerida_check check (
    tipo not in ('nueva_solicitud', 'nuevo_mensaje', 'solicitud_cancelada', 'entrega_confirmada', 'donacion_completada')
    or solicitud_id is not null
  );

-- Cambio de estado de la solicitud: ahora la entrega confirmada también le avisa al donante.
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

    insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
    values (
      v_donante_id,
      new.id,
      'donacion_completada',
      format('Se confirmó la entrega de tu donación de %s. Gracias por aportar a una salud más accesible.', v_medicamento)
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

-- Moderación: avisa al donante cuando su donación se publica o se rechaza.
-- Se compara con old.estado para no avisar "aprobada" cuando una solicitud cancelada libera el medicamento
-- (reservado -> disponible).
create or replace function public.notificar_estado_donacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.estado = 'disponible' and old.estado = 'pendiente_revision' then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.user_id,
      'donacion_aprobada',
      format('Tu donación de %s ya está publicada en el catálogo.', new.nombre_comercial)
    );
  elsif new.estado = 'rechazado' and old.estado in ('pendiente_revision', 'disponible') then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.user_id,
      'donacion_rechazada',
      format('Tu donación de %s fue rechazada. Motivo: %s', new.nombre_comercial, coalesce(new.motivo_rechazo, 'no especificado'))
    );
  end if;

  return new;
end;
$$;

create trigger medicamentos_notificar_estado
  after update of estado on public.medicamentos
  for each row
  when (old.estado is distinct from new.estado)
  execute function public.notificar_estado_donacion();

-- Bienvenida: se crea junto con el perfil.
create or replace function public.notificar_bienvenida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notificaciones (user_id, tipo, mensaje)
  values (
    new.id,
    'bienvenida',
    'Donás, recibís y conectás con quienes más lo necesitan. Juntos podemos hacer la diferencia.'
  );

  return new;
end;
$$;

create trigger profiles_notificar_bienvenida
  after insert on public.profiles
  for each row execute function public.notificar_bienvenida();

-- Perfil actualizado: el formulario envía todas las columnas siempre, por eso se compara cada una.
create or replace function public.notificar_perfil_actualizado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notificaciones (user_id, tipo, mensaje)
  values (
    new.id,
    'perfil_actualizado',
    'Recordá mantener tus datos al día para recibir notificaciones y coordinar entregas sin problemas.'
  );

  return new;
end;
$$;

create trigger profiles_notificar_perfil_actualizado
  after update of name, dni, telefono, provincia, direccion, localidad on public.profiles
  for each row
  when (
    old.name is distinct from new.name
    or old.dni is distinct from new.dni
    or old.telefono is distinct from new.telefono
    or old.provincia is distinct from new.provincia
    or old.direccion is distinct from new.direccion
    or old.localidad is distinct from new.localidad
  )
  execute function public.notificar_perfil_actualizado();

-- Verificación del DNI: fotos recibidas (las envía el usuario) y resolución del administrador.
create or replace function public.notificar_verificacion_dni()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.dni_estado = 'pendiente'
     and new.dni_frente_path is not null
     and new.dni_frente_path is distinct from old.dni_frente_path then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.id,
      'verificacion_pendiente',
      'Recibimos las fotos de tu DNI. Te avisamos cuando las revisemos.'
    );
  elsif old.dni_estado = 'pendiente' and new.dni_estado = 'aprobado' then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.id,
      'verificacion_aprobada',
      'Verificamos tu DNI. Ya podés donar y solicitar medicamentos.'
    );
  elsif old.dni_estado = 'pendiente' and new.dni_estado = 'rechazado' then
    insert into public.notificaciones (user_id, tipo, mensaje)
    values (
      new.id,
      'verificacion_rechazada',
      'No pudimos verificar tu DNI. Volvé a subir las fotos del frente y del dorso.'
    );
  end if;

  return new;
end;
$$;

create trigger profiles_notificar_verificacion_dni
  after update of dni_estado, dni_frente_path on public.profiles
  for each row
  when (
    old.dni_estado is distinct from new.dni_estado
    or old.dni_frente_path is distinct from new.dni_frente_path
  )
  execute function public.notificar_verificacion_dni();

-- Las funciones solo las ejecutan los triggers. notificar_cambio_estado_solicitud conserva los permisos que ya tenía.
revoke execute on function
  public.notificar_estado_donacion(),
  public.notificar_bienvenida(),
  public.notificar_perfil_actualizado(),
  public.notificar_verificacion_dni()
from public, anon, authenticated;
