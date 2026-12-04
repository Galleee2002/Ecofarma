<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { BookOpen, ChevronLeft, ChevronRight, Package, PanelLeftOpen, Users, X } from '@lucide/vue';

const route = useRoute();

const secciones = [
    { nombre: 'admin-donaciones', etiqueta: 'Donaciones', icono: Package },
    { nombre: 'admin-vademecum', etiqueta: 'Vademécum', icono: BookOpen },
    { nombre: 'admin-usuarios', etiqueta: 'Usuarios', icono: Users },
];

const { colapsado, esEscritorio, panelAbierto, alternarSidebar, cerrarPanel } = useMenuAdmin();

const iconoBoton = computed(() => {
    if (esEscritorio.value) {
        return colapsado.value ? ChevronRight : ChevronLeft;
    }
    return colapsado.value ? PanelLeftOpen : X;
});

watch(() => route.name, cerrarPanel);

function esActiva(nombre) {
    return route.meta.seccion === nombre;
}

// En escritorio el menú es una columna que se contrae; en mobile, expandido, es un panel superpuesto.
function useMenuAdmin() {
    const consultaEscritorio = window.matchMedia('(min-width: 768px)');
    const esEscritorio = ref(consultaEscritorio.matches);
    const colapsado = ref(!consultaEscritorio.matches);
    const panelAbierto = computed(() => !esEscritorio.value && !colapsado.value);
    let overflowAnterior = '';

    function alCambiarViewport(evento) {
        esEscritorio.value = evento.matches;
        if (!evento.matches) {
            colapsado.value = true;
        }
    }

    function alternarSidebar() {
        colapsado.value = !colapsado.value;
    }

    function cerrarPanel() {
        if (!panelAbierto.value) {
            return;
        }
        colapsado.value = true;
    }

    function restaurarScroll() {
        document.body.style.overflow = overflowAnterior;
    }

    watch(panelAbierto, (abierto) => {
        if (!abierto) {
            restaurarScroll();
            return;
        }
        overflowAnterior = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
    });

    consultaEscritorio.addEventListener('change', alCambiarViewport);

    onUnmounted(() => {
        consultaEscritorio.removeEventListener('change', alCambiarViewport);
        if (panelAbierto.value) {
            restaurarScroll();
        }
    });

    return { colapsado, esEscritorio, panelAbierto, alternarSidebar, cerrarPanel };
}
</script>

<template>
    <div class="flex min-h-[calc(100dvh-5.5rem)]">
        <!-- Reserva el lugar de la columna en mobile, donde el menú es fijo. -->
        <div class="w-[4.25rem] shrink-0 md:hidden" aria-hidden="true"></div>
        <Transition name="admin-fondo">
            <div
                v-if="panelAbierto"
                class="fixed inset-0 z-50 bg-foreground/45 md:hidden"
                aria-hidden="true"
                @click="cerrarPanel"
            ></div>
        </Transition>
        <!-- En mobile el aside llega al borde inferior; colapsado queda bajo el nav (z-40) para no tapar el pill. -->
        <aside
            class="fixed top-0 bottom-0 left-0 flex flex-col gap-3 border-r border-line bg-surface px-2 py-4 transition-[width] duration-200 ease-out motion-reduce:transition-none max-md:overflow-y-auto md:sticky md:top-0 md:bottom-auto md:z-20 md:shrink-0 md:self-stretch md:bg-background"
            :class="[
                colapsado ? 'w-[4.25rem]' : 'w-64 md:w-56',
                panelAbierto ? 'z-50 shadow-lg' : 'z-30',
            ]"
            aria-label="Administración"
            @keydown.esc="cerrarPanel"
        >
            <div
                class="flex items-center md:contents"
                :class="panelAbierto ? 'justify-between gap-3 pl-3' : 'justify-center'"
            >
                <p v-if="panelAbierto" class="truncate font-heading text-lg font-bold text-primary">Administración</p>
                <button
                    type="button"
                    class="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-icon transition duration-150 ease-out hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset motion-reduce:transition-none md:absolute md:top-4 md:right-0 md:z-40 md:size-8 md:translate-x-1/2 md:rounded-full md:border md:border-line md:bg-surface md:shadow-sm md:focus-visible:ring-offset-2 md:focus-visible:ring-offset-background"
                    :aria-expanded="colapsado ? 'false' : 'true'"
                    aria-controls="admin-secciones"
                    :aria-label="colapsado ? 'Expandir menú de administración' : 'Contraer menú de administración'"
                    @click="alternarSidebar"
                >
                    <component :is="iconoBoton" :size="esEscritorio ? 16 : 20" aria-hidden="true" />
                </button>
            </div>
            <nav id="admin-secciones" class="flex flex-col gap-1 md:mt-10" aria-label="Secciones de administración">
                <RouterLink
                    v-for="seccion in secciones"
                    :key="seccion.nombre"
                    :to="{ name: seccion.nombre }"
                    class="flex items-center rounded-md transition duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset motion-reduce:transition-none"
                    :class="[
                        panelAbierto ? 'min-h-12' : 'min-h-11',
                        colapsado ? 'justify-center px-0' : 'justify-start gap-3 px-3',
                        esActiva(seccion.nombre) ? 'bg-primary-soft font-semibold text-primary' : 'text-foreground hover:bg-primary-soft/70',
                    ]"
                    :title="colapsado ? seccion.etiqueta : undefined"
                    :aria-current="esActiva(seccion.nombre) ? 'page' : undefined"
                    @click="cerrarPanel"
                >
                    <component :is="seccion.icono" class="shrink-0 text-icon" :size="20" aria-hidden="true" />
                    <span :class="colapsado ? 'sr-only' : 'truncate'">{{ seccion.etiqueta }}</span>
                </RouterLink>
            </nav>
        </aside>
        <div class="min-w-0 flex-1 px-4 py-6 sm:px-6" :inert="panelAbierto">
            <RouterView v-slot="{ Component }">
                <Transition name="admin-page" mode="out-in">
                    <component :is="Component" :key="route.name" />
                </Transition>
            </RouterView>
        </div>
    </div>
</template>

<style>
.admin-page-enter-active,
.admin-page-leave-active,
.admin-fondo-enter-active,
.admin-fondo-leave-active {
    transition: opacity 180ms ease-out;
}

.admin-page-enter-from,
.admin-page-leave-to,
.admin-fondo-enter-from,
.admin-fondo-leave-to {
    opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
    .admin-page-enter-active,
    .admin-page-leave-active,
    .admin-fondo-enter-active,
    .admin-fondo-leave-active {
        transition: none;
    }
}
</style>
