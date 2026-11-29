import { obtenerExtension } from '../lib/archivos.js';
import { leerMensajeDeError } from '../lib/erroresFuncion.js';
import { borrarArchivos, obtenerUrlArchivo, subirArchivo } from './storage.js';
import { supabase } from './supabase.js';

const TAMANIO_MAXIMO_RECETA = 5 * 1024 * 1024;
const TIPOS_DE_RECETA = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET_RECETAS = 'recetas-medicas';
const MENSAJE_ERROR_CREAR = 'No pudimos crear la solicitud. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_CONFIRMAR = 'No pudimos confirmar la entrega. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_CANCELAR = 'No pudimos cancelar la solicitud. Intentá de nuevo en unos minutos.';

/**
 * Valida los datos de una solicitud y, si hace falta, la receta.
 * @param {object} datos
 * @param {File | null} archivoReceta
 * @returns {string} Mensaje de error, o `""` si es válida.
 */
export function validarSolicitud(datos, archivoReceta) {
    if (datos.aceptoDdjj !== true) {
        return 'Tenés que aceptar la Declaración Jurada para solicitar el medicamento.';
    }

    if (typeof datos.motivo !== 'string' || datos.motivo.trim() === '') {
        return 'Indicá el motivo de la solicitud.';
    }

    if (datos.esParaTercero === true && datos.nombreDestinatario.trim() === '') {
        return 'Indicá el nombre de la persona para quien pedís el medicamento.';
    }

    if (datos.requiereReceta === true && archivoReceta === null) {
        return 'Este medicamento requiere la foto de una receta médica.';
    }

    if (archivoReceta !== null) {
        if (!TIPOS_DE_RECETA.includes(archivoReceta.type)) {
            return 'La receta tiene que ser una imagen JPG, PNG o WEBP.';
        }
        if (archivoReceta.size > TAMANIO_MAXIMO_RECETA) {
            return 'La foto de la receta puede pesar como máximo 5 MB.';
        }
    }

    return '';
}

/**
 * Trae el código de confirmación de la solicitud. Solo lo recibe el receptor.
 * @param {string} solicitudId
 * @returns {Promise<{ data: string | null, error: object | null }>}
 */
export async function obtenerCodigoConfirmacion(solicitudId) {
    return supabase.rpc('obtener_codigo_confirmacion', {
        p_solicitud_id: solicitudId,
    });
}

/**
 * Lista las solicitudes del usuario.
 * @param {string} userId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarMisSolicitudes(userId) {
    return supabase
        .from('solicitudes')
        .select('id, estado, created_at, fecha_entrega, es_para_tercero, nombre_destinatario_final, medicamentos(nombre_comercial, principio_activo)')
        .eq('receptor_id', userId)
        .order('created_at', { ascending: false });
}

/**
 * Sube la receta (si hace falta) y crea la solicitud mediante la función `crear-solicitud`.
 * @param {string} userId
 * @param {object} datos
 * @param {File | null} archivoReceta
 * @returns {Promise<{ ok: boolean, respuesta?: object, error?: string }>}
 */
export async function crearSolicitudEnServidor(userId, datos, archivoReceta) {
    const errorValidacion = validarSolicitud(datos, archivoReceta);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    let rutaReceta = '';
    let urlReceta = '';

    if (archivoReceta !== null) {
        rutaReceta = `${userId}/${crypto.randomUUID()}.${obtenerExtension(archivoReceta)}`;

        const { error: errorSubida } = await subirArchivo(rutaReceta, archivoReceta, BUCKET_RECETAS);
        if (errorSubida) {
            console.error(errorSubida);
            return {
                ok: false,
                error: 'No pudimos subir la foto de la receta. Intentá de nuevo en unos minutos.',
            };
        }

        urlReceta = obtenerUrlArchivo(rutaReceta, BUCKET_RECETAS);
    }

    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('crear-solicitud', {
        body: {
            medicamento_id: datos.medicamentoId,
            acepto_ddjj_receptor: true,
            es_para_tercero: datos.esParaTercero === true,
            nombre_destinatario_final: datos.esParaTercero === true ? datos.nombreDestinatario.trim() : '',
            motivo: datos.motivo.trim(),
            receta_medica_url: urlReceta,
        },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_CREAR);
        await borrarArchivos([rutaReceta], BUCKET_RECETAS);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || !respuesta.id) {
        await borrarArchivos([rutaReceta], BUCKET_RECETAS);
        return { ok: false, error: MENSAJE_ERROR_CREAR };
    }

    return { ok: true, respuesta };
}

/**
 * Confirma la entrega con el código de 6 dígitos mediante la función `confirmar-entrega`.
 * @param {string} solicitudId
 * @param {string} codigo
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function confirmarEntregaEnServidor(solicitudId, codigo) {
    const codigoLimpio = codigo.trim();
    if (!/^[0-9]{6}$/.test(codigoLimpio)) {
        return { ok: false, error: 'El código tiene que tener 6 dígitos.' };
    }

    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('confirmar-entrega', {
        body: {
            solicitud_id: solicitudId,
            codigo: codigoLimpio,
        },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_CONFIRMAR);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || respuesta.ok !== true) {
        return { ok: false, error: MENSAJE_ERROR_CONFIRMAR };
    }

    return { ok: true };
}

/**
 * Cancela la solicitud mediante la función `cancelar-solicitud`.
 * @param {string} solicitudId
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function cancelarSolicitudEnServidor(solicitudId) {
    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('cancelar-solicitud', {
        body: {
            solicitud_id: solicitudId,
        },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_CANCELAR);
        return { ok: false, error: mensaje };
    }

    if (!respuesta || respuesta.ok !== true) {
        return { ok: false, error: MENSAJE_ERROR_CANCELAR };
    }

    return { ok: true };
}
