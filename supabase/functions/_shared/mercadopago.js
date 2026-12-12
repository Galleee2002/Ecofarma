// Código compartido por las funciones de aportes. Habla con la API de Mercado Pago por HTTP:
// el Access Token es secreto y solo vive en las variables de las edge functions.

const API = 'https://api.mercadopago.com';

export const MONTO_MINIMO = 500;
export const MONTO_MAXIMO = 100000;

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function responder(cuerpo, estado) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function limpiarTexto(valor) {
  if (typeof valor !== 'string') {
    return '';
  }
  return valor.trim();
}

/** URL pública del sitio, sin barra final. Vacía si falta o no es https. */
export function obtenerSitioUrl() {
  const url = (Deno.env.get('SITIO_URL') ?? '').trim().replace(/\/+$/, '');
  if (!url.startsWith('https://')) {
    return '';
  }
  return url;
}

async function pedir(ruta, opciones = {}) {
  const token = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
  const respuesta = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opciones.headers ?? {}),
    },
  });
  let cuerpo = null;
  try {
    cuerpo = await respuesta.json();
  } catch (_errorLectura) {
    cuerpo = null;
  }
  return { estado: respuesta.status, ok: respuesta.ok, cuerpo };
}

/** Crea la preferencia de Checkout Pro. Devuelve `{ ok, preferencia }`. */
export function crearPreferencia(preferencia, claveIdempotencia) {
  return pedir('/checkout/preferences', {
    method: 'POST',
    headers: { 'X-Idempotency-Key': claveIdempotencia },
    body: JSON.stringify(preferencia),
  }).then((r) => ({ ok: r.ok, estado: r.estado, preferencia: r.cuerpo }));
}

/** Trae un pago por id. Devuelve `{ ok, estado, pago }`; `estado` es el HTTP de Mercado Pago. */
export function obtenerPago(pagoId) {
  return pedir(`/v1/payments/${encodeURIComponent(pagoId)}`).then((r) => ({
    ok: r.ok,
    estado: r.estado,
    pago: r.cuerpo,
  }));
}

/** Busca los pagos de un aporte por su `external_reference`, del más nuevo al más viejo. */
export async function buscarPagosDeAporte(aporteId) {
  const parametros = new URLSearchParams({
    external_reference: aporteId,
    sort: 'date_created',
    criteria: 'desc',
  });
  const r = await pedir(`/v1/payments/search?${parametros.toString()}`);
  if (!r.ok || !r.cuerpo || !Array.isArray(r.cuerpo.results)) {
    return { ok: false, pagos: [] };
  }
  return { ok: true, pagos: r.cuerpo.results };
}

const ESTADOS_PAGO = {
  approved: 'aprobado',
  authorized: 'pendiente',
  pending: 'pendiente',
  in_process: 'pendiente',
  in_mediation: 'pendiente',
  rejected: 'rechazado',
  cancelled: 'rechazado',
  refunded: 'devuelto',
  charged_back: 'devuelto',
};

/** Traduce el estado de Mercado Pago al del aporte. `null` si no lo conocemos. */
export function traducirEstadoPago(estadoMp) {
  return ESTADOS_PAGO[estadoMp] ?? null;
}

/**
 * Verifica que el pago corresponda al aporte (referencia, moneda y monto) y lo aplica.
 * Devuelve el estado final del aporte, o `null` si el pago no corresponde o no se pudo aplicar.
 */
export async function aplicarPagoAlAporte(supabase, aporte, pago) {
  const estado = traducirEstadoPago(pago.status);
  const coincide =
    estado !== null &&
    pago.external_reference === aporte.id &&
    pago.currency_id === 'ARS' &&
    Number(pago.transaction_amount) === aporte.monto;

  if (!coincide) {
    console.error('El pago no corresponde al aporte', {
      aporte: aporte.id,
      pago: pago.id,
      estado: pago.status,
      referencia: pago.external_reference,
    });
    return null;
  }

  const { data, error } = await supabase.rpc('aplicar_pago_aporte', {
    p_aporte_id: aporte.id,
    p_pago_id: String(pago.id),
    p_estado: estado,
  });

  if (error) {
    console.error(error);
    return null;
  }
  return data;
}

function aHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function sonIguales(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) {
    diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diferencia === 0;
}

/**
 * Valida el header `x-signature` de un webhook: HMAC-SHA256 en hexadecimal de
 * `id:<data.id en minúsculas>;request-id:<x-request-id>;ts:<ts>;` con la clave secreta de la aplicación.
 * Si falta alguno de los datos, ese par se omite del manifest.
 */
export async function firmaValida(req, dataId, secreto) {
  const encabezado = req.headers.get('x-signature') ?? '';
  const requestId = req.headers.get('x-request-id') ?? '';
  if (encabezado === '' || secreto === '') {
    return false;
  }

  let ts = '';
  let v1 = '';
  for (const parte of encabezado.split(',')) {
    const [clave, ...resto] = parte.split('=');
    const valor = resto.join('=').trim();
    if (clave.trim() === 'ts') {
      ts = valor;
    }
    if (clave.trim() === 'v1') {
      v1 = valor;
    }
  }
  if (ts === '' || v1 === '') {
    return false;
  }

  let manifest = '';
  if (dataId !== '') {
    manifest += `id:${dataId.toLowerCase()};`;
  }
  if (requestId !== '') {
    manifest += `request-id:${requestId};`;
  }
  manifest += `ts:${ts};`;

  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const firma = aHex(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(manifest)));
  return sonIguales(firma, v1.toLowerCase());
}
