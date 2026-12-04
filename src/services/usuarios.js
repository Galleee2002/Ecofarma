import { leerMensajeDeError } from '../lib/erroresFuncion.js';
import { mensajeDeErrorRpc } from '../lib/erroresRpc.js';
import { supabase } from './supabase.js';

const MENSAJE_ERROR_SUSPENSION = 'No pudimos cambiar el estado de la cuenta. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_ROL = 'No pudimos cambiar el rol de la cuenta. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_ELIMINAR = 'No pudimos eliminar la cuenta. Intentá de nuevo en unos minutos.';

/**
 * Lista las cuentas con su email (RPC `listar_usuarios`, solo administradores).
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarUsuarios() {
    return supabase.rpc('listar_usuarios');
}

/**
 * Suspende o reactiva una cuenta (RPC `cambiar_suspension_usuario`).
 * @param {string} usuarioId
 * @param {boolean} suspendido
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function cambiarSuspension(usuarioId, suspendido) {
    const { error } = await supabase.rpc('cambiar_suspension_usuario', {
        p_usuario_id: usuarioId,
        p_suspendido: suspendido,
    });

    if (error) {
        console.error(error);
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_SUSPENSION) };
    }

    return { ok: true };
}

/**
 * Da o quita el rol de administrador (RPC `cambiar_rol_usuario`).
 * @param {string} usuarioId
 * @param {'user' | 'admin'} rol
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function cambiarRol(usuarioId, rol) {
    const { error } = await supabase.rpc('cambiar_rol_usuario', {
        p_usuario_id: usuarioId,
        p_rol: rol,
    });

    if (error) {
        console.error(error);
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_ROL) };
    }

    return { ok: true };
}

/**
 * Elimina la cuenta y todos sus datos mediante la función `eliminar-cuenta`. No se puede deshacer.
 * @param {string} usuarioId
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function eliminarCuenta(usuarioId) {
    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('eliminar-cuenta', {
        body: {
            usuario_id: usuarioId,
        },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_ELIMINAR);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || respuesta.ok !== true) {
        return { ok: false, error: MENSAJE_ERROR_ELIMINAR };
    }

    return { ok: true };
}
