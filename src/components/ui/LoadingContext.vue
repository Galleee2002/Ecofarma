<script setup>
defineProps({
    loading: {
        type: Boolean,
        required: true,
    },
    mensaje: {
        type: String,
        required: true,
    },
});
</script>

<template>
    <p v-if="loading" class="text-muted">{{ mensaje }}</p>
    <slot v-else />
</template>
