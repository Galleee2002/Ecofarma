<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import LoadingContext from '../ui/LoadingContext.vue';
import useValidacionReceta from '../../composables/useValidacionReceta.js';
import { CLAVE_MODAL_EXITO } from '../../constants/symbols.js';

// Revisión de una solicitud en `pendiente_receta`: muestra la receta (si la hay) y, si es para un tercero,
// el DNI y las fotos del destinatario. Se aprueba o rechaza todo junto.
const props = defineProps({
    solicitud: {
        type: Object,
        required: true,
    },
});

const emit = defineEmits(['resuelta']);

const { mostrar: mostrarModalExito } = inject(CLAVE_MODAL_EXITO);
const {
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
} = useValidacionReceta();

const motivo = ref('');
const modalRechazoAbierto = ref(false);
const rechazada = ref(false);

const tieneReceta = computed(() => {
    return Boolean(props.solicitud.receta_medica_url);
});

const esParaTercero = computed(() => {
    return props.solicitud.es_para_tercero === true;
});

const fotosDniCargadas = computed(() => {
    return urlsDniTercero.value.frente !== '' && urlsDniTercero.value.dorso !== '';
});

const fotosDni = computed(() => {
    return [
        { lado: 'frente', etiqueta: 'Frente del DNI', url: urlsDniTercero.value.frente },
        { lado: 'dorso', etiqueta: 'Dorso del DNI', url: urlsDniTercero.value.dorso },
    ];
});

const puedeAprobar = computed(() => {
    if (tieneReceta.value && urlReceta.value === '') {
        return false;
    }
    if (esParaTercero.value && !fotosDniCargadas.value) {
        return false;
    }
    return true;
});

const textoQueRevisa = computed(() => {
    if (tieneReceta.value && esParaTercero.value) {
        return 'la receta y el DNI del destinatario';
    }
    if (esParaTercero.value) {
        return 'el DNI del destinatario';
    }
    return 'la receta';
});

function cargar() {
    if (tieneReceta.value) {
        cargarReceta(props.solicitud.receta_medica_url);
    }
    if (esParaTercero.value) {
        cargarDniTercero(props.solicitud.id);
    }
}

async function alAprobar() {
    const ok = await aprobarReceta(props.solicitud.id);
    if (ok) {
        mostrarModalExito('Solicitud aprobada', 'El donante y el receptor ya pueden coordinar la entrega.');
        emit('resuelta');
    }
}

function pedirRechazo() {
    errorRechazar.value = '';
    motivo.value = '';
    modalRechazoAbierto.value = true;
}

async function alRechazar() {
    const ok = await rechazarReceta(props.solicitud.id, motivo.value);
    if (ok) {
        rechazada.value = true;
        modalRechazoAbierto.value = false;
    }
}

// El éxito se muestra cuando el modal de rechazo ya cerró, para que no se pisen al bloquear el scroll.
function alCerrarModalRechazo() {
    if (!rechazada.value) {
        return;
    }
    mostrarModalExito('Solicitud rechazada', 'La solicitud se canceló y el medicamento volvió al catálogo.');
    emit('resuelta');
}

onMounted(cargar);
</script>

<template>
    <div class="flex flex-col gap-4">
        <h3 class="text-primary">Revisión de la solicitud</h3>
        <p class="text-pretty text-sm text-muted">Revisá {{ textoQueRevisa }} antes de habilitar la entrega.</p>
        <dl class="flex flex-col gap-1 text-sm">
            <div class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Solicitante:</dt>
                <dd class="min-w-0 break-words text-foreground">{{ solicitud.profiles?.name ?? 'Sin datos' }}</dd>
            </div>
            <div v-if="esParaTercero" class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Destinatario:</dt>
                <dd class="min-w-0 break-words text-foreground">{{ solicitud.nombre_destinatario_final }}</dd>
            </div>
            <div v-if="esParaTercero" class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">DNI del destinatario:</dt>
                <dd class="text-foreground">{{ dniTercero || 'Sin dato' }}</dd>
            </div>
            <div class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Motivo:</dt>
                <dd class="min-w-0 break-words text-foreground">{{ solicitud.motivo || 'Sin dato' }}</dd>
            </div>
            <div class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Solicitado el:</dt>
                <dd class="text-foreground">{{ new Date(solicitud.created_at).toLocaleDateString('es-AR') }}</dd>
            </div>
        </dl>

        <section v-if="tieneReceta" class="flex flex-col gap-2">
            <h4 class="text-sm font-semibold text-foreground">Receta médica</h4>
            <LoadingContext :loading="cargandoReceta" mensaje="Cargando receta...">
                <a
                    v-if="urlReceta !== ''"
                    :href="urlReceta"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="flex flex-col gap-1 rounded-md text-sm font-semibold text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                    <img :src="urlReceta" alt="Receta médica adjunta" class="w-full rounded-md border border-line object-contain" />
                    Ver en tamaño completo
                </a>
                <div v-else class="flex flex-col items-start gap-3">
                    <BaseAlert variant="error" message="No pudimos cargar la foto de la receta. Intentá de nuevo en unos minutos." />
                    <BaseButton variant="outline" @click="cargarReceta(solicitud.receta_medica_url)">Reintentar</BaseButton>
                </div>
            </LoadingContext>
        </section>

        <section v-if="esParaTercero" class="flex flex-col gap-2">
            <h4 class="text-sm font-semibold text-foreground">DNI del destinatario</h4>
            <LoadingContext :loading="cargandoDniTercero" mensaje="Cargando fotos del DNI...">
                <div v-if="fotosDniCargadas" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <a
                        v-for="foto in fotosDni"
                        :key="foto.lado"
                        :href="foto.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="flex flex-col gap-1 rounded-md text-sm font-semibold text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                    >
                        <img :src="foto.url" :alt="`${foto.etiqueta} del destinatario`" class="w-full rounded-md border border-line object-contain" />
                        {{ foto.etiqueta }}
                    </a>
                </div>
                <div v-else class="flex flex-col items-start gap-3">
                    <BaseAlert variant="error" message="No pudimos cargar las fotos del DNI. Intentá de nuevo en unos minutos." />
                    <BaseButton variant="outline" @click="cargarDniTercero(solicitud.id)">Reintentar</BaseButton>
                </div>
            </LoadingContext>
        </section>

        <BaseAlert v-if="errorAprobar !== ''" variant="error" :message="errorAprobar" />

        <div class="flex flex-col gap-2 sm:flex-row">
            <BaseButton :loading="aprobando" :disabled="!puedeAprobar" @click="alAprobar">Aprobar solicitud</BaseButton>
            <BaseButton variant="danger-soft" :disabled="aprobando" @click="pedirRechazo">Rechazar solicitud</BaseButton>
        </div>

        <BaseModal
            v-model:open="modalRechazoAbierto"
            variant="danger"
            size="sm"
            title="Rechazar solicitud"
            description="La solicitud se cancela y el medicamento vuelve al catálogo. El solicitante va a ver el motivo en Mis solicitudes."
            :locked="rechazando"
            :close-on-backdrop="!rechazando"
            :close-on-esc="!rechazando"
            @close="alCerrarModalRechazo"
        >
            <div class="flex flex-col gap-3">
                <BaseTextarea
                    id="motivo-rechazo-receta"
                    v-model="motivo"
                    label="Motivo del rechazo"
                    :rows="3"
                    :maxlength="300"
                    show-counter
                    :disabled="rechazando"
                />
                <BaseAlert v-if="errorRechazar !== ''" variant="error" :message="errorRechazar" />
            </div>
            <template #footer>
                <BaseButton variant="outline" :disabled="rechazando" @click="modalRechazoAbierto = false">
                    No, volver
                </BaseButton>
                <BaseButton variant="danger" :loading="rechazando" @click="alRechazar">Sí, rechazar</BaseButton>
            </template>
        </BaseModal>
    </div>
</template>
