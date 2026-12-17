import { mensajeDeErrorRpc } from '../lib/erroresRpc.js';
import { supabase } from './supabase.js';

export const LARGO_MAXIMO_MOTIVO_REPORTE = 500;

const MENSAJE_ERROR_REPORTAR = 'No pudimos enviar el reporte. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_RESOLVER = 'No pudimos resolver el reporte. Intentá de nuevo en unos minutos.';

/**
 * Valida el motivo de un reporte o de una suspensión.
 * @param {string} motivo
 * @returns {string} Mensaje de error, o '' si es válido.
 */
export function validarMotivoReporte(motivo) {
    const texto = motivo.trim();
    if (texto === '') {
        return 'Escribí el motivo.';
    }
    if (texto.length > LARGO_MAXIMO_MOTIVO_REPORTE) {
        return `El motivo puede tener hasta ${LARGO_MAXIMO_MOTIVO_REPORTE} caracteres.`;
    }
    return '';
}

/**
 * Reporta un mensaje del chat de una solicitud (RPC `reportar_mensaje`).
 * @param {number} mensajeId
 * @param {string} motivo
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function reportarMensaje(mensajeId, motivo) {
    const errorValidacion = validarMotivoReporte(motivo);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const { error } = await supabase.rpc('reportar_mensaje', {
        p_mensaje_id: mensajeId,
        p_motivo: motivo.trim(),
    });

    if (error) {
        console.error(error);
        // Acá un 42501 es una sesión vencida, no la falta de permisos de administrador.
        if (error.code === 'P0001') {
            return { ok: false, error: error.message };
        }
        return { ok: false, error: MENSAJE_ERROR_REPORTAR };
    }

    return { ok: true };
}

/**
 * Lista los reportes recibidos por una cuenta, primero los pendientes (RPC `listar_reportes_usuario`, solo administradores).
 * @param {string} usuarioId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarReportesUsuario(usuarioId) {
    return supabase.rpc('listar_reportes_usuario', {
        p_usuario_id: usuarioId,
    });
}

/**
 * Acepta un reporte (suspende la cuenta 7 días con el motivo dado) o lo descarta (RPC `resolver_reporte`).
 * @param {number} reporteId
 * @param {boolean} aceptar
 * @param {string} motivo Motivo de la suspensión que ve el usuario; se ignora al descartar.
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function resolverReporte(reporteId, aceptar, motivo) {
    if (aceptar) {
        const errorValidacion = validarMotivoReporte(motivo);
        if (errorValidacion !== '') {
            return { ok: false, error: errorValidacion };
        }
    }

    const { data, error } = await supabase.rpc('resolver_reporte', {
        p_reporte_id: reporteId,
        p_aceptar: aceptar,
        p_motivo: aceptar ? motivo.trim() : '',
    });

    if (error) {
        console.error(error);
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_RESOLVER) };
    }

    if (data !== true) {
        return { ok: false, error: 'Otro administrador ya resolvió este reporte.' };
    }

    return { ok: true };
}
