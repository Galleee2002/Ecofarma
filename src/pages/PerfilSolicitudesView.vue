<script setup>
import { onMounted } from 'vue';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import useAuth from '../composables/useAuth.js';
import useSolicitudes from '../composables/useSolicitudes.js';
import BaseH1 from '../components/ui/BaseH1.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';

const { sesion } = useAuth();
const { solicitudes, cargando: cargandoSolicitudes, error: errorSolicitudes, cargarMisSolicitudes } = useSolicitudes();

const textosEstadoSolicitud = {
    pendiente_coordinacion: 'Coordinando entrega',
    en_camino: 'En camino',
    completado: 'Entregado',
    cancelado: 'Cancelada',
};

const variantesEstadoSolicitud = {
    pendiente_coordinacion: 'warning',
    en_camino: 'info',
    completado: 'success',
    cancelado: 'danger',
};

function textoEstadoSolicitud(estado) {
    if (textosEstadoSolicitud[estado]) {
        return textosEstadoSolicitud[estado];
    }
    return estado;
}

function varianteEstadoSolicitud(estado) {
    if (variantesEstadoSolicitud[estado]) {
        return variantesEstadoSolicitud[estado];
    }
    return 'neutral';
}

function formatearFechaHora(fecha) {
    return new Date(fecha).toLocaleDateString('es-AR');
}

function recargarSolicitudes() {
    cargarMisSolicitudes(sesion.value.user.id);
}

onMounted(recargarSolicitudes);
</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="pagina-media">
            <header class="perfil-entrada flex flex-col gap-1">
                <RouterLink :to="{ name: 'perfil' }" class="boton-volver-circular mb-2" aria-label="Volver al perfil">
                    <ChevronLeft :size="22" aria-hidden="true" />
                </RouterLink>
                <BaseH1 class="text-balance">Mis solicitudes</BaseH1>
                <p class="text-pretty text-muted">Seguí los pedidos que hiciste.</p>
            </header>

            <BaseCard variant="surface" padding="md" class="perfil-entrada perfil-entrada-2 rounded-lg shadow-md sm:p-8">
                <LoadingContext :loading="cargandoSolicitudes" mensaje="Cargando tus solicitudes...">
                    <div v-if="errorSolicitudes !== ''" class="flex flex-col items-start gap-3">
                        <BaseAlert variant="error" :message="errorSolicitudes" />
                        <BaseButton variant="outline" @click="recargarSolicitudes">Reintentar</BaseButton>
                    </div>
                    <BaseAlert
                        v-else-if="solicitudes.length === 0"
                        variant="info"
                        message="Todavía no hiciste solicitudes."
                    />
                    <TransitionGroup v-else name="perfil-lista" tag="ul" class="flex flex-col gap-3">
                        <li
                            v-for="solicitud in solicitudes"
                            :key="solicitud.id"
                            class="rounded-md border border-line bg-surface p-4 shadow-sm"
                        >
                            <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div class="min-w-0 flex-1">
                                    <h2 v-if="solicitud.medicamentos" class="text-balance break-words text-lg text-primary">
                                        {{ solicitud.medicamentos.nombre_comercial }}
                                    </h2>
                                    <p v-if="solicitud.medicamentos" class="mt-1 text-sm text-muted">
                                        {{ solicitud.medicamentos.principio_activo }}
                                    </p>
                                    <p class="text-sm text-muted">Solicitado el {{ formatearFechaHora(solicitud.created_at) }}</p>
                                    <p v-if="solicitud.fecha_entrega" class="text-sm text-icon">
                                        Entregado el {{ formatearFechaHora(solicitud.fecha_entrega) }}
                                    </p>
                                    <p v-if="solicitud.codigo" class="text-sm">
                                        Código de retiro:
                                        <strong class="tabular-nums">{{ solicitud.codigo }}</strong>
                                    </p>
                                </div>
                                <BaseStatus class="self-start" :variant="varianteEstadoSolicitud(solicitud.estado)">
                                    {{ textoEstadoSolicitud(solicitud.estado) }}
                                </BaseStatus>
                            </div>
                            <BaseAlert
                                v-if="solicitud.errorCodigo"
                                class="mt-3"
                                variant="warning"
                                message="Código no disponible. Recargá la página para intentar de nuevo."
                            />
                            <RouterLink
                                v-if="solicitud.estado === 'pendiente_coordinacion' || solicitud.estado === 'en_camino'"
                                :to="{ name: 'chat-solicitud', params: { solicitudId: solicitud.id } }"
                                class="mt-3 enlace-chat"
                            >
                                Abrir chat
                            </RouterLink>
                        </li>
                    </TransitionGroup>
                </LoadingContext>
            </BaseCard>
        </div>
    </main>
</template>
