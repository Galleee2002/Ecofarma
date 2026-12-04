<script setup>
import BaseButton from './BaseButton.vue';

defineProps({
    pagina: {
        type: Number,
        required: true,
    },
    total: {
        type: Number,
        required: true,
    },
    porPagina: {
        type: Number,
        required: true,
    },
});

const emit = defineEmits(['update:pagina']);
</script>

<template>
    <div v-if="total > porPagina" class="flex flex-wrap items-center justify-center gap-3">
        <BaseButton variant="outline" :disabled="pagina === 1" @click="emit('update:pagina', pagina - 1)">
            Anterior
        </BaseButton>
        <span class="font-sans text-sm text-muted tabular-nums">Página {{ pagina }}</span>
        <BaseButton
            variant="outline"
            :disabled="pagina * porPagina >= total"
            @click="emit('update:pagina', pagina + 1)"
        >
            Siguiente
        </BaseButton>
    </div>
</template>
