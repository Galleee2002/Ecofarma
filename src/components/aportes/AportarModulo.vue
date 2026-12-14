<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Heart, LoaderCircle } from '@lucide/vue';
import useAportes from '../../composables/useAportes.js';
import { MONTO_MAXIMO, MONTO_MINIMO, OPCION_OTRO_MONTO } from '../../constants/aportes.js';
import { formatearPesos } from '../../lib/dinero.js';
import BaseAlert from '../ui/BaseAlert.vue';
import SelectorMonto from './SelectorMonto.vue';

const route = useRoute();
const idMonto = useId();
const campoMonto = ref(null);

const { opcion, otroMonto, cargando, error, iniciar } = useAportes(Number(route.query.monto));

const pistaOtroMonto = `Entre ${formatearPesos(MONTO_MINIMO)} y ${formatearPesos(MONTO_MAXIMO)}.`;

const valorIngresado = computed(() => {
    if (opcion.value === OPCION_OTRO_MONTO) {
        return otroMonto.value;
    }
    return '';
});

watch(opcion, (valor, anterior) => {
    if (valor !== OPCION_OTRO_MONTO) {
        otroMonto.value = '';
        return;
    }

    if (anterior !== OPCION_OTRO_MONTO) {
        nextTick(() => {
            campoMonto.value?.focus();
        });
    }
});

function alEscribirMonto(evento) {
    const digitos = evento.target.value.replace(/\D/g, '').slice(0, 6);
    evento.target.value = digitos;
    otroMonto.value = digitos;
    if (opcion.value !== OPCION_OTRO_MONTO) {
        opcion.value = OPCION_OTRO_MONTO;
    }
}

function alEnviar() {
    iniciar();
}
</script>

<template>
    <form
        id="aportar"
        class="aporte-panel"
        aria-labelledby="aportar-titulo"
        novalidate
        @submit.prevent="alEnviar"
    >
        <div class="aporte-hero">
            <h2 id="aportar-titulo" class="aporte-titulo">
                <span class="block">Pequeños aportes,</span>
                <span class="aporte-titulo-verde block">grandes cambios.</span>
            </h2>
            <span class="aporte-regla" aria-hidden="true"></span>
            <p class="aporte-bajada">
                Con tu donación, seguimos conectando medicamentos y cuidando el planeta.
            </p>
            <div class="campo-monto mt-10">
                <label class="sr-only" :for="idMonto">Monto en pesos</label>
                <span class="campo-monto-signo" aria-hidden="true">$</span>
                <span class="campo-monto-divisor" aria-hidden="true"></span>
                <input
                    :id="idMonto"
                    ref="campoMonto"
                    class="campo-monto-input"
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="6"
                    placeholder="Ingresá un monto..."
                    :value="valorIngresado"
                    @input="alEscribirMonto"
                />
            </div>

            <p v-if="opcion === OPCION_OTRO_MONTO" class="aporte-nota mt-2">
                {{ pistaOtroMonto }}
            </p>

            <SelectorMonto v-model="opcion" class="mt-4" />

            <BaseAlert v-if="error !== ''" variant="error" :message="error" class="mt-4" />

            <button
                type="submit"
                class="boton-aportar mt-4"
                :disabled="cargando"
                :aria-busy="cargando ? true : undefined"
            >
                <LoaderCircle
                    v-if="cargando"
                    class="shrink-0 animate-spin motion-reduce:animate-none"
                    :size="18"
                    aria-hidden="true"
                />
                <Heart v-else :size="18" aria-hidden="true" />
                Donar ahora
            </button>
        </div>
    </form>
</template>
