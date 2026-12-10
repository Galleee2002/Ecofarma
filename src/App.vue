<script setup>
import { computed, provide, watch } from 'vue';
import useAuth from './composables/useAuth.js';
import useModalExito from './composables/useModalExito.js';
import useNotificaciones from './composables/useNotificaciones.js';
import AppNavbar from './components/layout/AppNavbar.vue';
import BaseFieldError from './components/ui/BaseFieldError.vue';
import ModalExito from './components/ui/ModalExito.vue';
import ToastViewport from './components/ui/ToastViewport.vue';
import { CLAVE_MODAL_EXITO } from './constants/symbols.js';

const { sesion, errorPerfil, error } = useAuth();
const { abierto: modalExitoAbierto, titulo: tituloExito, detalle: detalleExito, mostrar } = useModalExito();
const { iniciar: iniciarNotificaciones, detener: detenerNotificaciones } = useNotificaciones();

provide(CLAVE_MODAL_EXITO, { mostrar });

// App vive toda la sesión: escucha las notificaciones mientras haya un usuario logueado.
const usuarioId = computed(() => (sesion.value === null ? null : sesion.value.user.id));

watch(
    usuarioId,
    (id) => {
        if (id === null) {
            detenerNotificaciones();
            return;
        }
        iniciarNotificaciones(id);
    },
    { immediate: true },
);

const vistasConBorrador = ['RegistroView', 'DonarView', 'MedicamentoDetalleView'];
</script>

<template>
    <div class="pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        <BaseFieldError
            v-if="errorPerfil !== ''"
            class="mx-auto mt-4 max-w-5xl px-6"
            :message="errorPerfil"
        />
        <BaseFieldError
            v-if="error !== ''"
            class="mx-auto mt-4 max-w-5xl px-6"
            :message="error"
        />

        <RouterView v-slot="{ Component }">
            <KeepAlive :include="vistasConBorrador">
                <component :is="Component" />
            </KeepAlive>
        </RouterView>
        <ToastViewport />
        <AppNavbar />
    </div>
    <ModalExito
        v-model:open="modalExitoAbierto"
        :titulo="tituloExito"
        :detalle="detalleExito"
    />
</template>
