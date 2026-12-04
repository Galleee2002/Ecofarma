import { supabase } from './supabase.js';

/**
 * Sube un archivo a un bucket de Storage.
 * @param {string} ruta
 * @param {File} archivo
 * @param {string} bucket
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function subirArchivo(ruta, archivo, bucket) {
    return supabase.storage.from(bucket).upload(ruta, archivo);
}

/**
 * Devuelve la URL pública de un archivo de un bucket público.
 * @param {string} ruta
 * @param {string} bucket
 * @returns {string}
 */
export function obtenerUrlArchivo(ruta, bucket) {
    const { data } = supabase.storage.from(bucket).getPublicUrl(ruta);
    return data.publicUrl;
}

/**
 * Obtiene la ruta de un archivo dentro de un bucket a partir de su URL pública.
 * @param {string} url
 * @param {string} bucket
 * @returns {string} La ruta, o `""` si la URL no es de ese bucket.
 */
export function obtenerRutaDeUrl(url, bucket) {
    const marca = `/${bucket}/`;
    const inicio = url.indexOf(marca);
    if (inicio === -1) {
        return '';
    }
    return url.slice(inicio + marca.length);
}

// Limpieza de mejor esfuerzo: si el borrado falla, solo se registra para no tapar el error original.
/**
 * Borra archivos de un bucket. Es de mejor esfuerzo: si falla, solo registra el error en consola.
 * @param {string[]} rutas Las rutas vacías se ignoran.
 * @param {string} bucket
 * @returns {Promise<void>}
 */
export async function borrarArchivos(rutas, bucket) {
    const rutasValidas = rutas.filter((ruta) => ruta !== '');
    if (rutasValidas.length === 0) {
        return;
    }

    const { error: errorBorrar } = await supabase.storage.from(bucket).remove(rutasValidas);
    if (errorBorrar) {
        console.error(errorBorrar);
    }
}

/**
 * Crea una URL temporal para ver un archivo de un bucket privado.
 * @param {string} ruta
 * @param {string} bucket
 * @param {number} [segundos=300]
 * @returns {Promise<string>} La URL, o `""` si no se pudo firmar.
 */
export async function obtenerUrlFirmada(ruta, bucket, segundos = 300) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(ruta, segundos);
    if (error) {
        console.error(error);
        return '';
    }
    return data.signedUrl;
}
