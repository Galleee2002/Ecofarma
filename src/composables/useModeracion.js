import { computed, ref } from 'vue';
import { coincidePorInicio } from '../lib/filtroTexto.js';
import {
    aprobarDonacionEnServidor,
    listarDonacionesParaModerar,
    obtenerDonacionParaModerar,
    rechazarDonacionEnServidor,
} from '../services/donaciones.js';
import { listarMedicamentosHabilitados } from '../services/vademecum.js';

const ESTADOS_POR_FILTRO = {
    en_revision: ['pendiente_revision', 'pendiente_dni_tercero'],
    receta_pendiente: ['pendiente_receta'],
    publicadas: ['disponible', 'pendiente_receta', 'pendiente_dni_tercero', 'reservado', 'entregado'],
    rechazadas: ['rechazado'],
};

function textoOpcion(entrada) {
    return [entrada.principio_activo, entrada.concentracion, entrada.forma_farmaceutica].filter(Boolean).join(' · ');
}

function normalizar(texto) {
    return (texto ?? '').trim().toLowerCase();
}

export default function useModeracion() {
    const donaciones = ref([]);
    const donacion = ref(null);
    const vademecum = ref([]);
    const cargando = ref(false);
    const error = ref('');
    const errorVademecum = ref('');
    const busqueda = ref('');
    const filtroEstado = ref('en_revision');
    const aprobando = ref(false);
    const errorAprobar = ref('');
    const mensajeAprobar = ref('');
    const rechazando = ref(false);
    const errorRechazar = ref('');
    const mensajeRechazar = ref('');

    const donacionesFiltradas = computed(() => {
        const texto = busqueda.value.trim().toLowerCase();
        const estados = ESTADOS_POR_FILTRO[filtroEstado.value];

        return donaciones.value.filter((item) => {
            const coincideEstado = estados === undefined || estados.includes(item.estado_visible);
            const coincideBusqueda =
                coincidePorInicio(item.nombre_comercial, texto) || coincidePorInicio(item.principio_activo, texto);
            return coincideEstado && coincideBusqueda;
        });
    });

    const opcionesVademecum = computed(() => {
        return vademecum.value.map(textoOpcion);
    });

    const textoSugerido = computed(() => {
        if (donacion.value === null) {
            return '';
        }
        const coincidencia = vademecum.value.find((entrada) => {
            return (
                normalizar(entrada.principio_activo) === normalizar(donacion.value.principio_activo) &&
                normalizar(entrada.concentracion) === normalizar(donacion.value.concentracion) &&
                normalizar(entrada.forma_farmaceutica) === normalizar(donacion.value.forma_farmaceutica)
            );
        });
        return coincidencia ? textoOpcion(coincidencia) : '';
    });

    async function cargarDonaciones() {
        cargando.value = true;
        error.value = '';

        const { data, error: errorConsulta } = await listarDonacionesParaModerar();

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar las donaciones. Intentá de nuevo en unos minutos.';
            donaciones.value = [];
        } else {
            donaciones.value = data;
        }

        cargando.value = false;
    }

    async function consultarDonacion(id) {
        const { data, error: errorConsulta } = await obtenerDonacionParaModerar(id);

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar la donación. Intentá de nuevo en unos minutos.';
            donacion.value = null;
        } else if (data === null) {
            error.value = 'No encontramos esa donación.';
            donacion.value = null;
        } else {
            donacion.value = data;
        }
    }

    async function cargarDonacion(id) {
        cargando.value = true;
        error.value = '';
        errorVademecum.value = '';
        donacion.value = null;

        await consultarDonacion(id);

        const { data, error: errorConsulta } = await listarMedicamentosHabilitados();

        if (errorConsulta) {
            console.error(errorConsulta);
            errorVademecum.value = 'No pudimos cargar el vademécum. Intentá de nuevo en unos minutos.';
            vademecum.value = [];
        } else {
            vademecum.value = data;
        }

        cargando.value = false;
    }

    async function aprobarDonacion(textoElegido) {
        errorAprobar.value = '';
        mensajeAprobar.value = '';

        const entrada = vademecum.value.find((item) => textoOpcion(item) === textoElegido);
        if (!entrada) {
            errorAprobar.value = 'Elegí una entrada del vademécum de la lista.';
            return false;
        }

        aprobando.value = true;

        const resultado = await aprobarDonacionEnServidor(donacion.value.id, entrada.id);

        if (!resultado.ok) {
            errorAprobar.value = resultado.error;
            if (resultado.desactualizada) {
                await consultarDonacion(donacion.value.id);
            }
            aprobando.value = false;
            return false;
        }

        await consultarDonacion(donacion.value.id);
        mensajeAprobar.value = 'Ya aparece en el catálogo.';
        aprobando.value = false;
        return true;
    }

    async function rechazarDonacion(motivo) {
        errorRechazar.value = '';
        mensajeRechazar.value = '';

        if (motivo.trim() === '') {
            errorRechazar.value = 'Escribí el motivo del rechazo.';
            return false;
        }

        rechazando.value = true;

        const resultado = await rechazarDonacionEnServidor(donacion.value.id, motivo);

        if (!resultado.ok) {
            errorRechazar.value = resultado.error;
            if (resultado.desactualizada) {
                await consultarDonacion(donacion.value.id);
            }
            rechazando.value = false;
            return false;
        }

        await consultarDonacion(donacion.value.id);
        mensajeRechazar.value = 'El donante va a ver el motivo en "Mis donaciones".';
        rechazando.value = false;
        return true;
    }

    return {
        donaciones,
        donacion,
        cargando,
        error,
        errorVademecum,
        busqueda,
        filtroEstado,
        donacionesFiltradas,
        opcionesVademecum,
        textoSugerido,
        aprobando,
        errorAprobar,
        mensajeAprobar,
        rechazando,
        errorRechazar,
        mensajeRechazar,
        cargarDonaciones,
        cargarDonacion,
        aprobarDonacion,
        rechazarDonacion,
    };
}
