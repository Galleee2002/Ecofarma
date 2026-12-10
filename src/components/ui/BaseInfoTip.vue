<script>
// Solo un ayuda abierta a la vez en toda la app: abrir una cierra la anterior.
let cerrarAyudaActiva = null;
</script>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { Info } from '@lucide/vue';

const props = defineProps({
    texto: {
        type: String,
        required: true,
    },
    etiqueta: {
        type: String,
        default: 'Más información',
    },
});

const raiz = ref(null);
const abierto = ref(false);
// true cuando se abrió con click/toque: en ese caso no se cierra al sacar el puntero
const fijado = ref(false);
const idPanel = useId();

const ariaExpanded = computed(() => {
    return abierto.value ? 'true' : 'false';
});

function cerrar() {
    abierto.value = false;
    fijado.value = false;
    if (cerrarAyudaActiva === cerrar) {
        cerrarAyudaActiva = null;
    }
}

function mostrar() {
    if (cerrarAyudaActiva !== null && cerrarAyudaActiva !== cerrar) {
        cerrarAyudaActiva();
    }
    cerrarAyudaActiva = cerrar;
    abierto.value = true;
}

// El hover solo aplica a mouse. En táctil el navegador emite pointerenter antes del
// click: abrir por hover ahí haría que el click siguiente lo cerrara (parpadeo).
function alEntrarPuntero(evento) {
    if (evento.pointerType !== 'mouse') {
        return;
    }
    mostrar();
}

function alSalirPuntero(evento) {
    if (evento.pointerType !== 'mouse' || fijado.value) {
        return;
    }
    cerrar();
}

function alternar() {
    if (abierto.value && fijado.value) {
        cerrar();
        return;
    }
    // Con mouse, un click sobre una ayuda abierta por hover la deja fijada.
    mostrar();
    fijado.value = true;
}

function alTecla(evento) {
    if (evento.key === 'Escape') {
        cerrar();
    }
}

function alPresionarDocumento(evento) {
    if (!abierto.value || raiz.value === null) {
        return;
    }
    if (!raiz.value.contains(evento.target)) {
        cerrar();
    }
}

// Al desplazarse, el panel queda flotando lejos de su ícono: se cierra.
function alDesplazar() {
    if (abierto.value) {
        cerrar();
    }
}

onMounted(() => {
    document.addEventListener('pointerdown', alPresionarDocumento);
    window.addEventListener('scroll', alDesplazar, { passive: true, capture: true });
    window.addEventListener('resize', alDesplazar);
});

onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', alPresionarDocumento);
    window.removeEventListener('scroll', alDesplazar, { capture: true });
    window.removeEventListener('resize', alDesplazar);
    if (cerrarAyudaActiva === cerrar) {
        cerrarAyudaActiva = null;
    }
});
</script>

<template>
    <div
        ref="raiz"
        class="relative shrink-0"
        @pointerenter="alEntrarPuntero"
        @pointerleave="alSalirPuntero"
    >
        <button
            type="button"
            class="inline-flex size-11 cursor-pointer touch-manipulation items-center justify-center rounded-md text-icon transition duration-150 ease-out hover:bg-muted/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none"
            :aria-label="etiqueta"
            :aria-expanded="ariaExpanded"
            :aria-controls="idPanel"
            @click.stop="alternar"
            @keydown="alTecla"
        >
            <Info class="size-5" aria-hidden="true" />
        </button>
        <div class="absolute bottom-full right-0 z-30 mb-1">
            <Transition name="info-tip">
                <div
                    v-show="abierto"
                    :id="idPanel"
                    class="w-56 max-w-[calc(100vw-2rem)] cursor-pointer rounded-md border border-line bg-surface p-3 font-sans text-sm text-foreground shadow-md sm:w-64"
                    @click="cerrar"
                >
                    {{ texto }}
                </div>
            </Transition>
        </div>
    </div>
</template>

<style scoped>
.info-tip-enter-active,
.info-tip-leave-active {
    transition:
        opacity 150ms ease-out,
        translate 150ms ease-out;
}

.info-tip-enter-from,
.info-tip-leave-to {
    opacity: 0;
    translate: 0 0.25rem;
}

.info-tip-enter-to,
.info-tip-leave-from {
    opacity: 1;
    translate: 0 0;
}

@media (prefers-reduced-motion: reduce) {
    .info-tip-enter-active,
    .info-tip-leave-active {
        transition: none;
    }

    .info-tip-enter-from,
    .info-tip-leave-to,
    .info-tip-enter-to,
    .info-tip-leave-from {
        translate: 0 0;
    }
}
</style>
