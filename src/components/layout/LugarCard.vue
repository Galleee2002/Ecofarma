<script setup>
import { ref } from 'vue';

defineProps({
    lugar: {
        type: Object,
        required: true,
    },
});

const imagenRota = ref(false);
</script>

<template>
    <div class="flex h-full min-w-0 flex-col gap-3 rounded-3xl bg-surface p-3 shadow-sm sm:p-4">
        <div class="aspect-[3/2] w-full overflow-hidden rounded-3xl bg-primary-soft">
            <img
                v-if="!imagenRota"
                :src="lugar.imagen"
                :alt="`Fachada de ${lugar.nombre}`"
                class="block size-full scale-[1.02] object-cover"
                @error="imagenRota = true"
            />
        </div>
        <div class="flex min-w-0 flex-col gap-1">
            <h3 class="break-words text-balance text-foreground">{{ lugar.nombre }}</h3>
            <p class="break-words text-sm text-muted">{{ lugar.direccion }}</p>
        </div>
        <slot />
    </div>
</template>
