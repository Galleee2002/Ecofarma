import { createClient } from 'npm:@supabase/supabase-js@2';
import { aplicarPagoAlAporte, firmaValida, obtenerPago, responder } from '../_shared/mercadopago.js';

// Mercado Pago llama a esta URL sin sesión de usuario: la autenticidad se prueba con la firma x-signature.
// Responde 200 en todo lo que no tiene sentido reintentar, y 500 solo si falló algo transitorio.
Deno.serve(async function (req) {
  if (req.method !== 'POST') {
    return responder({ error: 'Acción no permitida.' }, 405);
  }

  const url = new URL(req.url);
  let cuerpo = null;
  try {
    cuerpo = await req.json();
  } catch (_errorJson) {
    cuerpo = null;
  }

  const idDeLaUrl = url.searchParams.get('data.id') ?? '';
  const idDelCuerpo = cuerpo && cuerpo.data && cuerpo.data.id ? String(cuerpo.data.id) : '';

  const firmado = await firmaValida(req, idDeLaUrl, Deno.env.get('MP_WEBHOOK_SECRET') ?? '');
  if (!firmado) {
    return responder({ error: 'Firma no válida.' }, 401);
  }

  const tipo = url.searchParams.get('type') ?? (cuerpo && cuerpo.type) ?? '';
  const pagoId = idDeLaUrl !== '' ? idDeLaUrl : idDelCuerpo;
  if (tipo !== 'payment' || pagoId === '') {
    return responder({ ok: true }, 200);
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

  const { ok, estado, pago } = await obtenerPago(pagoId);
  if (!ok) {
    // 404: el pago no existe (por ejemplo el aviso de prueba del simulador). No tiene sentido reintentar.
    if (estado === 404) {
      console.error('Mercado Pago no tiene el pago', pagoId);
      return responder({ ok: true }, 200);
    }
    console.error('No se pudo consultar el pago', pagoId, estado);
    return responder({ error: 'No pudimos consultar el pago.' }, 500);
  }

  const referencia = pago && typeof pago.external_reference === 'string' ? pago.external_reference : '';
  if (referencia === '') {
    return responder({ ok: true }, 200);
  }

  const { data: aporte, error: errorAporte } = await supabase
    .from('aportes')
    .select('id, monto')
    .eq('id', referencia)
    .maybeSingle();

  if (errorAporte) {
    console.error(errorAporte);
    return responder({ error: 'No pudimos registrar el pago.' }, 500);
  }

  if (aporte === null) {
    return responder({ ok: true }, 200);
  }

  await aplicarPagoAlAporte(supabase, aporte, pago);
  return responder({ ok: true }, 200);
});
