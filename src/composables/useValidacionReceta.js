import { ref } from 'vue';
import {
    aprobarRecetaEnServidor,
    obtenerDniTercero,
    obtenerUrlReceta,
    rechazarRecetaEnServidor,
} from '../services/solicitudes.js';
import { obtenerUrlsDni } from '../services/verificacionDni.js';

// Revisión de una solicitud en `pendiente_receta`: la receta, el DNI del destinatario si es para un tercero, o ambos.
export default function useValidacionReceta() {
    const urlReceta = ref('');
    const cargandoReceta = ref(false);
    const dniTercero = ref('');
    const urlsDniTercero = ref({ frente: '', dorso: '' });
    const cargandoDniTercero = ref(false);
    const aprobando = ref(false);
    const errorAprobar = ref('');
    const rechazando = ref(false);
    const errorRechazar = ref('');

    async function cargarReceta(urlGuardada) {
        cargandoReceta.value = true;
        urlReceta.value = await obtenerUrlReceta(urlGuardada);
        cargandoReceta.value = false;
    }

    async function cargarDniTercero(solicitudId) {
        cargandoDniTercero.value = true;
        dniTercero.value = '';
        urlsDniTercero.value = { frente: '', dorso: '' };

        const { data, error } = await obtenerDniTercero(solicitudId);

        if (error) {
            console.error(error);
        } else if (data !== null && data.frente_path && data.dorso_path) {
            dniTercero.value = data.dni ?? '';
            urlsDniTercero.value = await obtenerUrlsDni(data.frente_path, data.dorso_path);
        }

        cargandoDniTercero.value = false;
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
        dniTercero,
        urlsDniTercero,
        cargandoDniTercero,
        aprobando,
        errorAprobar,
        rechazando,
        errorRechazar,
        cargarReceta,
        cargarDniTercero,
        aprobarReceta,
        rechazarReceta,
    };
}
