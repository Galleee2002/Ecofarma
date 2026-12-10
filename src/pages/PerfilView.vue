<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronRight, CircleUserRound, HandHeart, Heart, LogOut, Shield } from '@lucide/vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import ModalExito from '../components/ui/ModalExito.vue';
import useAuth from '../composables/useAuth.js';

const { perfil } = useAuth();
const { modalAbierto, cerrandoSesion, abrirModal, confirmarCerrarSesion } = useCerrarSesion();

// El acceso al panel admin vive acá (antes estaba en el header de Inicio, donde ahora va la campanita).
const esAdmin = computed(() => perfil.value !== null && perfil.value.rol === 'admin');

const secciones = [
    { nombre: 'perfil-datos', etiqueta: 'Mis datos', icono: CircleUserRound },
    { nombre: 'perfil-donaciones', etiqueta: 'Mis donaciones', icono: Heart },
    { nombre: 'perfil-solicitudes', etiqueta: 'Mis solicitudes', icono: HandHeart },
];

function useCerrarSesion() {
    const { cerrarSesion, mostrarAviso } = useAuth();
    const router = useRouter();
    const modalAbierto = ref(false);
    const cerrandoSesion = ref(false);

    function abrirModal() {
        modalAbierto.value = true;
    }

    async function confirmarCerrarSesion() {
        if (cerrandoSesion.value) {
            return;
        }

        cerrandoSesion.value = true;
        const ok = await cerrarSesion();
        cerrandoSesion.value = false;

        if (!ok) {
            return;
        }

        modalAbierto.value = false;
        mostrarAviso('Cerraste sesión.', 'exito');
        router.push({ name: 'home' });
    }

    return { modalAbierto, cerrandoSesion, abrirModal, confirmarCerrarSesion };
}
</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="pagina-media">
            <header class="perfil-entrada flex flex-col gap-1">
                <BaseH1 class="text-balance">Mi perfil</BaseH1>
                <p class="text-pretty text-muted">Gestioná tus datos personales y actividad en la plataforma.</p>
            </header>

            <ul class="perfil-entrada perfil-entrada-2 flex flex-col overflow-hidden rounded-lg bg-surface py-2 shadow-md">
                <li v-for="seccion in secciones" :key="seccion.nombre">
                    <RouterLink :to="{ name: seccion.nombre }" class="fila-menu text-foreground">
                        <component :is="seccion.icono" :size="24" stroke-width="1.75" class="shrink-0" aria-hidden="true" />
                        <span class="min-w-0 flex-1">{{ seccion.etiqueta }}</span>
                        <ChevronRight :size="20" class="shrink-0 text-muted" aria-hidden="true" />
                    </RouterLink>
                </li>
                <li v-if="esAdmin">
                    <RouterLink :to="{ name: 'admin-donaciones' }" class="fila-menu text-foreground">
                        <Shield :size="24" stroke-width="1.75" class="shrink-0" aria-hidden="true" />
                        <span class="min-w-0 flex-1">Panel de administración</span>
                        <ChevronRight :size="20" class="shrink-0 text-muted" aria-hidden="true" />
                    </RouterLink>
                </li>
                <li>
                    <button type="button" class="fila-menu cursor-pointer text-danger" @click="abrirModal">
                        <LogOut :size="24" stroke-width="1.75" class="shrink-0" aria-hidden="true" />
                        <span class="min-w-0 flex-1">Cerrar sesión</span>
                    </button>
                </li>
            </ul>
        </div>

        <ModalExito
            v-model:open="modalAbierto"
            titulo="¿Desea cerrar sesión?"
            :mostrar-icono="false"
        >
            <template #acciones="{ cerrar }">
                <div class="mt-2 flex w-full flex-col gap-3">
                    <BaseButton
                        variant="danger"
                        size="lg"
                        class="w-full"
                        :loading="cerrandoSesion"
                        @click="confirmarCerrarSesion"
                    >
                        Cerrar sesión
                    </BaseButton>
                    <BaseButton
                        variant="outline"
                        size="lg"
                        class="w-full bg-surface"
                        data-modal-exito-volver
                        :disabled="cerrandoSesion"
                        @click="cerrar"
                    >
                        Volver
                    </BaseButton>
                </div>
            </template>
        </ModalExito>
    </main>
</template>
