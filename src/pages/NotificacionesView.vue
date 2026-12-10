<script setup>
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import useNotificaciones from '../composables/useNotificaciones.js';
import { iconosNotificacion, titulosNotificacion } from '../constants/tiposNotificacion.js';

const { notificaciones, noLeidas, cargando, error, marcarLeida, marcarTodas } = useNotificaciones();

function formatearFechaHora(fecha) {
    return new Date(fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}
</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="pagina-media">
            <header class="perfil-entrada flex flex-col gap-1">
                <RouterLink :to="{ name: 'home' }" class="boton-volver-circular mb-2" aria-label="Volver al inicio">
                    <ChevronLeft :size="22" aria-hidden="true" />
                </RouterLink>
                <BaseH1 class="text-balance">Notificaciones</BaseH1>
                <p class="text-pretty text-muted">Enterate de los pedidos, mensajes y entregas de tus medicamentos.</p>
            </header>

            <BaseCard variant="surface" padding="md" class="perfil-entrada perfil-entrada-2 rounded-lg shadow-md sm:p-8">
                <LoadingContext :loading="cargando" mensaje="Cargando tus notificaciones...">
                    <BaseAlert v-if="error !== ''" variant="error" :message="error" />
                    <BaseAlert
                        v-else-if="notificaciones.length === 0"
                        variant="info"
                        message="Todavía no tenés notificaciones."
                    />
                    <div v-else class="flex flex-col gap-4">
                        <BaseButton
                            v-if="noLeidas > 0"
                            variant="ghost"
                            size="sm"
                            class="self-end"
                            @click="marcarTodas"
                        >
                            Marcar todas como leídas
                        </BaseButton>

                        <ol class="flex flex-col gap-3">
                            <li v-for="notificacion in notificaciones" :key="notificacion.id">
                                <RouterLink
                                    :to="{ name: 'chat-solicitud', params: { solicitudId: notificacion.solicitud_id } }"
                                    class="flex items-start gap-3 rounded-md border p-4 shadow-sm transition duration-150 ease-out hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
                                    :class="notificacion.leida ? 'border-line bg-surface' : 'border-primary-soft bg-primary-soft/40'"
                                    @click="marcarLeida(notificacion.id)"
                                >
                                    <component
                                        :is="iconosNotificacion[notificacion.tipo]"
                                        :size="22"
                                        stroke-width="1.75"
                                        class="mt-0.5 shrink-0 text-icon"
                                        aria-hidden="true"
                                    />
                                    <div class="min-w-0 flex-1">
                                        <h2 class="text-base text-primary">{{ titulosNotificacion[notificacion.tipo] }}</h2>
                                        <p class="text-pretty break-words text-foreground">{{ notificacion.mensaje }}</p>
                                        <p class="mt-1 text-sm text-muted">{{ formatearFechaHora(notificacion.created_at) }}</p>
                                    </div>
                                    <span
                                        v-if="!notificacion.leida"
                                        class="mt-2 size-2.5 shrink-0 rounded-full bg-secondary"
                                    >
                                        <span class="sr-only">Sin leer</span>
                                    </span>
                                </RouterLink>
                            </li>
                        </ol>
                    </div>
                </LoadingContext>
            </BaseCard>
        </div>
    </main>
</template>
