import { MONTO_MAXIMO, MONTO_MINIMO } from '../constants/aportes.js';
import { formatearPesos } from '../lib/dinero.js';
import { leerMensajeDeError } from '../lib/erroresFuncion.js';
import { supabase } from './supabase.js';

const MENSAJE_ERROR_INICIAR = 'No pudimos iniciar el aporte. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_VERIFICAR = 'No pudimos confirmar tu pago. Intentá de nuevo en unos minutos.';

/**
 * Valida el monto de un aporte.
 * @param {number} monto
 * @returns {string} Mensaje de error, o `""` si es válido.
 */
export function validarMonto(monto) {
    if (!Number.isInteger(monto)) {
        return 'Ingresá un monto en pesos, sin centavos.';
    }

    if (monto < MONTO_MINIMO || monto > MONTO_MAXIMO) {
        return `El monto tiene que estar entre ${formatearPesos(MONTO_MINIMO)} y ${formatearPesos(MONTO_MAXIMO)}.`;
    }

    return '';
}

/**
 * Crea el aporte y la preferencia de Checkout Pro mediante la función `crear-aporte`.
 * @param {number} monto Pesos enteros.
 * @returns {Promise<{ ok: boolean, urlPago?: string, error?: string }>}
 */
export async function iniciarAporte(monto) {
    const errorValidacion = validarMonto(monto);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('crear-aporte', {
        body: { monto },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_INICIAR);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || typeof respuesta.url_pago !== 'string' || respuesta.url_pago === '') {
        return { ok: false, error: MENSAJE_ERROR_INICIAR };
    }

    return { ok: true, urlPago: respuesta.url_pago };
}

/**
 * Pide al servidor que confirme el pago de un aporte con Mercado Pago, mediante la función `verificar-aporte`.
 * @param {string} aporteId
 * @param {string} pagoId Id del pago que devolvió Mercado Pago; vacío si no volvió ninguno.
 * @returns {Promise<{ ok: boolean, aporte?: { estado: string, monto: number }, error?: string }>}
 */
export async function verificarAporte(aporteId, pagoId) {
    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('verificar-aporte', {
        body: { aporte_id: aporteId, pago_id: pagoId },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_VERIFICAR);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || typeof respuesta.estado !== 'string') {
        return { ok: false, error: MENSAJE_ERROR_VERIFICAR };
    }

    return { ok: true, aporte: { estado: respuesta.estado, monto: respuesta.monto } };
}
