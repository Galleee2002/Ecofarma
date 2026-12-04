import { supabase } from './supabase.js';

/**
 * Lista el vademécum: los medicamentos habilitados para donar.
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarMedicamentosHabilitados() {
    return supabase
        .from('medicamentos_habilitados')
        .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, presentacion, requiere_receta')
        .order('principio_activo', { ascending: true });
}

const MENSAJE_ERROR_GUARDAR = 'No pudimos guardar el medicamento. Intentá de nuevo en unos minutos.';
const MENSAJE_ERROR_ELIMINAR = 'No pudimos eliminar el medicamento. Intentá de nuevo en unos minutos.';
const MENSAJE_SIN_PERMISO = 'Tu cuenta no tiene permisos de administrador.';
const CODIGO_SIN_PERMISO = '42501';
const CODIGO_REPETIDO = '23505';
const CODIGO_EN_USO = '23503';

/**
 * Valida los datos de una entrada del vademécum.
 * @param {object} datos
 * @returns {string} Mensaje de error, o `""` si es válida.
 */
export function validarMedicamentoHabilitado(datos) {
    if (datos.principio_activo.trim() === '' || datos.concentracion.trim() === '' || datos.forma_farmaceutica.trim() === '') {
        return 'Completá el principio activo, la concentración y la forma farmacéutica.';
    }
    return '';
}

function prepararDatos(datos) {
    return {
        principio_activo: datos.principio_activo.trim(),
        concentracion: datos.concentracion.trim(),
        forma_farmaceutica: datos.forma_farmaceutica.trim(),
        presentacion: datos.presentacion.trim() || null,
        nombre_comercial: datos.nombre_comercial.trim() || null,
        requiere_receta: datos.requiere_receta,
    };
}

function traducirErrorGuardar(error) {
    if (error.code === CODIGO_REPETIDO) {
        return 'Ya existe una entrada con ese principio activo, concentración y forma farmacéutica.';
    }
    if (error.code === CODIGO_SIN_PERMISO) {
        return MENSAJE_SIN_PERMISO;
    }
    return MENSAJE_ERROR_GUARDAR;
}

/**
 * Agrega una entrada al vademécum.
 * @param {object} datos
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function crearMedicamentoHabilitado(datos) {
    const errorValidacion = validarMedicamentoHabilitado(datos);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const { error: errorInsert } = await supabase.from('medicamentos_habilitados').insert(prepararDatos(datos));

    if (errorInsert) {
        console.error(errorInsert);
        return { ok: false, error: traducirErrorGuardar(errorInsert) };
    }

    return { ok: true };
}

/**
 * Modifica una entrada del vademécum.
 * @param {number} id
 * @param {object} datos
 * @returns {Promise<{ ok: boolean, error?: string, desactualizada?: boolean }>} `desactualizada` indica que la entrada ya no existe.
 */
export async function actualizarMedicamentoHabilitado(id, datos) {
    const errorValidacion = validarMedicamentoHabilitado(datos);
    if (errorValidacion !== '') {
        return { ok: false, error: errorValidacion };
    }

    const { data: filas, error: errorUpdate } = await supabase
        .from('medicamentos_habilitados')
        .update(prepararDatos(datos))
        .eq('id', id)
        .select('id');

    if (errorUpdate) {
        console.error(errorUpdate);
        return { ok: false, error: traducirErrorGuardar(errorUpdate) };
    }

    // Sin permisos o con la entrada ya borrada, la base no devuelve error: simplemente no toca ninguna fila.
    if (filas.length === 0) {
        return { ok: false, desactualizada: true, error: 'Esta entrada ya no existe o no tenés permisos para modificarla.' };
    }

    return { ok: true };
}

/**
 * Elimina una entrada del vademécum que no esté en uso.
 * @param {number} id
 * @returns {Promise<{ ok: boolean, error?: string, desactualizada?: boolean }>} `desactualizada` indica que la entrada ya no existe.
 */
export async function eliminarMedicamentoHabilitado(id) {
    const { data: filas, error: errorDelete } = await supabase
        .from('medicamentos_habilitados')
        .delete()
        .eq('id', id)
        .select('id');

    if (errorDelete) {
        console.error(errorDelete);
        if (errorDelete.code === CODIGO_EN_USO) {
            return { ok: false, error: 'No se puede eliminar: hay donaciones vinculadas a esta entrada.' };
        }
        if (errorDelete.code === CODIGO_SIN_PERMISO) {
            return { ok: false, error: MENSAJE_SIN_PERMISO };
        }
        return { ok: false, error: MENSAJE_ERROR_ELIMINAR };
    }

    if (filas.length === 0) {
        return { ok: false, desactualizada: true, error: 'Esta entrada ya no existe o no tenés permisos para eliminarla.' };
    }

    return { ok: true };
}
