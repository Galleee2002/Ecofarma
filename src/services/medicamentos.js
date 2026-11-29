import { obtenerFechaDeHoy } from '../lib/fechas.js';
import { supabase } from './supabase.js';

/**
 * Lista los medicamentos disponibles para solicitar.
 * @returns {Promise<{ data: object[] | null, error: object | null }>}
 */
export async function listarMedicamentosDisponibles() {
    return supabase
        .from('medicamentos')
        .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, cantidad_disponible, fecha_vencimiento, fotos_envase, created_at, estado, medicamentos_habilitados(requiere_receta)')
        .eq('estado', 'disponible')
        .gte('fecha_vencimiento', obtenerFechaDeHoy());
}

/**
 * Trae un medicamento disponible por su id.
 * @param {string} id
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function obtenerMedicamentoDisponiblePorId(id) {
    return supabase
        .from('medicamentos')
        .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, cantidad_disponible, fecha_vencimiento, fotos_envase, lote, descripcion, medicamento_habilitado_id, medicamentos_habilitados(requiere_receta)')
        .eq('id', id)
        .eq('estado', 'disponible')
        .gte('fecha_vencimiento', obtenerFechaDeHoy())
        .maybeSingle();
}
