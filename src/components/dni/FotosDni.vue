<script setup>
import { computed } from 'vue';
import { X } from '@lucide/vue';
import BaseFileDrop from '../ui/BaseFileDrop.vue';

const props = defineProps({
    prefijoId: {
        type: String,
        required: true,
    },
    frente: {
        type: Object,
        default: null,
    },
    dorso: {
        type: Object,
        default: null,
    },
    disabled: {
        type: Boolean,
        default: false,
    },
});

const emit = defineEmits(['elegir-frente', 'elegir-dorso', 'quitar-frente', 'quitar-dorso']);

const lados = computed(() => {
    return [
        {
            id: `${props.prefijoId}-frente`,
            etiqueta: 'Frente del DNI',
            archivo: props.frente,
            elegir: (archivos) => emit('elegir-frente', archivos),
            quitar: () => emit('quitar-frente'),
        },
        {
            id: `${props.prefijoId}-dorso`,
            etiqueta: 'Dorso del DNI',
            archivo: props.dorso,
            elegir: (archivos) => emit('elegir-dorso', archivos),
            quitar: () => emit('quitar-dorso'),
        },
    ];
});
</script>

<template>
    <div class="flex flex-col gap-4">
        <div v-for="lado in lados" :key="lado.id" class="flex flex-col gap-3">
            <BaseFileDrop
                :id="lado.id"
                :label="lado.etiqueta"
                hint="JPG, PNG o WEBP, hasta 5 MB."
                :multiple="false"
                :disabled="disabled"
                @select="lado.elegir"
            />
            <div
                v-if="lado.archivo !== null"
                class="flex items-center gap-3 rounded-md border border-line bg-surface p-3"
            >
                <p class="min-w-0 flex-1 truncate font-sans text-sm text-foreground">
                    {{ lado.archivo.name }}
                </p>
                <button
                    type="button"
                    class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted transition duration-150 ease-out hover:bg-muted/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                    :aria-label="`Quitar ${lado.etiqueta.toLowerCase()}`"
                    :disabled="disabled"
                    @click="lado.quitar"
                >
                    <X class="size-5" aria-hidden="true" />
                </button>
            </div>
        </div>
    </div>
</template>
