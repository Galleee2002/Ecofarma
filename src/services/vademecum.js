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
