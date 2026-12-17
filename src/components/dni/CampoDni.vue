<script setup>
import { nextTick } from 'vue';
import BaseInput from '../ui/BaseInput.vue';
import { MENSAJE_DNI_INVALIDO } from '../../services/verificacionDni.js';

const props = defineProps({
    id: {
        type: String,
        required: true,
    },
    modelValue: {
        type: String,
        default: '',
    },
    label: {
        type: String,
        default: 'DNI',
    },
    disabled: {
        type: Boolean,
        default: false,
    },
    required: {
        type: Boolean,
        default: false,
    },
});

const emit = defineEmits(['update:modelValue']);

// Deja solo dígitos (hasta 8) y corrige el input si el navegador ya mostró otros caracteres.
function actualizar(valor) {
    const limpio = String(valor).replace(/\D/g, '').slice(0, 8);
    emit('update:modelValue', limpio);
    nextTick(() => {
        const input = document.getElementById(props.id);
        if (input !== null && input.value !== limpio) {
            input.value = limpio;
        }
    });
}

// Se captura antes que el `invalid` de BaseInput para que muestre este mensaje en vez del genérico.
function mensajeNativo(evento) {
    const campo = evento.target;
    if (campo.validity.patternMismatch) {
        campo.setCustomValidity(MENSAJE_DNI_INVALIDO);
    }
}
</script>

<template>
    <div class="flex w-full flex-col" @invalid.capture="mensajeNativo">
        <BaseInput
            :id="id"
            :model-value="modelValue"
            :label="label"
            type="text"
            placeholder="12345678"
            inputmode="numeric"
            autocomplete="off"
            maxlength="8"
            pattern="[0-9]{7,8}"
            :disabled="disabled"
            :required="required"
            @update:model-value="actualizar"
        />
    </div>
</template>
