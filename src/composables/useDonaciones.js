import { ref } from 'vue';
import {
    adjuntarSolicitudesActivas,
    eliminarDonacionEnServidor,
    listarMisDonaciones,
    publicarDonacionEnServidor,
    validarDonacion,
} from '../services/donaciones.js';

export default function useDonaciones() {
    const donaciones = ref([]);
    const cargando = ref(false);
    const cargado = ref(false);
    const error = ref('');
    const publicando = ref(false);
    const errorPublicar = ref('');
    const mensajePublicar = ref('');
    const tipoMensajePublicar = ref('exito');
    const eliminando = ref(false);
    const errorEliminar = ref('');
    const mensajeEliminar = ref('');

    async function cargarMisDonaciones(userId) {
        cargando.value = true;
        error.value = '';

        const { data, error: errorConsulta } = await listarMisDonaciones(userId);

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar tus donaciones. Intentá de nuevo en unos minutos.';
            donaciones.value = [];
        } else {
            await adjuntarSolicitudesActivas(data);
            donaciones.value = data;
        }

        cargando.value = false;
        cargado.value = true;
    }

    function validarPublicacion(datos, fotos) {
        errorPublicar.value = '';
        const errorValidacion = validarDonacion(datos, fotos);
        if (errorValidacion !== '') {
            errorPublicar.value = errorValidacion;
            return false;
        }
        return true;
    }

    async function publicarDonacion(userId, datos, fotos) {
        errorPublicar.value = '';
        mensajePublicar.value = '';

        if (!validarPublicacion(datos, fotos)) {
            return false;
        }

        publicando.value = true;

        const resultado = await publicarDonacionEnServidor(userId, datos, fotos);

        if (!resultado.ok) {
            errorPublicar.value = resultado.error;
            publicando.value = false;
            return false;
        }

        if (resultado.respuesta.estado === 'disponible') {
            tipoMensajePublicar.value = 'exito';
            mensajePublicar.value = 'Tu donación ya está publicada en el catálogo.';
        } else {
            tipoMensajePublicar.value = 'informativo';
            mensajePublicar.value =
                'Esta donación no coincide con el vademécum, así que ecofarma la va a revisar antes de publicarla. Vas a ver el resultado en "Mis donaciones".';
        }

        publicando.value = false;
        return true;
    }

    async function eliminarDonacion(userId, donacionId) {
        errorEliminar.value = '';
        mensajeEliminar.value = '';
        eliminando.value = true;

        const resultado = await eliminarDonacionEnServidor(donacionId);

        if (!resultado.ok) {
            errorEliminar.value = resultado.error;
            if (resultado.desactualizada) {
                await cargarMisDonaciones(userId);
            }
            eliminando.value = false;
            return false;
        }

        donaciones.value = donaciones.value.filter((donacion) => donacion.id !== donacionId);
        mensajeEliminar.value = 'Ya no figura entre tus donaciones.';
        eliminando.value = false;
        return true;
    }

    return {
        donaciones,
        cargando,
        cargado,
        error,
        publicando,
        errorPublicar,
        mensajePublicar,
        tipoMensajePublicar,
        cargarMisDonaciones,
        validarPublicacion,
        publicarDonacion,
        eliminando,
        errorEliminar,
        mensajeEliminar,
        eliminarDonacion,
    };
}
