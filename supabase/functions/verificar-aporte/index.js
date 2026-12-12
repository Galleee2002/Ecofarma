import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  aplicarPagoAlAporte,
  buscarPagosDeAporte,
  corsHeaders,
  limpiarTexto,
  obtenerPago,
  responder,
} from '../_shared/mercadopago.js';

const MENSAJE_ERROR_GENERAL = 'No pudimos confirmar tu pago. Intentá de nuevo en unos minutos.';

// Elige el pago que define el estado del aporte: uno aprobado si hay, si no el más reciente.
function elegirPago(pagos) {
  const aprobado = pagos.find((pago) => pago.status === 'approved');
  if (aprobado) {
    return aprobado;
  }
  return pagos[0] ?? null;
}

// Funciona sin sesión: el id del aporte (uuid) solo lo conoce quien lo creó y la respuesta no trae datos personales.
// La página de resultado llama a esta función al volver de Mercado Pago. No confía en lo que traen
// los parámetros de la URL: consulta el pago a Mercado Pago y lo valida contra el aporte.
Deno.serve(async function (req) {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return responder({ error: 'Acción no permitida.' }, 405);
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

  let datos;
  try {
    datos = await req.json();
  } catch (errorJson) {
    console.error(errorJson);
    return responder({ error: 'Los datos enviados no son válidos.' }, 400);
  }

  const aporteId = limpiarTexto(datos.aporte_id);
  const pagoId = limpiarTexto(datos.pago_id);
  if (aporteId === '') {
    return responder({ error: 'No se indicó el aporte.' }, 400);
  }

  const { data: aporte, error: errorAporte } = await supabase
    .from('aportes')
    .select('id, monto, estado')
    .eq('id', aporteId)
    .maybeSingle();

  if (errorAporte) {
    console.error(errorAporte);
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
  }

  if (aporte === null) {
    return responder({ error: 'No encontramos ese aporte.' }, 404);
  }

  let pago = null;
  if (pagoId !== '') {
    const consulta = await obtenerPago(pagoId);
    if (consulta.ok) {
      pago = consulta.pago;
    } else {
      console.error('No se pudo consultar el pago', pagoId, consulta.estado);
    }
  } else {
    const busqueda = await buscarPagosDeAporte(aporte.id);
    pago = elegirPago(busqueda.pagos);
  }

  let estado = aporte.estado;
  if (pago !== null) {
    const aplicado = await aplicarPagoAlAporte(supabase, aporte, pago);
    if (aplicado !== null) {
      estado = aplicado;
    }
  }

  return responder({ estado: estado, monto: aporte.monto }, 200);
});
