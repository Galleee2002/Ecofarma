import { createClient } from 'npm:@supabase/supabase-js@2';

const MENSAJE_ERROR_GENERAL = 'No pudimos eliminar la cuenta. Intentá de nuevo en unos minutos.';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(cuerpo, estado) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      'Access-Control-Allow-Origin': corsHeaders['Access-Control-Allow-Origin'],
      'Access-Control-Allow-Headers': corsHeaders['Access-Control-Allow-Headers'],
      'Access-Control-Allow-Methods': corsHeaders['Access-Control-Allow-Methods'],
      'Content-Type': 'application/json',
    },
  });
}

function limpiarTexto(valor) {
  if (typeof valor !== 'string') {
    return '';
  }
  return valor.trim();
}

// Borra los archivos de un bucket. Si falla, solo se registra: la cuenta ya no existe y los archivos quedan huérfanos.
async function borrarArchivosHuerfanos(supabase, bucket, rutas) {
  const validas = rutas.filter((ruta) => typeof ruta === 'string' && ruta !== '');
  if (validas.length === 0) {
    return;
  }
  const { error } = await supabase.storage.from(bucket).remove(validas);
  if (error) {
    console.error(`No se pudieron borrar archivos de ${bucket}:`, error);
  }
}

Deno.serve(async function (req) {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return responder({ error: 'Acción no permitida.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const authorization = req.headers.get('Authorization') || '';
  const token = authorization.replace('Bearer ', '');
  if (token === '') {
    return responder({ error: 'Tenés que iniciar sesión para eliminar cuentas.' }, 401);
  }

  const { data: datosUsuario, error: errorUsuario } = await supabase.auth.getUser(token);
  if (errorUsuario || !datosUsuario.user) {
    console.error(errorUsuario);
    return responder({ error: 'Tenés que iniciar sesión para eliminar cuentas.' }, 401);
  }
  const administrador = datosUsuario.user;

  const { data: perfilAdmin, error: errorPerfilAdmin } = await supabase
    .from('profiles')
    .select('rol, is_validado')
    .eq('id', administrador.id)
    .single();

  if (errorPerfilAdmin) {
    console.error(errorPerfilAdmin);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  if (perfilAdmin.rol !== 'admin' || !perfilAdmin.is_validado) {
    return responder({ error: 'Solo los administradores pueden eliminar cuentas.' }, 403);
  }

  let datos;
  try {
    datos = await req.json();
  } catch (errorJson) {
    console.error(errorJson);
    return responder({ error: 'Los datos enviados no son válidos.' }, 400);
  }

  const usuarioId = limpiarTexto(datos.usuario_id);
  if (usuarioId === '') {
    return responder({ error: 'No se indicó la cuenta a eliminar.' }, 400);
  }

  if (usuarioId === administrador.id) {
    return responder({ error: 'No podés eliminar tu propia cuenta.' }, 400);
  }

  const { data: perfilObjetivo, error: errorObjetivo } = await supabase
    .from('profiles')
    .select('rol')
    .eq('id', usuarioId)
    .maybeSingle();

  if (errorObjetivo) {
    console.error(errorObjetivo);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  if (perfilObjetivo === null) {
    return responder({ error: 'No encontramos la cuenta.' }, 404);
  }

  if (perfilObjetivo.rol === 'admin') {
    return responder({ error: 'Primero quitale el rol de administrador.' }, 409);
  }

  // Prepara la base (libera reservas y borra solicitudes sobre sus medicamentos) y devuelve las rutas de Storage.
  const { data: rutas, error: errorPreparar } = await supabase.rpc('preparar_eliminacion_cuenta', {
    p_usuario_id: usuarioId,
  });

  if (errorPreparar) {
    console.error(errorPreparar);
    if (errorPreparar.code === 'P0001') {
      return responder({ error: errorPreparar.message }, 409);
    }
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  // El borrado en cascada elimina perfil, medicamentos restantes, solicitudes y mensajes.
  // Si falla aquí, la función se puede reintentar: la preparación es idempotente.
  const { error: errorBorrar } = await supabase.auth.admin.deleteUser(usuarioId);
  if (errorBorrar) {
    console.error(errorBorrar);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  await borrarArchivosHuerfanos(supabase, 'fotos-envases', rutas.fotos ?? []);
  await borrarArchivosHuerfanos(supabase, 'recetas-medicas', rutas.recetas ?? []);
  await borrarArchivosHuerfanos(supabase, 'dni-verificacion', [
    rutas.dni?.frente,
    rutas.dni?.dorso,
    ...(rutas.dni_terceros ?? []),
  ]);

  return responder({ ok: true }, 200);
});
