<script setup>
import { onMounted } from 'vue';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import useAuth from '../composables/useAuth.js';
import useDonaciones from '../composables/useDonaciones.js';
import BaseH1 from '../components/ui/BaseH1.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';

const { sesion } = useAuth();
const { donaciones, cargando: cargandoDonaciones, error: errorDonaciones, cargarMisDonaciones } = useDonaciones();

const textosEstadoDonacion = {
    pendiente_revision: 'En revisión',
    disponible: 'Disponible',
    reservado: 'Reservado',
    entregado: 'Entregado',
    rechazado: 'Rechazado',
};

const variantesEstadoDonacion = {
    pendiente_revision: 'warning',
    disponible: 'success',
    reservado: 'info',
    entregado: 'success',
    rechazado: 'danger',
};

function textoEstadoDonacion(estado) {
    if (textosEstadoDonacion[estado]) {
        return textosEstadoDonacion[estado];
    }
    return estado;
}

function varianteEstadoDonacion(estado) {
    if (variantesEstadoDonacion[estado]) {
        return variantesEstadoDonacion[estado];
    }
    return 'neutral';
}

function formatearFecha(fecha) {
    const partes = fecha.split('-');
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function recargarDonaciones() {
    cargarMisDonaciones(sesion.value.user.id);
}

onMounted(recargarDonaciones);
</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="pagina-media">
            <header class="perfil-entrada flex flex-col gap-1">
                <RouterLink :to="{ name: 'perfil' }" class="boton-volver-circular mb-2" aria-label="Volver al perfil">
                    <ChevronLeft :size="22" aria-hidden="true" />
                </RouterLink>
                <BaseH1 class="text-balance">Mis donaciones</BaseH1>
                <p class="text-pretty text-muted">Revisá el estado de lo que publicaste.</p>
            </header>

            <BaseCard variant="surface" padding="md" class="perfil-entrada perfil-entrada-2 rounded-lg shadow-md sm:p-8">
                <LoadingContext :loading="cargandoDonaciones" mensaje="Cargando tus donaciones...">
                    <div v-if="errorDonaciones !== ''" class="flex flex-col items-start gap-3">
                        <BaseAlert variant="error" :message="errorDonaciones" />
                        <BaseButton variant="outline" @click="recargarDonaciones">Reintentar</BaseButton>
                    </div>
                    <BaseAlert
                        v-else-if="donaciones.length === 0"
                        variant="info"
                        message="Todavía no publicaste donaciones."
                    />
                    <TransitionGroup v-else name="perfil-lista" tag="ul" class="flex flex-col gap-3">
                        <li
                            v-for="donacion in donaciones"
                            :key="donacion.id"
                            class="rounded-md border border-line bg-surface p-4 shadow-sm"
                        >
                            <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div class="min-w-0 flex-1">
                                    <h2 class="text-balance break-words text-lg text-primary">{{ donacion.nombre_comercial }}</h2>
                                    <p class="mt-1 text-sm text-muted">
                                        {{ donacion.principio_activo }} {{ donacion.concentracion }}
                                    </p>
                                    <p class="text-sm text-muted">Cantidad: {{ donacion.cantidad_disponible }}</p>
                                    <p class="text-sm text-icon">Vence: {{ formatearFecha(donacion.fecha_vencimiento) }}</p>
                                </div>
                                <BaseStatus class="self-start" :variant="varianteEstadoDonacion(donacion.estado)">
                                    {{ textoEstadoDonacion(donacion.estado) }}
                                </BaseStatus>
                            </div>
                            <BaseAlert
                                v-if="donacion.estado === 'rechazado' && donacion.motivo_rechazo"
                                class="mt-3"
                                variant="warning"
                                :message="`Motivo del rechazo: ${donacion.motivo_rechazo}`"
                            />
                            <RouterLink
                                v-if="donacion.estado === 'reservado' && donacion.solicitud_id"
                                :to="{ name: 'chat-solicitud', params: { solicitudId: donacion.solicitud_id } }"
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
