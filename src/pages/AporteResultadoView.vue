<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CircleCheck, CircleX, Clock, HeartHandshake } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import { formatearPesos } from '../lib/dinero.js';
import { verificarAporte } from '../services/aportes.js';

const route = useRoute();
const router = useRouter();

const { aporteId, pagoId } = leerRetornoDePago(route.query);
const { cargando, error, aporte, consultar } = useVerificacionAporte(aporteId, pagoId);

// Lo que se muestra según el estado que confirmó el servidor.
const vistas = {
    aprobado: {
        icono: CircleCheck,
        claseIcono: 'text-success',
        titulo: '¡Gracias por tu aporte!',
        reintentar: false,
    },
    pendiente: {
        icono: Clock,
        claseIcono: 'text-warning',
        titulo: 'Tu pago está pendiente',
        detalle: 'Mercado Pago todavía lo está procesando. Cuando se acredite, tu aporte va a figurar como aprobado.',
        actualizar: true,
    },
    iniciado: {
        icono: Clock,
        claseIcono: 'text-warning',
        titulo: 'Todavía no recibimos el pago',
        detalle: 'Si ya pagaste, puede tardar unos minutos en aparecer. Si no, podés intentarlo de nuevo.',
        actualizar: true,
        reintentar: true,
    },
    rechazado: {
        icono: CircleX,
        claseIcono: 'text-danger',
        titulo: 'No pudimos procesar el pago',
        detalle: 'No se hizo ningún cargo. Podés intentarlo de nuevo con otro medio de pago.',
        reintentar: true,
    },
    devuelto: {
        icono: CircleX,
        claseIcono: 'text-muted',
        titulo: 'Este aporte fue devuelto',
        detalle: 'Mercado Pago te devolvió el dinero.',
    },
};

const vista = computed(() => {
    if (aporte.value === null) {
        return null;
    }
    return vistas[aporte.value.estado] ?? null;
});

const detalle = computed(() => {
    if (vista.value === null) {
        return '';
    }
    if (aporte.value.estado === 'aprobado') {
        return `Recibimos tu aporte de ${formatearPesos(aporte.value.monto)}. Ayuda a que ecofarma siga funcionando.`;
    }
    return vista.value.detalle;
});

function irAlInicio() {
    router.push({ name: 'home' });
}

function intentarDeNuevo() {
    router.push({ name: 'home', hash: '#aportar' });
}

onMounted(consultar);

// Mercado Pago vuelve con `external_reference` (el aporte) y `payment_id`. Son solo pistas:
// el estado real lo confirma el servidor consultando a Mercado Pago.
function leerRetornoDePago(consulta) {
    const aporteId = typeof consulta.external_reference === 'string' ? consulta.external_reference : '';
    const pago = typeof consulta.payment_id === 'string' ? consulta.payment_id : '';
    return { aporteId, pagoId: pago === 'null' ? '' : pago };
}

function useVerificacionAporte(aporteId, pagoId) {
    const cargando = ref(aporteId !== '');
    const error = ref('');
    const aporte = ref(null);

    async function consultar() {
        if (aporteId === '') {
            return;
        }

        cargando.value = true;
        error.value = '';

        const resultado = await verificarAporte(aporteId, pagoId);
        if (resultado.ok) {
            aporte.value = resultado.aporte;
        } else {
            error.value = resultado.error;
        }

        cargando.value = false;
    }

    return { cargando, error, aporte, consultar };
}
</script>

<template>
    <main class="pagina-media">
        <header class="flex items-center gap-3">
            <HeartHandshake :size="28" class="shrink-0 text-icon" aria-hidden="true" />
            <BaseH1 class="text-balance">Tu aporte</BaseH1>
        </header>

        <section
            class="flex flex-col items-center gap-4 rounded-3xl bg-surface p-6 text-center shadow-sm sm:p-10"
            aria-live="polite"
        >
            <BaseAlert v-if="aporteId === ''" variant="info" message="No encontramos el aporte que buscás." />

            <LoadingContext v-else :loading="cargando" mensaje="Confirmando tu pago con Mercado Pago...">
                <div v-if="error !== ''" class="flex flex-col items-center gap-3">
                    <BaseAlert variant="error" :message="error" />
                    <BaseButton variant="outline" @click="consultar">Reintentar</BaseButton>
                </div>

                <template v-else-if="vista !== null">
                    <component :is="vista.icono" :size="56" :class="vista.claseIcono" aria-hidden="true" />
                    <h2 class="text-balance text-foreground">{{ vista.titulo }}</h2>
                    <p class="max-w-prose text-muted">{{ detalle }}</p>

                    <div class="flex flex-wrap items-center justify-center gap-3">
                        <BaseButton v-if="vista.actualizar" variant="outline" @click="consultar">
                            Actualizar estado
                        </BaseButton>
                        <BaseButton v-if="vista.reintentar" @click="intentarDeNuevo">Intentar de nuevo</BaseButton>
                    </div>
                </template>
            </LoadingContext>
        </section>

        <BaseButton variant="neutral" class="self-start" @click="irAlInicio">Volver al inicio</BaseButton>
    </main>
</template>
