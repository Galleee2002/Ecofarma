<script setup>
import { useId } from 'vue';
import { MONTOS_SUGERIDOS, OPCION_OTRO_MONTO } from '../../constants/aportes.js';
import { formatearPesos } from '../../lib/dinero.js';

defineProps({
    modelValue: {
        type: [Number, String],
        required: true,
    },
});

const emit = defineEmits(['update:modelValue']);

const nombre = useId();
</script>

<template>
    <fieldset class="m-0 min-w-0 border-0 p-0">
        <legend class="sr-only">Elegí cuánto querés aportar</legend>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label v-for="monto in MONTOS_SUGERIDOS" :key="monto" class="block">
                <input
                    type="radio"
                    :name="nombre"
                    :value="monto"
                    :checked="modelValue === monto"
                    class="peer sr-only"
                    @change="emit('update:modelValue', monto)"
                />
                <span class="opcion-monto">{{ formatearPesos(monto) }}</span>
            </label>
            <label class="block">
                <input
                    type="radio"
                    :name="nombre"
                    :value="OPCION_OTRO_MONTO"
                    :checked="modelValue === OPCION_OTRO_MONTO"
                    class="peer sr-only"
                    @change="emit('update:modelValue', OPCION_OTRO_MONTO)"
                />
                <span class="opcion-monto">Otro monto</span>
            </label>
        </div>
    </fieldset>
</template>
