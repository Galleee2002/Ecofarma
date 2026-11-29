import { ref } from 'vue';
import { listarMedicamentosHabilitados } from '../services/vademecum.js';

export default function useVademecum() {
    const filas = ref([]);
    const cargando = ref(false);
    const error = ref('');

    async function cargarSugerencias() {
        cargando.value = true;
        error.value = '';

        const { data, error: errorConsulta } = await listarMedicamentosHabilitados();

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar el vademécum. Podés completar los datos igual.';
            filas.value = [];
        } else {
            filas.value = data;
        }

        cargando.value = false;
    }

    return {
        filas,
        cargando,
        error,
        cargarSugerencias,
    };
}
