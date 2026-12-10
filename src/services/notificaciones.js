import { supabase } from './supabase.js';

const COLUMNAS = 'id, solicitud_id, tipo, mensaje, leida, created_at';

/**
 * Lista las últimas notificaciones del usuario, de la más nueva a la más vieja.
 * @param {string} userId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarNotificaciones(userId) {
    return supabase
        .from('notificaciones')
        .select(COLUMNAS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
}

/**
 * Marca una notificación como leída.
 * @param {number} id
 * @returns {Promise<{ data: null, error: object | null }>}
 */
export async function marcarNotificacionLeida(id) {
    return supabase.from('notificaciones').update({ leida: true }).eq('id', id);
}

/**
 * Marca como leídas todas las notificaciones pendientes del usuario.
 * @param {string} userId
 * @returns {Promise<{ data: null, error: object | null }>}
 */
export async function marcarTodasLeidas(userId) {
    return supabase.from('notificaciones').update({ leida: true }).eq('user_id', userId).eq('leida', false);
}

/**
 * Marca como leídas las notificaciones del usuario sobre una solicitud (al abrir su chat).
 * @param {string} userId
 * @param {string} solicitudId
 * @returns {Promise<{ data: null, error: object | null }>}
 */
export async function marcarLeidasDeSolicitud(userId, solicitudId) {
    return supabase
        .from('notificaciones')
        .update({ leida: true })
        .eq('user_id', userId)
        .eq('solicitud_id', solicitudId)
        .eq('leida', false);
}

/**
 * Escucha en vivo las notificaciones nuevas del usuario.
 * @param {string} userId
 * @param {(notificacion: object) => void} alInsertar
 * @returns {() => void} Función que cancela la suscripción.
 */
export function suscribirNotificaciones(userId, alInsertar) {
    const canal = supabase
        .channel(`usuario:${userId}:notificaciones`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'notificaciones',
                filter: `user_id=eq.${userId}`,
            },
            (payload) => {
                alInsertar(payload.new);
            },
        )
        .subscribe();

    return () => supabase.removeChannel(canal);
}
