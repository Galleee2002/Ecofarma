const BASE = 'https://apis.datos.gob.ar/georef/api';

async function pedirJson(url) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) {
        throw new Error(`Georef respondió ${respuesta.status}`);
    }
    return respuesta.json();
}

/**
 * Lista las provincias argentinas desde Georef.
 * @returns {Promise<{ value: string, label: string }[]>}
 */
export async function listarProvincias() {
    try {
        const datos = await pedirJson(`${BASE}/provincias?campos=nombre&max=30`);
        const lista = Array.isArray(datos.provincias) ? datos.provincias : [];
        const opciones = [];

        for (const provincia of lista) {
            if (typeof provincia.nombre !== 'string' || provincia.nombre.trim() === '') {
                continue;
            }
            const nombre = provincia.nombre.trim();
            opciones.push({
                value: nombre,
                label: nombre,
            });
        }

        opciones.sort((a, b) => {
            return a.label.localeCompare(b.label, 'es');
        });

        return opciones;
    } catch (error) {
        console.error(error);
        return [];
    }
}

function nombresDeLocalidades(lista) {
    const nombres = [];

    for (const localidad of lista) {
        if (typeof localidad.nombre !== 'string' || localidad.nombre.trim() === '') {
            continue;
        }
        const nombre = localidad.nombre.trim();
        if (!nombres.includes(nombre)) {
            nombres.push(nombre);
        }
    }

    nombres.sort((a, b) => {
        return a.localeCompare(b, 'es');
    });

    return nombres;
}

/**
 * Lista las localidades de una provincia.
 * @param {string} provincia
 * @returns {Promise<string[]>}
 */
export async function listarLocalidadesPorProvincia(provincia) {
    const nombreProvincia = String(provincia || '').trim();

    if (nombreProvincia === '') {
        return [];
    }

    try {
        const params = new URLSearchParams({
            provincia: nombreProvincia,
            max: '5000',
            campos: 'nombre',
        });
        const datos = await pedirJson(`${BASE}/localidades?${params.toString()}`);
        const lista = Array.isArray(datos.localidades) ? datos.localidades : [];
        return nombresDeLocalidades(lista);
    } catch (error) {
        console.error(error);
        return [];
    }
}

/**
 * Busca localidades de una provincia que contengan el texto.
 * @param {string} provincia
 * @param {string} texto
 * @returns {Promise<string[]>}
 */
export async function buscarLocalidades(provincia, texto) {
    const nombreProvincia = String(provincia || '').trim();
    const nombreLocalidad = String(texto || '').trim();

    if (nombreProvincia === '' || nombreLocalidad === '') {
        return [];
    }

    try {
        const params = new URLSearchParams({
            provincia: nombreProvincia,
            nombre: nombreLocalidad,
            max: '15',
            campos: 'nombre',
        });
        const datos = await pedirJson(`${BASE}/localidades?${params.toString()}`);
        const lista = Array.isArray(datos.localidades) ? datos.localidades : [];
        return nombresDeLocalidades(lista);
    } catch (error) {
        console.error(error);
        return [];
    }
}

/**
 * Comprueba que la localidad exista en la provincia indicada.
 * @param {string} provincia
 * @param {string} localidad
 * @returns {Promise<boolean>}
 */
export async function validarLocalidad(provincia, localidad) {
    const nombreProvincia = String(provincia || '').trim();
    const nombreLocalidad = String(localidad || '').trim();

    if (nombreProvincia === '' || nombreLocalidad === '') {
        return false;
    }

    try {
        const params = new URLSearchParams({
            provincia: nombreProvincia,
            nombre: nombreLocalidad,
            exacto: 'true',
            max: '5',
            campos: 'nombre',
        });
        const datos = await pedirJson(`${BASE}/localidades?${params.toString()}`);
        const lista = Array.isArray(datos.localidades) ? datos.localidades : [];

        for (const item of lista) {
            if (typeof item.nombre !== 'string') {
                continue;
            }
            if (item.nombre.trim().toLowerCase() === nombreLocalidad.toLowerCase()) {
                return true;
            }
        }

        return false;
    } catch (error) {
        console.error(error);
        return false;
    }
}
