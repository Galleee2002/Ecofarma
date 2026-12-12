import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  MONTO_MAXIMO,
  MONTO_MINIMO,
  corsHeaders,
  crearPreferencia,
  obtenerSitioUrl,
  responder,
} from '../_shared/mercadopago.js';

const MENSAJE_ERROR_GENERAL = 'No pudimos iniciar el aporte. Intentá de nuevo en unos minutos.';
const MAXIMO_INICIADOS_POR_HORA = 10;
const MAXIMO_ANONIMOS_INICIADOS_POR_HORA = 60;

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

  // Se puede aportar sin cuenta. Si llega una sesión válida el aporte queda asociado a ella;
  // si no (sin token o con la clave anónima), es un aporte anónimo.
  const authorization = req.headers.get('Authorization') || '';
  const token = authorization.replace('Bearer ', '');
  let usuarioId = null;
  if (token !== '') {
    const { data: datosUsuario } = await supabase.auth.getUser(token);
    if (datosUsuario && datosUsuario.user) {
      usuarioId = datosUsuario.user.id;
    }
  }

  if (usuarioId !== null) {
    const { data: perfil, error: errorPerfil } = await supabase
      .from('profiles')
      .select('is_validado')
      .eq('id', usuarioId)
      .single();

    if (errorPerfil) {
      console.error(errorPerfil);
      return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
    }

    if (!perfil.is_validado) {
      return responder({ error: 'Tu cuenta está suspendida, no podés hacer aportes.' }, 403);
    }
  }

  let datos;
  try {
    datos = await req.json();
  } catch (errorJson) {
    console.error(errorJson);
    return responder({ error: 'Los datos enviados no son válidos.' }, 400);
  }

  const monto = datos.monto;
  if (!Number.isInteger(monto) || monto < MONTO_MINIMO || monto > MONTO_MAXIMO) {
    return responder(
      { error: `El monto tiene que ser un número entero de pesos, entre $${MONTO_MINIMO} y $${MONTO_MAXIMO}.` },
      400,
    );
  }

  const sitioUrl = obtenerSitioUrl();
  if (sitioUrl === '' || (Deno.env.get('MP_ACCESS_TOKEN') ?? '') === '') {
    console.error('Faltan MP_ACCESS_TOKEN o SITIO_URL (con https) en las variables de la función.');
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  // Tope de intentos sin completar para que no se llene la tabla.
  const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  let consultaConteo = supabase
    .from('aportes')
    .select('id', { count: 'exact', head: true })
    .eq('estado', 'iniciado')
    .gte('created_at', haceUnaHora);
  if (usuarioId !== null) {
    consultaConteo = consultaConteo.eq('user_id', usuarioId);
  } else {
    consultaConteo = consultaConteo.is('user_id', null);
  }
  const { count, error: errorConteo } = await consultaConteo;

  if (errorConteo) {
    console.error(errorConteo);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  const maximo = usuarioId !== null ? MAXIMO_INICIADOS_POR_HORA : MAXIMO_ANONIMOS_INICIADOS_POR_HORA;
  if ((count ?? 0) >= maximo) {
    return responder({ error: 'Se iniciaron muchos aportes seguidos. Esperá un rato e intentá de nuevo.' }, 429);
  }

  const { data: aporte, error: errorInsert } = await supabase
    .from('aportes')
    .insert({ user_id: usuarioId, monto: monto })
    .select('id')
    .single();

  if (errorInsert) {
    console.error(errorInsert);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  // No se manda notification_url: los avisos llegan a la URL configurada en Tus integraciones, que va firmada.
  const volver = `${sitioUrl}/aporte/resultado`;
  const resultado = await crearPreferencia(
    {
      items: [
        {
          id: aporte.id,
          title: 'Aporte a ecofarma',
          quantity: 1,
          unit_price: monto,
          currency_id: 'ARS',
        },
      ],
      external_reference: aporte.id,
      back_urls: { success: volver, pending: volver, failure: volver },
      auto_return: 'approved',
      statement_descriptor: 'ECOFARMA',
    },
    aporte.id,
  );

  const preferencia = resultado.preferencia;
  if (!resultado.ok || !preferencia || !preferencia.id || !preferencia.init_point) {
    console.error('Mercado Pago no creó la preferencia', resultado.estado, preferencia);
    await supabase.from('aportes').delete().eq('id', aporte.id);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 502);
  }

  const { error: errorActualizar } = await supabase
    .from('aportes')
    .update({ preferencia_id: preferencia.id })
    .eq('id', aporte.id);

  if (errorActualizar) {
    console.error(errorActualizar);
  }

  return responder({ aporte_id: aporte.id, url_pago: preferencia.init_point }, 201);
});
