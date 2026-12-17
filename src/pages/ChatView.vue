<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { ChevronLeft, LoaderCircle, Send, TriangleAlert } from '@lucide/vue';
import { useRoute } from 'vue-router';
import useAuth from '../composables/useAuth.js';
import useMensajes from '../composables/useMensajes.js';
import useNotificaciones from '../composables/useNotificaciones.js';
import useReportes from '../composables/useReportes.js';
import useSolicitudes from '../composables/useSolicitudes.js';
import useToast from '../composables/useToast.js';
import { LARGO_MAXIMO_MOTIVO_REPORTE } from '../services/reportes.js';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseDatePicker from '../components/ui/BaseDatePicker.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseTextarea from '../components/ui/BaseTextarea.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';

const route = useRoute();
const { sesion, perfil } = useAuth();
const { mensajes, solicitud, nombreOtro, cargando, enviando, error, errorEnvio, cargarChat, enviarMensaje } = useMensajes();
const { confirmando, errorConfirmar, mensajeConfirmar, cancelando, errorCancelar, mensajeCancelar, confirmarEntrega, cancelarSolicitud } =
    useSolicitudes();
const { marcarDeSolicitud } = useNotificaciones();

const { cuentaSuspendida, avisoSuspension, puedeEscribir, esDonante, tituloChat, esPropio, formatearFecha } = useChatEstado(
    sesion,
    perfil,
    solicitud,
);
const {
    reportando,
    errorReporte,
    reportados,
    mensajeAReportar,
    motivoReporte,
    modalReporteAbierto,
    abrirReporte,
    alReportar,
} = useReporteMensaje();
const { hilo } = useChatScroll(mensajes, cargando);
const { texto, alEnviar } = useChatFormulario(route, sesion, enviarMensaje);
const { dia, hora, lugar, errorEncuentro, fechaMinima, alProponer } = usePropuestaEncuentro(route, sesion, enviarMensaje);
const { codigo, codigoValido, confirmarCancelacion, alConfirmar, alCancelar } = useChatAcciones(
    route,
    sesion,
    cargarChat,
    confirmarEntrega,
    cancelarSolicitud,
);

function useChatEstado(sesion, perfil, solicitud) {
    const cuentaSuspendida = computed(() => {
        return perfil.value !== null && perfil.value.is_validado === false;
    });

    const avisoSuspension = computed(() => {
        if (!cuentaSuspendida.value || !perfil.value.suspendida_hasta) {
            return 'Tu cuenta está suspendida y no podés enviar mensajes.';
        }
        const hasta = new Date(perfil.value.suspendida_hasta).toLocaleString('es-AR', {
            dateStyle: 'short',
            timeStyle: 'short',
        });
        return `Tu cuenta está suspendida hasta el ${hasta} y no podés enviar mensajes.`;
    });

    const puedeEscribir = computed(() => {
        if (cuentaSuspendida.value || solicitud.value === null) {
            return false;
        }
        return solicitud.value.estado === 'pendiente_coordinacion' || solicitud.value.estado === 'en_camino';
    });

    const esDonante = computed(() => {
        if (solicitud.value === null || solicitud.value.medicamentos === null || sesion.value === null) {
            return false;
        }
        return solicitud.value.medicamentos.user_id === sesion.value.user.id;
    });

    const tituloChat = computed(() => {
        if (solicitud.value !== null && solicitud.value.medicamentos !== null) {
            return solicitud.value.medicamentos.nombre_comercial;
        }
        return 'Chat';
    });

    function esPropio(mensaje) {
        return mensaje.user_id === sesion.value.user.id;
    }

    function formatearFecha(fecha) {
        return new Date(fecha).toLocaleString('es-AR');
    }

    return {
        cuentaSuspendida,
        avisoSuspension,
        puedeEscribir,
        esDonante,
        tituloChat,
        esPropio,
        formatearFecha,
    };
}

function useChatScroll(mensajes, cargando) {
    const hilo = ref(null);

    function irAlFinal() {
        nextTick(() => {
            const nodo = hilo.value;
            if (nodo === null) {
                return;
            }
            const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            nodo.scrollTo({
                top: nodo.scrollHeight,
                behavior: reducido ? 'auto' : 'smooth',
            });
        });
    }

    watch(
        () => {
            return mensajes.value.length;
        },
        () => {
            irAlFinal();
        },
    );

    watch(cargando, (valor) => {
        if (!valor) {
            irAlFinal();
        }
    });

    return {
        hilo,
    };
}

function useChatFormulario(route, sesion, enviarMensaje) {
    const texto = ref('');

    async function alEnviar() {
        const ok = await enviarMensaje(route.params.solicitudId, sesion.value.user.id, texto.value);
        if (ok) {
            texto.value = '';
        }
    }

    return {
        texto,
        alEnviar,
    };
}

function usePropuestaEncuentro(route, sesion, enviarMensaje) {
    const dia = ref('');
    const hora = ref('');
    const lugar = ref('');
    const errorEncuentro = ref('');

    function fechaMinima() {
        const maniana = new Date();
        maniana.setDate(maniana.getDate() + 1);
        const anio = maniana.getFullYear();
        const mes = String(maniana.getMonth() + 1).padStart(2, '0');
        const diaManiana = String(maniana.getDate()).padStart(2, '0');
        return `${anio}-${mes}-${diaManiana}`;
    }

    function formatearDia(valor) {
        const partes = valor.split('-');
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }

    async function alProponer() {
        errorEncuentro.value = '';
        const lugarTexto = lugar.value.trim();

        if (dia.value === '' || hora.value === '' || lugarTexto === '') {
            errorEncuentro.value = 'Completá el día, la hora y el lugar del encuentro.';
            return;
        }

        if (dia.value < fechaMinima()) {
            errorEncuentro.value = 'El día del encuentro tiene que ser a partir de mañana.';
            return;
        }

        const mensaje = `Propongo encontrarnos el ${formatearDia(dia.value)} a las ${hora.value} en ${lugarTexto}.`;
        const ok = await enviarMensaje(route.params.solicitudId, sesion.value.user.id, mensaje);
        if (ok) {
            dia.value = '';
            hora.value = '';
            lugar.value = '';
        }
    }

    return {
        dia,
        hora,
        lugar,
        errorEncuentro,
        fechaMinima,
        alProponer,
    };
}

function useChatAcciones(route, sesion, cargarChat, confirmarEntrega, cancelarSolicitud) {
    const codigo = ref('');
    const confirmarCancelacion = ref(false);
    const codigoValido = computed(() => {
        return /^[0-9]{6}$/.test(codigo.value.trim());
    });

    async function alConfirmar() {
        const ok = await confirmarEntrega(route.params.solicitudId, codigo.value);
        if (ok) {
            codigo.value = '';
            await cargarChat(route.params.solicitudId, sesion.value.user.id);
        }
    }

    async function alCancelar() {
        const ok = await cancelarSolicitud(route.params.solicitudId);
        if (ok) {
            confirmarCancelacion.value = false;
            await cargarChat(route.params.solicitudId, sesion.value.user.id);
        }
    }

    return {
        codigo,
        codigoValido,
        confirmarCancelacion,
        alConfirmar,
        alCancelar,
    };
}

function useReporteMensaje() {
    const toast = useToast();
    const { reportando, errorReporte, reportados, reportar } = useReportes();
    // Se conserva al cerrar para que la cita no desaparezca durante la animación del modal.
    const mensajeAReportar = ref(null);
    const motivoReporte = ref('');
    const modalReporteAbierto = ref(false);

    function abrirReporte(mensaje) {
        mensajeAReportar.value = mensaje;
        motivoReporte.value = '';
        errorReporte.value = '';
        modalReporteAbierto.value = true;
    }

    async function alReportar() {
        const ok = await reportar(mensajeAReportar.value.id, motivoReporte.value);
        if (ok) {
            modalReporteAbierto.value = false;
            toast.success('Un administrador lo va a revisar.', { title: 'Recibimos tu reporte' });
        }
    }

    return {
        reportando,
        errorReporte,
        reportados,
        mensajeAReportar,
        motivoReporte,
        modalReporteAbierto,
        abrirReporte,
        alReportar,
    };
}

onMounted(() => {
    cargarChat(route.params.solicitudId, sesion.value.user.id);
    // Abrir el chat cuenta como haber visto sus avisos.
    marcarDeSolicitud(route.params.solicitudId);
});
</script>

<template>
    <main class="pagina">
        <RouterLink :to="{ name: 'perfil' }" class="chat-entrada boton-volver-circular" aria-label="Volver al perfil">
            <ChevronLeft :size="22" aria-hidden="true" />
        </RouterLink>

        <BaseAlert v-if="mensajeConfirmar !== ''" variant="success" :message="mensajeConfirmar" />
        <BaseAlert v-if="mensajeCancelar !== ''" variant="success" :message="mensajeCancelar" />
        <LoadingContext :loading="cargando" mensaje="Cargando la conversación...">
            <BaseAlert v-if="error !== ''" variant="error" :message="error" />

            <template v-else-if="solicitud !== null">
                <header class="chat-entrada flex flex-col gap-1">
                    <BaseH1 class="text-balance">{{ tituloChat }}</BaseH1>
                    <p v-if="nombreOtro !== ''" class="text-muted">Con {{ nombreOtro }}</p>
                </header>

                <BaseAlert
                    v-if="cuentaSuspendida"
                    variant="warning"
                    :message="avisoSuspension"
                />
                <BaseAlert
                    v-else-if="solicitud.estado === 'pendiente_receta'"
                    variant="info"
                    message="Un administrador está revisando la solicitud. El chat se habilita cuando la apruebe."
                />
                <BaseAlert
                    v-else-if="!puedeEscribir"
                    variant="info"
                    message="Esta solicitud ya no admite mensajes nuevos. Podés leer los anteriores."
                />

                <BaseAlert class="chat-entrada-2" variant="warning" title="Normas de convivencia">
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>Coordiná el encuentro en un lugar público.</li>
                        <li>No compartas por el chat tu DNI ni la dirección de tu casa.</li>
                        <li>Al recibir el medicamento, revisá el envase y la fecha de vencimiento.</li>
                        <li>Tratá con respeto a la otra persona.</li>
                    </ul>
                </BaseAlert>

                <BaseCard variant="surface" padding="md" bordered class="rounded-lg shadow-sm">
                    <template #header>
                        <h2 class="text-balance text-primary">Proponer encuentro</h2>
                    </template>
                    <form id="form-encuentro" class="flex flex-col gap-3" @submit.prevent="alProponer">
                        <BaseAlert v-if="errorEncuentro !== ''" variant="error" :message="errorEncuentro" />
                        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <BaseDatePicker
                                id="encuentro-dia"
                                v-model="dia"
                                label="Día"
                                :min="fechaMinima()"
                                :disabled="!puedeEscribir || enviando"
                            />
                            <BaseInput
                                id="encuentro-hora"
                                v-model="hora"
                                label="Hora"
                                type="time"
                                :disabled="!puedeEscribir || enviando"
                            />
                        </div>
                        <BaseInput
                            id="encuentro-lugar"
                            v-model="lugar"
                            label="Lugar"
                            type="text"
                            placeholder="Plaza, farmacia, domicilio..."
                            :disabled="!puedeEscribir || enviando"
                        />
                    </form>
                </BaseCard>

                <section class="chat-entrada-3 overflow-hidden rounded-lg border border-line bg-surface" aria-labelledby="chat-titulo-mensajes">
                    <h2 id="chat-titulo-mensajes" class="sr-only">Mensajes</h2>
                    <div
                        ref="hilo"
                        class="flex min-h-64 max-h-[min(24rem,50dvh)] flex-col gap-3 overflow-y-auto p-3 md:max-h-[32rem] md:min-h-80"
                    >
                        <p v-if="mensajes.length === 0" class="text-pretty text-sm text-muted">
                            Todavía no hay mensajes.
                        </p>
                        <TransitionGroup v-else name="chat-mensaje" tag="ol" class="flex flex-col gap-3">
                            <li
                                v-for="mensaje in mensajes"
                                :key="mensaje.id"
                                class="flex max-w-[85%] flex-col gap-1 rounded-lg px-3 py-2"
                                :class="esPropio(mensaje) ? 'self-end bg-primary-soft' : 'self-start border border-line bg-surface'"
                            >
                                <p class="text-pretty text-sm text-foreground">{{ mensaje.mensaje }}</p>
                                <p v-if="esPropio(mensaje)" class="text-sm text-muted">{{ formatearFecha(mensaje.created_at) }}</p>
                                <div v-else class="-my-2 -mr-2 flex items-center justify-between gap-2">
                                    <p class="text-sm text-muted">{{ formatearFecha(mensaje.created_at) }}</p>
                                    <button
                                        type="button"
                                        class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md bg-transparent text-muted transition duration-150 ease-out hover:bg-danger/10 hover:text-danger focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                                        :aria-label="reportados.has(mensaje.id) ? 'Mensaje reportado' : 'Reportar mensaje'"
                                        :title="reportados.has(mensaje.id) ? 'Ya reportaste este mensaje' : 'Reportar mensaje'"
                                        :disabled="reportados.has(mensaje.id)"
                                        @click="abrirReporte(mensaje)"
                                    >
                                        <TriangleAlert class="size-4" aria-hidden="true" />
                                    </button>
                                </div>
                            </li>
                        </TransitionGroup>
                    </div>
                    <form class="flex flex-col gap-3 border-t border-line p-3" @submit.prevent="alEnviar">
                        <BaseAlert v-if="errorEnvio !== ''" variant="error" :message="errorEnvio" />
                        <div class="flex items-end gap-2">
                        <BaseInput
                            id="chat-mensaje"
                            v-model="texto"
                            class="min-w-0 flex-1"
                            label="Mensaje"
                            type="text"
                            placeholder="Escribí un mensaje"
                            :disabled="!puedeEscribir || enviando"
                        />
                            <button
                                type="submit"
                                class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md bg-transparent text-primary transition duration-150 ease-out hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                                aria-label="Enviar mensaje"
                                :aria-busy="enviando ? true : undefined"
                                :disabled="!puedeEscribir || enviando || texto.trim() === ''"
                            >
                                <LoaderCircle v-if="enviando" class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                <Send v-else class="size-5" aria-hidden="true" />
                            </button>
                        </div>
                    </form>
                </section>

                <div v-if="puedeEscribir" class="flex flex-col gap-3">
                    <BaseButton
                        type="submit"
                        form="form-encuentro"
                        variant="primary"
                        size="lg"
                        class="w-full"
                        :disabled="enviando"
                    >
                        Proponer encuentro
                    </BaseButton>
                    <BaseButton type="button" variant="danger" size="lg" class="w-full" @click="confirmarCancelacion = true">
                        Cancelar solicitud
                    </BaseButton>
                </div>

                <BaseCard v-if="puedeEscribir && esDonante" variant="surface" padding="md" bordered class="rounded-lg shadow-sm">
                    <form class="flex flex-col gap-3" @submit.prevent="alConfirmar">
                        <p class="text-pretty text-foreground">
                            Cuando se encuentren, pedile el código de 6 dígitos al receptor y cargalo acá.
                        </p>
                        <BaseAlert v-if="errorConfirmar !== ''" variant="error" :message="errorConfirmar" />
                        <BaseInput
                            id="codigo-retiro"
                            v-model="codigo"
                            label="Código de retiro"
                            type="text"
                            placeholder="123456"
                            inputmode="numeric"
                            maxlength="6"
                            autocomplete="one-time-code"
                            :disabled="confirmando"
                        />
                        <BaseButton
                            type="submit"
                            variant="primary"
                            size="lg"
                            class="w-full"
                            :loading="confirmando"
                            :disabled="!codigoValido"
                        >
                            Confirmar entrega
                        </BaseButton>
                    </form>
                </BaseCard>

                <BaseModal
                    v-model:open="confirmarCancelacion"
                    variant="danger"
                    size="sm"
                    title="Cancelar solicitud"
                    description="El medicamento vuelve a estar disponible para otra persona."
                    :locked="cancelando"
                    :close-on-backdrop="!cancelando"
                    :close-on-esc="!cancelando"
                >
                    <BaseAlert v-if="errorCancelar !== ''" variant="error" :message="errorCancelar" />
                    <template #footer>
                        <BaseButton variant="outline" :disabled="cancelando" @click="confirmarCancelacion = false">
                            No, volver
                        </BaseButton>
                        <BaseButton variant="danger" :loading="cancelando" @click="alCancelar">
                            Sí, cancelar
                        </BaseButton>
                    </template>
                </BaseModal>

                <BaseModal
                    v-model:open="modalReporteAbierto"
                    variant="danger"
                    size="sm"
                    title="Reportar mensaje"
                    description="Contanos qué pasó. Un administrador revisa el reporte y, si corresponde, suspende la cuenta."
                    :locked="reportando"
                    :close-on-backdrop="!reportando"
                    :close-on-esc="!reportando"
                >
                    <form id="form-reporte" class="flex flex-col gap-3" @submit.prevent="alReportar">
                        <blockquote
                            v-if="mensajeAReportar !== null"
                            class="text-pretty wrap-break-word rounded-md border-l-4 border-line bg-background px-3 py-2 text-sm text-foreground"
                        >
                            {{ mensajeAReportar.mensaje }}
                        </blockquote>
                        <BaseTextarea
                            id="motivo-reporte"
                            v-model="motivoReporte"
                            label="Motivo del reporte"
                            placeholder="Por ejemplo: insultos, pedidos de dinero, datos personales..."
                            :rows="3"
                            :maxlength="LARGO_MAXIMO_MOTIVO_REPORTE"
                            show-counter
                            required
                            :disabled="reportando"
                        />
                        <BaseAlert v-if="errorReporte !== ''" variant="error" :message="errorReporte" />
                    </form>
                    <template #footer>
                        <BaseButton variant="outline" :disabled="reportando" @click="modalReporteAbierto = false">
                            Cancelar
                        </BaseButton>
                        <BaseButton
                            type="submit"
                            form="form-reporte"
                            variant="danger"
                            :loading="reportando"
                            :disabled="motivoReporte.trim() === ''"
                        >
                            Enviar reporte
                        </BaseButton>
                    </template>
                </BaseModal>
            </template>
        </LoadingContext>
    </main>
</template>

<style scoped>
.chat-entrada {
    animation: chat-entrar 420ms ease-out both;
}

.chat-entrada-2 {
    animation: chat-entrar 420ms ease-out both;
    animation-delay: 70ms;
}

.chat-entrada-3 {
    animation: chat-entrar 420ms ease-out both;
    animation-delay: 140ms;
}

@keyframes chat-entrar {
    from {
        opacity: 0;
        transform: translateY(0.5rem);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.chat-mensaje-enter-active,
.chat-mensaje-leave-active {
    transition: opacity 180ms ease-out;
}

.chat-mensaje-move {
    transition: transform 180ms ease-out;
}

.chat-mensaje-enter-from,
.chat-mensaje-leave-to {
    opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
    .chat-entrada,
    .chat-entrada-2,
    .chat-entrada-3 {
        animation: none;
    }

    .chat-mensaje-enter-active,
    .chat-mensaje-leave-active,
    .chat-mensaje-move {
        transition: none;
    }
}
</style>
