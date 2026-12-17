import { obtenerExtension } from '../lib/archivos.js';
import { mensajeDeErrorRpc } from '../lib/erroresRpc.js';
import { supabase } from './supabase.js';
import { borrarArchivos, obtenerUrlFirmada, subirArchivo } from './storage.js';

const TAMANIO_MAXIMO_FOTO_DNI = 5 * 1024 * 1024;
const TIPOS_DE_FOTO_DNI = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET_DNI = 'dni-verificacion';
const MENSAJE_ERROR_ENVIAR = 'No pudimos enviar las fotos del DNI. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_RESOLVER = 'No pudimos actualizar la verificación del DNI. Intentá de nuevo en unos minutos.';
export const MENSAJE_DNI_INVALIDO = 'El DNI debe tener 7 u 8 números.';

/**
 * Indica si la cuenta tiene que subir (o volver a subir) las fotos del DNI.
 * @param {object | null} perfil
 * @returns {boolean}
 */
export function necesitaFotosDni(perfil) {
    if (perfil === null || perfil === undefined) {
        return false;
    }
    if (perfil.dni_estado === 'rechazado') {
        return true;
    }
    return perfil.dni_estado === 'pendiente' && !perfil.dni_frente_path;
}

/**
 * Indica si la cuenta subió las fotos y espera la revisión de un administrador.
 * @param {object} usuario
 * @returns {boolean}
 */
export function dniEnRevision(usuario) {
    return usuario.dni_estado === 'pendiente' && Boolean(usuario.dni_frente_path) && Boolean(usuario.dni_dorso_path);
}

/**
 * Valida el número de DNI (7 u 8 dígitos).
 * @param {string} dni
 * @returns {string} Mensaje de error, o `""` si es válido.
 */
export function validarNumeroDni(dni) {
    if (typeof dni !== 'string' || !/^[0-9]{7,8}$/.test(dni.trim())) {
        return MENSAJE_DNI_INVALIDO;
    }
    return '';
}

/**
 * Valida las fotos del frente y del dorso del DNI.
 * @param {File | null} frente
 * @param {File | null} dorso
 * @returns {string} Mensaje de error, o `""` si son válidas.
 */
export function validarFotosDni(frente, dorso) {
    if (frente === null) {
        return 'Subí la foto del frente del DNI.';
    }
    if (dorso === null) {
        return 'Subí la foto del dorso del DNI.';
    }
    for (const foto of [frente, dorso]) {
        if (!TIPOS_DE_FOTO_DNI.includes(foto.type)) {
            return 'Las fotos del DNI tienen que ser imágenes JPG, PNG o WEBP.';
        }
        if (foto.size > TAMANIO_MAXIMO_FOTO_DNI) {
            return 'Cada foto del DNI puede pesar como máximo 5 MB.';
        }
    }
    return '';
}

/**
 * Sube las fotos del DNI y las registra en el perfil (RPC `enviar_verificacion_dni`).
 * @param {string} userId
 * @param {File} frente
 * @param {File} dorso
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function enviarVerificacionDni(userId, frente, dorso) {
    const errorValidacion = validarFotosDni(frente, dorso);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const subida = await subirFotosDni(userId, frente, dorso);
    if (!subida.ok) {
        return { ok: false, error: MENSAJE_ERROR_ENVIAR };
    }
    const [rutaFrente, rutaDorso] = subida.rutas;

    const { data: anteriores, error } = await supabase.rpc('enviar_verificacion_dni', {
        p_frente: rutaFrente,
        p_dorso: rutaDorso,
    });
    if (error) {
        console.error(error);
        await borrarArchivos([rutaFrente, rutaDorso], BUCKET_DNI);
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_ENVIAR) };
    }

    await borrarArchivos(Array.isArray(anteriores) ? anteriores.filter((ruta) => ruta !== null) : [], BUCKET_DNI);
    return { ok: true };
}

/**
 * Sube las fotos del frente y del dorso del DNI a la carpeta del usuario. Si falla la segunda, borra la primera.
 * @param {string} userId
 * @param {File} frente
 * @param {File} dorso
 * @param {string} [subcarpeta] Carpeta dentro de la del usuario, por ejemplo `terceros`.
 * @returns {Promise<{ ok: boolean, rutas: string[] }>} `rutas` es `[frente, dorso]`, vacío si falló.
 */
export async function subirFotosDni(userId, frente, dorso, subcarpeta = '') {
    const carpeta = subcarpeta === '' ? userId : `${userId}/${subcarpeta}`;
    const rutaFrente = `${carpeta}/${crypto.randomUUID()}.${obtenerExtension(frente)}`;
    const rutaDorso = `${carpeta}/${crypto.randomUUID()}.${obtenerExtension(dorso)}`;

    const { error: errorFrente } = await subirArchivo(rutaFrente, frente, BUCKET_DNI);
    if (errorFrente) {
        console.error(errorFrente);
        return { ok: false, rutas: [] };
    }
    const { error: errorDorso } = await subirArchivo(rutaDorso, dorso, BUCKET_DNI);
    if (errorDorso) {
        console.error(errorDorso);
        await borrarArchivos([rutaFrente], BUCKET_DNI);
        return { ok: false, rutas: [] };
    }
    return { ok: true, rutas: [rutaFrente, rutaDorso] };
}

/**
 * Borra fotos del DNI del bucket privado.
 * @param {string[]} rutas
 * @returns {Promise<void>}
 */
export async function borrarFotosDni(rutas) {
    await borrarArchivos(rutas, BUCKET_DNI);
}

/**
 * Aprueba o rechaza el DNI de una cuenta (RPC `resolver_verificacion_dni`, solo administradores).
 * @param {string} usuarioId
 * @param {boolean} aprobado
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function resolverVerificacionDni(usuarioId, aprobado) {
    const { error } = await supabase.rpc('resolver_verificacion_dni', {
        p_usuario_id: usuarioId,
        p_aprobado: aprobado,
    });
    if (error) {
        return { ok: false, error: mensajeDeErrorRpc(error, MENSAJE_ERROR_RESOLVER) };
    }
    return { ok: true };
}

/**
 * Pide las URLs firmadas del frente y del dorso del DNI de una cuenta (solo administradores).
 * @param {string} rutaFrente
 * @param {string} rutaDorso
 * @returns {Promise<{ frente: string, dorso: string }>} Cadenas vacías si no se pudo firmar.
 */
export async function obtenerUrlsDni(rutaFrente, rutaDorso) {
    const [frente, dorso] = await Promise.all([
        obtenerUrlFirmada(rutaFrente, BUCKET_DNI),
        obtenerUrlFirmada(rutaDorso, BUCKET_DNI),
    ]);
    return { frente, dorso };
}
