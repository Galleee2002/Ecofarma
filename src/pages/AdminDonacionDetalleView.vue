<script setup>
import { computed, inject, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import FichaMedicamento from '../components/medicamentos/FichaMedicamento.vue';
import ValidacionReceta from '../components/medicamentos/ValidacionReceta.vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCombobox from '../components/ui/BaseCombobox.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import BaseTextarea from '../components/ui/BaseTextarea.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import useModeracion from '../composables/useModeracion.js';
import { textosEstadoDonacion, variantesEstadoDonacion } from '../constants/estadosDonacion.js';
import { CLAVE_MODAL_EXITO } from '../constants/symbols.js';
import { obtenerFechaDeHoy } from '../lib/fechas.js';

const route = useRoute();
const { mostrar: mostrarModalExito } = inject(CLAVE_MODAL_EXITO);
const {
    donacion,
    cargando,
    error,
    errorVademecum,
    opcionesVademecum,
    textoSugerido,
    aprobando,
    errorAprobar,
    mensajeAprobar,
    rechazando,
    errorRechazar,
    mensajeRechazar,
    cargarDonacion,
    aprobarDonacion,
    rechazarDonacion,
} = useModeracion();

const entradaElegida = ref('');
const motivo = ref('');
const modalRechazoAbierto = ref(false);

const requiereReceta = computed(() => {
    if (donacion.value.medicamento_habilitado_id === null) {
        return true;
    }
    return donacion.value.medicamentos_habilitados?.requiere_receta === true;
});

const vencida = computed(() => {
    return donacion.value.fecha_vencimiento < obtenerFechaDeHoy();
});

const puedeRechazar = computed(() => {
    return donacion.value.estado === 'pendiente_revision' || donacion.value.estado === 'disponible';
});

const fechaPublicacion = computed(() => {
    return new Date(donacion.value.created_at).toLocaleDateString('es-AR');
});

const destinoVademecum = computed(() => {
    const query = {
        principio_activo: donacion.value.principio_activo,
        concentracion: donacion.value.concentracion,
        forma_farmaceutica: donacion.value.forma_farmaceutica,
        nombre_comercial: donacion.value.nombre_comercial,
    };
    return { name: 'admin-vademecum', query };
});

async function cargar(id) {
    await cargarDonacion(id);
    entradaElegida.value = textoSugerido.value;
}

async function alAprobar() {
    const ok = await aprobarDonacion(entradaElegida.value);
    if (ok) {
        mostrarModalExito('Donación aprobada', mensajeAprobar.value);
        mensajeAprobar.value = '';
    }
}

function pedirRechazo() {
    errorRechazar.value = '';
    motivo.value = '';
    modalRechazoAbierto.value = true;
}

async function alRechazar() {
    const ok = await rechazarDonacion(motivo.value);
    if (ok) {
        modalRechazoAbierto.value = false;
    }
}

// El éxito se muestra cuando el modal de rechazo ya cerró, para que no se pisen al bloquear el scroll.
function alCerrarModalRechazo() {
    if (mensajeRechazar.value === '') {
        return;
    }
    mostrarModalExito('Donación rechazada', mensajeRechazar.value);
    mensajeRechazar.value = '';
}

watch(
    () => {
        return route.params.id;
    },
    (id) => {
        // Al salir de la página el parámetro desaparece antes de que termine la transición.
        if (id !== undefined) {
            cargar(id);
        }
    },
    { immediate: true },
);
</script>

<template>
    <section class="flex flex-col gap-6">
        <RouterLink :to="{ name: 'admin-donaciones' }" class="boton-volver-circular" aria-label="Volver a las donaciones">
            <ChevronLeft :size="22" aria-hidden="true" />
        </RouterLink>

        <LoadingContext :loading="cargando" mensaje="Cargando donación...">
            <div v-if="error !== ''" class="flex flex-col items-start gap-3">
                <BaseAlert variant="error" :message="error" />
                <BaseButton variant="outline" @click="cargar(route.params.id)">Reintentar</BaseButton>
            </div>

            <div v-else-if="donacion !== null" class="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start">
                <FichaMedicamento class="min-w-0" :medicamento="donacion" :requiere-receta="requiereReceta" />

                <div class="flex min-w-0 flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-sm sm:p-6">
                    <h2 class="text-primary">Moderación</h2>
                    <dl class="flex flex-col gap-1 text-sm">
                        <div class="flex min-w-0 flex-wrap gap-x-2">
                            <dt class="text-muted">Donante:</dt>
                            <dd class="min-w-0 break-words text-foreground">{{ donacion.profiles?.name ?? 'Sin datos' }}</dd>
                        </div>
                        <div class="flex min-w-0 flex-wrap gap-x-2">
                            <dt class="text-muted">Publicada el:</dt>
                            <dd class="text-foreground">{{ fechaPublicacion }}</dd>
                        </div>
                    </dl>
                    <BaseStatus :variant="variantesEstadoDonacion[donacion.estado_visible] ?? 'neutral'">
                        {{ textosEstadoDonacion[donacion.estado_visible] ?? donacion.estado_visible }}
                    </BaseStatus>

                    <BaseAlert
                        v-if="donacion.estado === 'rechazado' && donacion.motivo_rechazo"
                        variant="warning"
                        :message="`Motivo del rechazo: ${donacion.motivo_rechazo}`"
                    />

                    <template v-if="donacion.estado === 'pendiente_revision'">
                        <BaseAlert
                            v-if="vencida"
                            variant="warning"
                            message="Esta donación está vencida. No se puede aprobar, solo rechazar."
                        />
                        <form v-else class="flex flex-col gap-3" novalidate @submit.prevent="alAprobar">
                            <BaseAlert v-if="errorVademecum !== ''" variant="warning" :message="errorVademecum" />
                            <BaseCombobox
                                id="entrada-vademecum"
                                v-model="entradaElegida"
                                label="Entrada del vademécum"
                                placeholder="Principio activo · concentración · forma"
                                hint="Al aprobarla se publica en el catálogo con los datos de la entrada elegida."
                                :options="opcionesVademecum"
                                :error="errorAprobar"
                            />
                            <RouterLink
                                :to="destinoVademecum"
                                class="w-fit font-sans font-semibold text-primary underline hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                            >
                                Agregar al vademécum
                            </RouterLink>
                            <BaseButton type="submit" class="w-full sm:w-auto sm:self-start" :loading="aprobando">
                                Aprobar y publicar
                            </BaseButton>
                        </form>
                    </template>
                    <BaseAlert
                        v-else-if="donacion.estado === 'disponible'"
                        variant="info"
                        message="Esta donación ya está publicada en el catálogo. Podés rechazarla si incumple los Términos."
                    />
                    <ValidacionReceta
                        v-else-if="donacion.solicitud_receta !== null"
                        :key="donacion.solicitud_receta.id"
                        :solicitud="donacion.solicitud_receta"
                        @resuelta="cargar(route.params.id)"
                    />
                    <BaseAlert v-else variant="info" message="Esta donación ya no se puede moderar." />

                    <BaseButton
                        v-if="puedeRechazar"
                        variant="danger-soft"
                        class="w-full sm:w-auto sm:self-start"
                        @click="pedirRechazo"
                    >
                        Rechazar
                    </BaseButton>
                </div>
            </div>
        </LoadingContext>

        <BaseModal
            v-model:open="modalRechazoAbierto"
            variant="danger"
            size="sm"
            title="Rechazar donación"
            :description="`Vas a rechazar ${donacion?.nombre_comercial ?? 'esta donación'}. El donante va a ver el motivo en Mis donaciones.`"
            :locked="rechazando"
            :close-on-backdrop="!rechazando"
            :close-on-esc="!rechazando"
            @close="alCerrarModalRechazo"
        >
            <div class="flex flex-col gap-3">
                <BaseTextarea
                    id="motivo-rechazo"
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
                <BaseButton variant="danger" :loading="rechazando" @click="alRechazar">
                    Sí, rechazar
                </BaseButton>
            </template>
        </BaseModal>
    </section>
</template>
