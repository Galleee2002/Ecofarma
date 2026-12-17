import { obtenerExtension } from '../lib/archivos.js';
import { leerMensajeDeError } from '../lib/erroresFuncion.js';
import { mensajeDeErrorRpc } from '../lib/erroresRpc.js';
import { obtenerFechaDeHoy } from '../lib/fechas.js';
import { borrarArchivos, obtenerRutaDeUrl, obtenerUrlArchivo, subirArchivo } from './storage.js';
import { supabase } from './supabase.js';

const MAXIMO_FOTOS = 3;
const TAMANIO_MAXIMO_FOTO = 5 * 1024 * 1024;
const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET_FOTOS = 'fotos-envases';
const MENSAJE_ERROR_PUBLICAR = 'No pudimos publicar la donación. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_ELIMINAR = 'No pudimos eliminar la donación. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_APROBAR = 'No pudimos aprobar la donación. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_RECHAZAR = 'No pudimos rechazar la donación. Intentá de nuevo en unos minutos.';
const CODIGO_SIN_PERMISO = '42501';

/**
 * Valida los datos y las fotos de una donación.
 * @param {object} datos
 * @param {File[]} fotos
 * @returns {string} Mensaje de error, o `""` si es válida.
 */
export function validarDonacion(datos, fotos) {
    const camposObligatorios = [
        datos.nombre_comercial,
        datos.principio_activo,
        datos.concentracion,
        datos.forma_farmaceutica,
        datos.lote,
        String(datos.cantidad_disponible),
        datos.fecha_vencimiento,
    ];

    for (const campo of camposObligatorios) {
        if (campo.trim() === '') {
            return 'Completá el nombre comercial, el principio activo, la concentración, la forma farmacéutica, el lote, la cantidad y la fecha de vencimiento.';
        }
    }

    const cantidad = Number(datos.cantidad_disponible);
    if (!Number.isInteger(cantidad) || cantidad < 1) {
        return 'La cantidad tiene que ser un número entero mayor o igual a 1.';
    }

    if (datos.fecha_vencimiento <= obtenerFechaDeHoy()) {
        return 'No se pueden donar medicamentos vencidos o que vencen hoy. Revisá la fecha de vencimiento.';
    }

    if (fotos.length === 0) {
        return 'Subí al menos una foto del envase.';
    }

    if (fotos.length > MAXIMO_FOTOS) {
        return 'Podés subir hasta 3 fotos del envase.';
    }

    const nombres = [];
    for (const foto of fotos) {
        if (!TIPOS_DE_FOTO.includes(foto.type)) {
            return 'Las fotos tienen que ser imágenes JPG, PNG o WEBP.';
        }
        if (foto.size > TAMANIO_MAXIMO_FOTO) {
            return 'Cada foto puede pesar como máximo 5 MB.';
        }
        if (nombres.includes(foto.name.toLowerCase())) {
            return 'No podés subir dos fotos con el mismo nombre.';
        }
        nombres.push(foto.name.toLowerCase());
    }

    return '';
}

/**
 * Agrega a cada donación `estado_visible` y, si el chat está habilitado, la solicitud activa.
 * Modifica las filas recibidas. Si falla la consulta, quedan sin solicitud y con su estado original.
 * @param {object[]} filas
 * @returns {Promise<void>}
 */
export async function adjuntarSolicitudesActivas(filas) {
    for (const donacion of filas) {
        donacion.solicitud_id = null;
        donacion.estado_visible = donacion.estado;
    }

    const idsReservados = [];
    for (const donacion of filas) {
        if (donacion.estado === 'reservado') {
            idsReservados.push(donacion.id);
        }
    }

    if (idsReservados.length === 0) {
        return;
    }

    const { data, error: errorSolicitudes } = await supabase
        .from('solicitudes')
        .select('id, medicamento_id, estado')
        .in('medicamento_id', idsReservados)
        .in('estado', ['pendiente_receta', 'pendiente_coordinacion', 'en_camino']);

    if (errorSolicitudes) {
        console.error(errorSolicitudes);
        return;
    }

    for (const donacion of filas) {
        for (const solicitud of data) {
            if (solicitud.medicamento_id !== donacion.id) {
                continue;
            }
            if (solicitud.estado === 'pendiente_receta') {
                donacion.estado_visible = 'pendiente_receta';
            } else {
                donacion.solicitud_id = solicitud.id;
            }
        }
    }
}

/**
 * Lista las donaciones del usuario con su solicitud activa.
 * @param {string} userId
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarMisDonaciones(userId) {
    return supabase
        .from('medicamentos')
        .select('id, nombre_comercial, principio_activo, concentracion, cantidad_disponible, fecha_vencimiento, estado, motivo_rechazo, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
}

/**
 * Sube las fotos y publica la donación mediante la función `publicar-medicamento`. Si falla, borra las fotos subidas.
 * @param {string} userId
 * @param {object} datos
 * @param {File[]} fotos
 * @returns {Promise<{ ok: boolean, respuesta?: object, error?: string }>}
 */
export async function publicarDonacionEnServidor(userId, datos, fotos) {
    const errorValidacion = validarDonacion(datos, fotos);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const rutas = [];
    const urls = [];
    const nombres = [];

    for (const foto of fotos) {
        const ruta = `${userId}/${crypto.randomUUID()}.${obtenerExtension(foto)}`;

        const { error: errorSubida } = await subirArchivo(ruta, foto, BUCKET_FOTOS);
        if (errorSubida) {
            console.error(errorSubida);
            await borrarArchivos(rutas, BUCKET_FOTOS);
            return {
                ok: false,
                error: 'No pudimos subir las fotos del envase. Intentá de nuevo en unos minutos.',
            };
        }

        rutas.push(ruta);
        urls.push(obtenerUrlArchivo(ruta, BUCKET_FOTOS));
        nombres.push(foto.name);
    }

    const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('publicar-medicamento', {
        body: {
            nombre_comercial: datos.nombre_comercial.trim(),
            principio_activo: datos.principio_activo.trim(),
            concentracion: datos.concentracion.trim(),
            forma_farmaceutica: datos.forma_farmaceutica.trim(),
            cantidad_disponible: Number(datos.cantidad_disponible),
            lote: datos.lote.trim(),
            fecha_vencimiento: datos.fecha_vencimiento,
            descripcion: datos.descripcion.trim(),
            fotos_envase: urls,
            nombres_fotos: nombres,
        },
    });

    if (errorFuncion) {
        const mensaje = await leerMensajeDeError(errorFuncion, MENSAJE_ERROR_PUBLICAR);
        await borrarArchivos(rutas, BUCKET_FOTOS);
        return { ok: false, error: mensaje };
    }

    return { ok: true, respuesta };
}

/**
 * Elimina una donación disponible mediante el RPC `eliminar_donacion` y después borra sus fotos.
 * @param {string} medicamentoId
 * @returns {Promise<{ ok: boolean, error?: string, desactualizada?: boolean }>} `desactualizada` indica que la donación ya no está disponible.
 */
export async function eliminarDonacionEnServidor(medicamentoId) {
    const { data: fotos, error: errorEliminar } = await supabase.rpc('eliminar_donacion', {
        p_medicamento_id: medicamentoId,
    });

    if (errorEliminar) {
        console.error(errorEliminar);
        if (errorEliminar.code === CODIGO_SIN_PERMISO) {
            return { ok: false, error: 'Tu cuenta no está habilitada para eliminar donaciones.' };
        }
        return { ok: false, error: MENSAJE_ERROR_ELIMINAR };
    }

    if (fotos === null) {
        return {
            ok: false,
            desactualizada: true,
            error: 'Esta donación ya no se puede eliminar porque dejó de estar disponible.',
        };
    }

    // Las fotos se borran recién cuando la donación ya no existe.
    const rutas = fotos.map((url) => obtenerRutaDeUrl(url, BUCKET_FOTOS));
    await borrarArchivos(rutas, BUCKET_FOTOS);

    return { ok: true };
}

// Las consultas de moderación traen en `solicitudes` solo la que espera la revisión del administrador, si hay una.
// Si es para un tercero, la donación figura como `pendiente_dni_tercero` (filtro "En revisión"), aunque también tenga receta.
function agregarRecetaPendiente(donacion) {
    const { solicitudes, ...datos } = donacion;
    const solicitudReceta = solicitudes[0] ?? null;
    let estadoVisible = datos.estado;
    if (solicitudReceta !== null) {
        estadoVisible = solicitudReceta.es_para_tercero ? 'pendiente_dni_tercero' : 'pendiente_receta';
    }
    return {
        ...datos,
        solicitud_receta: solicitudReceta,
        estado_visible: estadoVisible,
    };
}

/**
 * Lista todas las donaciones para que el administrador las modere.
 * @returns {Promise<{ data: object[] | null, error: object | null }>} Cada una con `estado_visible` y `solicitud_receta`.
 */
export async function listarDonacionesParaModerar() {
    const { data, error } = await supabase
        .from('medicamentos')
        .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, cantidad_disponible, fecha_vencimiento, estado, created_at, solicitudes(id, es_para_tercero)')
        .eq('solicitudes.estado', 'pendiente_receta')
        .order('created_at', { ascending: false });

    return { data: error ? null : data.map(agregarRecetaPendiente), error };
}

/**
 * Trae una donación con las fotos, el donante, el vademécum vinculado y la solicitud con la receta a validar.
 * @param {string} id
 * @returns {Promise<{ data: object | null, error: object | null }>} Con `estado_visible` y `solicitud_receta`.
 */
export async function obtenerDonacionParaModerar(id) {
    const { data, error } = await supabase
        .from('medicamentos')
        .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, cantidad_disponible, fecha_vencimiento, fotos_envase, lote, descripcion, estado, motivo_rechazo, created_at, medicamento_habilitado_id, medicamentos_habilitados(requiere_receta), profiles!medicamentos_user_id_fkey(name), solicitudes(id, motivo, es_para_tercero, nombre_destinatario_final, receta_medica_url, created_at, profiles!solicitudes_receptor_id_fkey(name))')
        .eq('id', id)
        .eq('solicitudes.estado', 'pendiente_receta')
        .maybeSingle();

    return { data: error || data === null ? null : agregarRecetaPendiente(data), error };
}

/**
 * Aprueba una donación en revisión vinculándola a una entrada del vademécum (RPC `aprobar_donacion`).
 * @param {string} medicamentoId
 * @param {number} habilitadoId
 * @returns {Promise<{ ok: boolean, error?: string, desactualizada?: boolean }>} `desactualizada` indica que la donación ya no estaba en revisión o venció.
 */
export async function aprobarDonacionEnServidor(medicamentoId, habilitadoId) {
    const { data: aprobada, error: errorAprobar } = await supabase.rpc('aprobar_donacion', {
        p_medicamento_id: medicamentoId,
        p_habilitado_id: habilitadoId,
    });

    if (errorAprobar) {
        console.error(errorAprobar);
        return { ok: false, error: mensajeDeErrorRpc(errorAprobar, MENSAJE_ERROR_APROBAR) };
    }

    if (!aprobada) {
        return {
            ok: false,
            desactualizada: true,
            error: 'Esta donación ya no se puede aprobar: cambió de estado o venció.',
        };
    }

    return { ok: true };
}

/**
 * Rechaza una donación en revisión o publicada (RPC `rechazar_donacion`).
 * @param {string} medicamentoId
 * @param {string} motivo
 * @returns {Promise<{ ok: boolean, error?: string, desactualizada?: boolean }>} `desactualizada` indica que la donación cambió de estado.
 */
export async function rechazarDonacionEnServidor(medicamentoId, motivo) {
    const { data: rechazada, error: errorRechazar } = await supabase.rpc('rechazar_donacion', {
        p_medicamento_id: medicamentoId,
        p_motivo: motivo.trim(),
    });

    if (errorRechazar) {
        console.error(errorRechazar);
        return { ok: false, error: mensajeDeErrorRpc(errorRechazar, MENSAJE_ERROR_RECHAZAR) };
    }

    if (!rechazada) {
        return {
            ok: false,
            desactualizada: true,
            error: 'Esta donación ya no se puede rechazar porque cambió de estado, por ejemplo, porque la reservaron.',
        };
    }

    return { ok: true };
}
