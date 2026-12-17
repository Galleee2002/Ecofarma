import { ref } from 'vue';
import { reportarMensaje } from '../services/reportes.js';

export default function useReportes() {
    const reportando = ref(false);
    const errorReporte = ref('');
    // Mensajes reportados en esta visita al chat: su botón queda deshabilitado (la base rechaza el duplicado igual).
    const reportados = ref(new Set());

    async function reportar(mensajeId, motivo) {
        errorReporte.value = '';
        reportando.value = true;

        const resultado = await reportarMensaje(mensajeId, motivo);

        reportando.value = false;

        if (!resultado.ok) {
            errorReporte.value = resultado.error;
            return false;
        }

        reportados.value.add(mensajeId);
        return true;
    }

    return {
        reportando,
        errorReporte,
        reportados,
        reportar,
    };
}
