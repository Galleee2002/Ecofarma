import { computed, ref } from 'vue';
import { MONTO_MAXIMO, MONTO_MINIMO, MONTOS_SUGERIDOS, OPCION_OTRO_MONTO } from '../constants/aportes.js';
import { iniciarAporte, validarMonto } from '../services/aportes.js';

const MONTO_POR_DEFECTO = MONTOS_SUGERIDOS[MONTOS_SUGERIDOS.length - 1];

/**
 * Estado del formulario de aporte: el monto elegido y el envío a Mercado Pago.
 * @param {number} montoInicial Monto con el que arranca (por ejemplo, el que traía la URL).
 */
export default function useAportes(montoInicial) {
    const opcion = ref(MONTO_POR_DEFECTO);
    const otroMonto = ref('');
    const cargando = ref(false);
    const error = ref('');

    if (MONTOS_SUGERIDOS.includes(montoInicial)) {
        opcion.value = montoInicial;
    } else if (Number.isInteger(montoInicial) && montoInicial >= MONTO_MINIMO && montoInicial <= MONTO_MAXIMO) {
        opcion.value = OPCION_OTRO_MONTO;
        otroMonto.value = String(montoInicial);
    }

    const monto = computed(() => {
        if (opcion.value === OPCION_OTRO_MONTO) {
            return otroMonto.value.trim() === '' ? Number.NaN : Number(otroMonto.value);
        }
        return opcion.value;
    });

    const montoValido = computed(() => {
        return validarMonto(monto.value) === '';
    });

    /**
     * Valida el monto y manda a la persona al checkout de Mercado Pago.
     * @returns {Promise<void>} No vuelve si el pago se inicia: el navegador sale del sitio.
     */
    async function iniciar() {
        error.value = '';

        const errorMonto = validarMonto(monto.value);
        if (errorMonto !== '') {
            error.value = errorMonto;
            return;
        }

        cargando.value = true;
        const resultado = await iniciarAporte(monto.value);

        if (!resultado.ok) {
            error.value = resultado.error;
            cargando.value = false;
            return;
        }

        // El estado de carga queda activo: la página se reemplaza por el checkout.
        window.location.assign(resultado.urlPago);
    }

    return { opcion, otroMonto, monto, montoValido, cargando, error, iniciar };
}
