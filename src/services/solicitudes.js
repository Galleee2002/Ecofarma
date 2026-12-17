import { obtenerExtension } from '../lib/archivos.js';
import { leerMensajeDeError } from '../lib/erroresFuncion.js';
import { mensajeDeErrorRpc } from '../lib/erroresRpc.js';
import { borrarArchivos, obtenerRutaDeUrl, obtenerUrlArchivo, obtenerUrlFirmada, subirArchivo } from './storage.js';
import { supabase } from './supabase.js';
import { borrarFotosDni, subirFotosDni, validarFotosDni, validarNumeroDni } from './verificacionDni.js';

const TAMANIO_MAXIMO_RECETA = 5 * 1024 * 1024;
const TIPOS_DE_RECETA = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET_RECETAS = 'recetas-medicas';
const SEGUNDOS_URL_RECETA = 30 * 60;
const MENSAJE_ERROR_CREAR = 'No pudimos crear la solicitud. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_CONFIRMAR = 'No pudimos confirmar la entrega. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_CANCELAR = 'No pudimos cancelar la solicitud. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_VALIDAR_RECETA = 'No pudimos guardar la revisión de la receta. Intentá de nuevo en unos minutos.';
const MENSAJE_RECETA_DESACTUALIZADA = 'Esta receta ya no espera revisión: la revisaron o el solicitante canceló. Recargá la página.';

/**
 * Valida los datos de una solicitud y, si hace falta, la receta y el DNI del destinatario.
 * @param {object} datos
 * @param {{ receta: File | null, dniFrente: File | null, dniDorso: File | null }} archivos
 * @returns {string} Mensaje de error, o `""` si es válida.
 */
export function validarSolicitud(datos, archivos) {
    const archivoReceta = archivos.receta;

    if (datos.aceptoDdjj !== true) {
        return 'Tenés que aceptar la Declaración Jurada para solicitar el medicamento.';
    }

    if (typeof datos.motivo !== 'string' || datos.motivo.trim() === '') {
        return 'Indicá el motivo de la solicitud.';
    }

    if (datos.esParaTercero === true) {
        if (datos.nombreDestinatario.trim() === '') {
            return 'Indicá el nombre de la persona para quien pedís el medicamento.';
        }
        if (validarNumeroDni(datos.dniDestinatario) !== '') {
            return 'El DNI del destinatario debe tener 7 u 8 números.';
        }
        const errorFotos = validarFotosDni(archivos.dniFrente, archivos.dniDorso);
        if (errorFotos !== '') {
            return errorFotos;
        }
    } else if (archivos.dniFrente !== null || archivos.dniDorso !== null) {
        return 'Las fotos del DNI solo se suben si pedís el medicamento para otra persona.';
    }

    if (datos.requiereReceta === true && archivoReceta === null) {
        return 'Este medicamento requiere la foto de una receta médica.';
    }

    if (datos.requiereReceta !== true && archivoReceta !== null) {
        return 'Este medicamento no necesita receta.';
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
        .select('id, estado, motivo_rechazo, created_at, fecha_entrega, es_para_tercero, nombre_destinatario_final, medicamentos(nombre_comercial, principio_activo)')
        .eq('receptor_id', userId)
        .order('created_at', { ascending: false });
}

/**
 * Sube la receta y las fotos del DNI del destinatario (si hacen falta) y crea la solicitud mediante la función
 * `crear-solicitud`. Si algo falla, borra lo que subió.
 * @param {string} userId
 * @param {object} datos
 * @param {{ receta: File | null, dniFrente: File | null, dniDorso: File | null }} archivos
 * @returns {Promise<{ ok: boolean, respuesta?: object, error?: string }>}
 */
export async function crearSolicitudEnServidor(userId, datos, archivos) {
    const errorValidacion = validarSolicitud(datos, archivos);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const archivoReceta = archivos.receta;
    const esParaTercero = datos.esParaTercero === true;
    let rutasDni = [];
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

    if (esParaTercero) {
        const subida = await subirFotosDni(userId, archivos.dniFrente, archivos.dniDorso, 'terceros');
        if (!subida.ok) {
            await borrarArchivos([rutaReceta], BUCKET_RECETAS);
            return {
                ok: false,
                error: 'No pudimos subir las fotos del DNI del destinatario. Intentá de nuevo en unos minutos.',
            };
        }
        rutasDni = subida.rutas;
    }

    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('crear-solicitud', {
        body: {
            medicamento_id: datos.medicamentoId,
            acepto_ddjj_receptor: true,
            es_para_tercero: esParaTercero,
            nombre_destinatario_final: esParaTercero ? datos.nombreDestinatario.trim() : '',
            dni_destinatario: esParaTercero ? datos.dniDestinatario.trim() : '',
            dni_destinatario_frente_path: rutasDni[0] ?? '',
            dni_destinatario_dorso_path: rutasDni[1] ?? '',
            motivo: datos.motivo.trim(),
            receta_medica_url: urlReceta,
        },
    });

    if (errorFuncion || !respuesta || !respuesta.id) {
        const mensaje = errorFuncion ? await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_CREAR) : MENSAJE_ERROR_CREAR;
        await borrarArchivos([rutaReceta], BUCKET_RECETAS);
        await borrarFotosDni(rutasDni);
        return { ok: false, error: mensaje };
    }

    return { ok: true, respuesta };
}

/**
 * Trae el DNI del destinatario de una solicitud para un tercero y las rutas de sus fotos (RPC `obtener_dni_tercero`,
 * solo administradores).
 * @param {string} solicitudId
 * @returns {Promise<{ data: { dni: string, frente_path: string, dorso_path: string } | null, error: object | null }>}
 */
export async function obtenerDniTercero(solicitudId) {
    const { data, error } = await supabase.rpc('obtener_dni_tercero', { p_solicitud_id: solicitudId });
    if (error) {
        return { data: null, error };
    }
    return { data: data?.[0] ?? null, error: null };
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

/**
 * Pide una URL temporal para ver la foto de una receta (solo el receptor y los administradores).
 * @param {string} urlGuardada Valor de `receta_medica_url`.
 * @returns {Promise<string>} La URL, o `""` si no se pudo firmar.
 */
export async function obtenerUrlReceta(urlGuardada) {
    return obtenerUrlFirmada(obtenerRutaDeUrl(urlGuardada, BUCKET_RECETAS), BUCKET_RECETAS, SEGUNDOS_URL_RECETA);
}

/**
 * Aprueba la receta y habilita el intercambio (RPC `aprobar_receta`, solo administradores).
 * @param {string} solicitudId
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function aprobarRecetaEnServidor(solicitudId) {
    const { data: aprobada, error } = await supabase.rpc('aprobar_receta', { p_solicitud_id: solicitudId });
    return resultadoValidacion(aprobada, error);
}

/**
 * Rechaza la receta: cancela la solicitud y libera el medicamento (RPC `rechazar_receta`, solo administradores).
 * @param {string} solicitudId
 * @param {string} motivo
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function rechazarRecetaEnServidor(solicitudId, motivo) {
    const { data: rechazada, error } = await supabase.rpc('rechazar_receta', {
        p_solicitud_id: solicitudId,
        p_motivo: motivo.trim(),
    });
    return resultadoValidacion(rechazada, error);
}

function resultadoValidacion(resuelta, error) {
    if (error) {
        console.error(error);
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_VALIDAR_RECETA) };
    }
    if (!resuelta) {
        return { ok: false, error: MENSAJE_RECETA_DESACTUALIZADA };
    }
    return { ok: true };
}
