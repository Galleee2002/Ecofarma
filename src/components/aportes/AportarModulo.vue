<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import useAportes from '../../composables/useAportes.js';
import { MONTO_MAXIMO, MONTO_MINIMO, OPCION_OTRO_MONTO } from '../../constants/aportes.js';
import { formatearPesos } from '../../lib/dinero.js';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseInput from '../ui/BaseInput.vue';
import SelectorMonto from './SelectorMonto.vue';

const route = useRoute();

// Si la URL trae un monto (por ejemplo al volver a intentar), se preselecciona.
const { opcion, otroMonto, monto, montoValido, cargando, error, iniciar } = useAportes(Number(route.query.monto));

const textoBoton = computed(() => {
    if (!montoValido.value) {
        return 'Aportar con Mercado Pago';
    }
    return `Aportar ${formatearPesos(monto.value)} con Mercado Pago`;
});

const pistaOtroMonto = `Entre ${formatearPesos(MONTO_MINIMO)} y ${formatearPesos(MONTO_MAXIMO)}.`;

function alEnviar() {
    iniciar();
}
</script>

<template>
    <section
        id="aportar"
        class="flex max-w-3xl flex-col gap-4 rounded-3xl bg-surface p-4 shadow-sm sm:p-6"
        aria-labelledby="aportar-titulo"
    >
        <div class="flex flex-col gap-1">
            <h2 id="aportar-titulo" class="text-balance text-foreground">Colaborá con ecofarma</h2>
            <p class="text-sm text-muted">
                Tu aporte es voluntario y ayuda a sostener la plataforma. Los medicamentos siguen siendo gratuitos.
            </p>
        </div>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="alEnviar">
            <SelectorMonto v-model="opcion" />

            <BaseInput
                v-if="opcion === OPCION_OTRO_MONTO"
                v-model="otroMonto"
                label="Monto en pesos"
                type="number"
                inputmode="numeric"
                step="1"
                :min="MONTO_MINIMO"
                :max="MONTO_MAXIMO"
                :hint="pistaOtroMonto"
            />

            <BaseAlert v-if="error !== ''" variant="error" :message="error" />

            <BaseButton type="submit" size="lg" class="w-full" :loading="cargando">
                {{ textoBoton }}
            </BaseButton>

            <p class="text-xs text-muted">
                Pagás en Mercado Pago. Es un entorno de prueba: no se cobra dinero real.
            </p>
        </form>
    </section>
</template>
