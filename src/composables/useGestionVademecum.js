import { computed, ref } from 'vue';
import { coincidePorInicio } from '../lib/filtroTexto.js';
import {
    actualizarMedicamentoHabilitado,
    crearMedicamentoHabilitado,
    eliminarMedicamentoHabilitado,
    listarMedicamentosHabilitados,
} from '../services/vademecum.js';

export default function useGestionVademecum() {
    const entradas = ref([]);
    const cargando = ref(false);
    const error = ref('');
    const busqueda = ref('');
    const filtroReceta = ref('todos');
    const guardando = ref(false);
    const errorGuardar = ref('');
    const mensajeGuardar = ref('');
    const eliminando = ref(false);
    const errorEliminar = ref('');
    const mensajeEliminar = ref('');

    const entradasFiltradas = computed(() => {
        const texto = busqueda.value.trim().toLowerCase();

        return entradas.value.filter((entrada) => {
            const coincideBusqueda =
                coincidePorInicio(entrada.principio_activo, texto) || coincidePorInicio(entrada.nombre_comercial, texto);
            const coincideFiltro =
                filtroReceta.value === 'todos' ||
                (filtroReceta.value === 'con_receta' && entrada.requiere_receta) ||
                (filtroReceta.value === 'sin_receta' && !entrada.requiere_receta);
            return coincideBusqueda && coincideFiltro;
        });
    });

    async function consultarEntradas() {
        error.value = '';

        const { data, error: errorConsulta } = await listarMedicamentosHabilitados();

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar el vademécum. Intentá de nuevo en unos minutos.';
            entradas.value = [];
        } else {
            entradas.value = data;
        }
    }

    async function cargarEntradas() {
        cargando.value = true;
        await consultarEntradas();
        cargando.value = false;
    }

    // Con `id` edita la entrada; sin `id` crea una nueva.
    async function guardarEntrada(id, datos) {
        errorGuardar.value = '';
        mensajeGuardar.value = '';
        guardando.value = true;

        let resultado;
        if (id === null) {
            resultado = await crearMedicamentoHabilitado(datos);
        } else {
            resultado = await actualizarMedicamentoHabilitado(id, datos);
        }

        if (!resultado.ok) {
            errorGuardar.value = resultado.error;
            if (resultado.desactualizada) {
                await consultarEntradas();
            }
            guardando.value = false;
            return false;
        }

        await consultarEntradas();
        if (id === null) {
            mensajeGuardar.value = 'Ya se puede donar este medicamento.';
        } else {
            mensajeGuardar.value = 'Los cambios quedaron guardados.';
        }
        guardando.value = false;
        return true;
    }

    async function eliminarEntrada(id) {
        errorEliminar.value = '';
        mensajeEliminar.value = '';
        eliminando.value = true;

        const resultado = await eliminarMedicamentoHabilitado(id);

        if (!resultado.ok) {
            errorEliminar.value = resultado.error;
            if (resultado.desactualizada) {
                await consultarEntradas();
            }
            eliminando.value = false;
            return false;
        }

        entradas.value = entradas.value.filter((entrada) => entrada.id !== id);
        mensajeEliminar.value = 'Ya no figura en el vademécum.';
        eliminando.value = false;
        return true;
    }

    return {
        entradas,
        cargando,
        error,
        busqueda,
        filtroReceta,
        entradasFiltradas,
        guardando,
        errorGuardar,
        mensajeGuardar,
        eliminando,
        errorEliminar,
        mensajeEliminar,
        cargarEntradas,
        guardarEntrada,
        eliminarEntrada,
    };
}
