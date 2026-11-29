import { supabase } from './supabase.js';

/**
 * Trae los datos de la solicitud necesarios para su chat.
 * @param {string} solicitudId
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function obtenerSolicitudChat(solicitudId) {
    return supabase
        .from('solicitudes')
        .select('id, estado, receptor_id, medicamentos(nombre_comercial, user_id)')
        .eq('id', solicitudId)
        .maybeSingle();
}

/**
 * Lista quiénes participan en la solicitud (donante y receptor).
 * @param {string} solicitudId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarParticipantesSolicitud(solicitudId) {
    return supabase.rpc('participantes_solicitud', {
        p_solicitud_id: solicitudId,
    });
}

/**
 * Lista los mensajes de una solicitud, del más viejo al más nuevo.
 * @param {string} solicitudId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarMensajesSolicitud(solicitudId) {
    return supabase
        .from('solicitud_mensajes')
        .select('id, solicitud_id, user_id, mensaje, created_at')
        .eq('solicitud_id', solicitudId)
        .order('created_at', { ascending: true });
}

/**
 * Guarda un mensaje en el chat de una solicitud.
 * @param {string} solicitudId
 * @param {string} userId
 * @param {string} mensaje
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function insertarMensajeSolicitud(solicitudId, userId, mensaje) {
    return supabase
        .from('solicitud_mensajes')
        .insert({
            solicitud_id: solicitudId,
            user_id: userId,
            mensaje: mensaje,
        })
        .select('id, solicitud_id, user_id, mensaje, created_at')
        .single();
}

/**
 * @returns {() => void} Función que cancela la suscripción.
 */
export function suscribirMensajesSolicitud(solicitudId, alInsertar) {
    const canal = supabase
        .channel(`solicitud:${solicitudId}:mensajes`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'solicitud_mensajes',
                filter: `solicitud_id=eq.${solicitudId}`,
            },
            (payload) => {
                alInsertar(payload.new);
            },
        )
        .subscribe();

    // removeChannel además lo saca del cliente: al reabrir el chat se crea un canal nuevo.
    return () => supabase.removeChannel(canal);
}
