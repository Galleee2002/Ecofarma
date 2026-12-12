<script setup>
import { inject, onMounted, ref } from 'vue';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import LoadingContext from '../ui/LoadingContext.vue';
import useValidacionReceta from '../../composables/useValidacionReceta.js';
import { CLAVE_MODAL_EXITO } from '../../constants/symbols.js';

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
    aprobando,
    errorAprobar,
    rechazando,
    errorRechazar,
    cargarReceta,
    aprobarReceta,
    rechazarReceta,
} = useValidacionReceta();

const motivo = ref('');
const modalRechazoAbierto = ref(false);
const rechazada = ref(false);

function cargar() {
    cargarReceta(props.solicitud.receta_medica_url);
}

async function alAprobar() {
    const ok = await aprobarReceta(props.solicitud.id);
    if (ok) {
        mostrarModalExito('Receta aprobada', 'El donante y el receptor ya pueden coordinar la entrega.');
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
    mostrarModalExito('Receta rechazada', 'La solicitud se canceló y el medicamento volvió al catálogo.');
    emit('resuelta');
}

onMounted(cargar);
</script>

<template>
    <div class="flex flex-col gap-4">
        <h3 class="text-primary">Receta médica</h3>
        <dl class="flex flex-col gap-1 text-sm">
            <div class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Solicitante:</dt>
                <dd class="min-w-0 break-words text-foreground">{{ solicitud.profiles?.name ?? 'Sin datos' }}</dd>
            </div>
            <div v-if="solicitud.es_para_tercero" class="flex min-w-0 flex-wrap gap-x-2">
                <dt class="text-muted">Destinatario:</dt>
                <dd class="min-w-0 break-words text-foreground">{{ solicitud.nombre_destinatario_final }}</dd>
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
                <BaseButton variant="outline" @click="cargar">Reintentar</BaseButton>
            </div>
        </LoadingContext>

        <BaseAlert v-if="errorAprobar !== ''" variant="error" :message="errorAprobar" />

        <div class="flex flex-col gap-2 sm:flex-row">
            <BaseButton :loading="aprobando" :disabled="urlReceta === ''" @click="alAprobar">Aprobar receta</BaseButton>
            <BaseButton variant="danger-soft" :disabled="aprobando" @click="pedirRechazo">Rechazar receta</BaseButton>
        </div>

        <BaseModal
            v-model:open="modalRechazoAbierto"
            variant="danger"
            size="sm"
            title="Rechazar receta"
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
