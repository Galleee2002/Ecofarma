import { ref } from 'vue';
import { aprobarRecetaEnServidor, obtenerUrlReceta, rechazarRecetaEnServidor } from '../services/solicitudes.js';

export default function useValidacionReceta() {
    const urlReceta = ref('');
    const cargandoReceta = ref(false);
    const aprobando = ref(false);
    const errorAprobar = ref('');
    const rechazando = ref(false);
    const errorRechazar = ref('');

    async function cargarReceta(urlGuardada) {
        cargandoReceta.value = true;
        urlReceta.value = await obtenerUrlReceta(urlGuardada);
        cargandoReceta.value = false;
    }

    async function aprobarReceta(solicitudId) {
        errorAprobar.value = '';
        aprobando.value = true;

        const resultado = await aprobarRecetaEnServidor(solicitudId);

        aprobando.value = false;

        if (!resultado.ok) {
            errorAprobar.value = resultado.error;
            return false;
        }
        return true;
    }

    async function rechazarReceta(solicitudId, motivo) {
        errorRechazar.value = '';

        if (motivo.trim() === '') {
            errorRechazar.value = 'Escribí el motivo del rechazo.';
            return false;
        }

        rechazando.value = true;

        const resultado = await rechazarRecetaEnServidor(solicitudId, motivo);

        rechazando.value = false;

        if (!resultado.ok) {
            errorRechazar.value = resultado.error;
            return false;
        }
        return true;
    }

    return {
        urlReceta,
        cargandoReceta,
        aprobando,
        errorAprobar,
        rechazando,
        errorRechazar,
        cargarReceta,
        aprobarReceta,
        rechazarReceta,
    };
}
