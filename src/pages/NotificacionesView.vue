<script setup>
import { ArrowLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import useNotificaciones from '../composables/useNotificaciones.js';
import {
    iconosNotificacion,
    rutasNotificacion,
    subtitulosNotificacion,
    titulosNotificacion,
} from '../constants/tiposNotificacion.js';
import { formatearTiempoRelativo } from '../lib/fechas.js';

const { notificaciones, noLeidas, cargando, error, marcarLeida, marcarTodas } = useNotificaciones();

function formatearFechaHora(fecha) {
    return new Date(fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}

// Los avisos con pantalla propia van ahí; el resto de los de una solicitud abren su chat.
function destino(notificacion) {
    const ruta = rutasNotificacion[notificacion.tipo];
    if (ruta === undefined && notificacion.solicitud_id !== null) {
        return { name: 'chat-solicitud', params: { solicitudId: notificacion.solicitud_id } };
    }
    return { name: ruta ?? 'home' };
}
</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="mx-auto flex w-full max-w-3xl flex-col pb-8">
            <header class="perfil-entrada flex items-center gap-4 px-6 pt-8 pb-6">
                <RouterLink
                    :to="{ name: 'home' }"
                    class="boton-volver-circular self-center bg-primary-soft"
                    aria-label="Volver al inicio"
                >
                    <ArrowLeft :size="22" aria-hidden="true" />
                </RouterLink>
                <div class="min-w-0">
                    <BaseH1 class="text-balance text-foreground">Notificaciones</BaseH1>
                    <p v-if="cargando || error !== ''" class="text-pretty text-muted">
                        Enterate de los pedidos, mensajes y entregas de tus medicamentos.
                    </p>
                    <p v-else-if="noLeidas === 0" class="text-pretty text-muted">No tenés notificaciones nuevas.</p>
                    <p v-else class="text-pretty text-muted">
                        Tenés
                        <span class="font-semibold text-primary">
                            {{ noLeidas }} {{ noLeidas === 1 ? 'notificación' : 'notificaciones' }}
                        </span>
                        {{ noLeidas === 1 ? 'nueva' : 'nuevas' }}
                    </p>
                </div>
            </header>

            <section class="perfil-entrada perfil-entrada-2 px-6" aria-label="Lista de notificaciones">
                <LoadingContext :loading="cargando" mensaje="Cargando tus notificaciones...">
                    <BaseAlert v-if="error !== ''" variant="error" :message="error" />
                    <BaseAlert
                        v-else-if="notificaciones.length === 0"
                        variant="info"
                        message="Todavía no tenés notificaciones."
                    />
                    <template v-else>
                        <div v-if="noLeidas > 0" class="mb-3 flex justify-end">
                            <BaseButton variant="ghost" size="sm" @click="marcarTodas">
                                Marcar todas como leídas
                            </BaseButton>
                        </div>

                        <ol
                            class="-mx-6 divide-y divide-line border-y border-line sm:mx-0 sm:overflow-hidden sm:rounded-lg sm:border"
                        >
                            <li v-for="notificacion in notificaciones" :key="notificacion.id">
                                <RouterLink
                                    :to="destino(notificacion)"
                                    class="fila-notificacion"
                                    :class="
                                        notificacion.leida
                                            ? 'border-l-transparent bg-background hover:bg-surface'
                                            : 'border-l-primary-soft bg-surface hover:bg-background'
                                    "
                                    @click="marcarLeida(notificacion.id)"
                                >
                                    <span
                                        class="flex size-12 shrink-0 items-center justify-center rounded-full"
                                        :class="
                                            notificacion.leida
                                                ? 'bg-primary-soft/50 text-primary/70'
                                                : 'bg-primary-soft text-primary'
                                        "
                                        aria-hidden="true"
                                    >
                                        <component
                                            :is="iconosNotificacion[notificacion.tipo]"
                                            :size="24"
                                            stroke-width="1.75"
                                        />
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-start justify-between gap-3">
                                            <h2 class="min-w-0 text-balance text-base font-bold text-primary">
                                                <span v-if="!notificacion.leida" class="sr-only">Sin leer. </span>
                                                {{ titulosNotificacion[notificacion.tipo] }}
                                            </h2>
                                            <time
                                                :datetime="notificacion.created_at"
                                                :title="formatearFechaHora(notificacion.created_at)"
                                                class="shrink-0 pt-0.5 text-sm italic text-muted"
                                            >
                                                {{ formatearTiempoRelativo(notificacion.created_at) }}
                                            </time>
                                        </div>
                                        <p
                                            class="text-sm font-semibold"
                                            :class="notificacion.leida ? 'text-foreground/70' : 'text-primary/80'"
                                        >
                                            {{ subtitulosNotificacion[notificacion.tipo] }}
                                        </p>
                                        <p
                                            class="mt-0.5 text-pretty wrap-break-word"
                                            :class="notificacion.leida ? 'text-foreground/70' : 'text-foreground'"
                                        >
                                            {{ notificacion.mensaje }}
                                        </p>
                                    </div>
                                </RouterLink>
                            </li>
                        </ol>
                    </template>
                </LoadingContext>
            </section>
        </div>
    </main>
</template>
