<script setup>
import { ref } from 'vue';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import useAuth from '../composables/useAuth.js';

const { cargando, error, solicitarRecuperacion } = useAuth();
const { email, enviado, enviar } = useRecuperacionForm(solicitarRecuperacion);

function useRecuperacionForm(solicitarRecuperacion) {
    const email = ref('');
    const enviado = ref(false);

    async function enviar() {
        enviado.value = await solicitarRecuperacion(email.value);
    }

    return {
        email,
        enviado,
        enviar,
    };
}
</script>

<template>
    <main class="fondo-trama-login flex min-h-[calc(100dvh-5rem)] items-center justify-center px-4 py-6 sm:py-10">
        <div class="flex w-full max-w-md flex-col gap-4">
            <RouterLink :to="{ name: 'login' }" class="boton-volver-circular" aria-label="Volver al inicio de sesión">
                <ChevronLeft :size="22" aria-hidden="true" />
            </RouterLink>
            <BaseCard variant="surface" padding="lg" class="w-full rounded-md shadow-md">
                <div class="flex flex-col gap-4">
                    <BaseH1>Recuperá tu contraseña</BaseH1>

                    <template v-if="enviado">
                        <BaseAlert
                            variant="success"
                            message="Si hay una cuenta con ese email, te enviamos un enlace para crear una contraseña nueva. Revisá también la carpeta de spam."
                        />
                        <RouterLink :to="{ name: 'login' }" class="text-primary">Volver a iniciar sesión</RouterLink>
                    </template>

                    <template v-else>
                        <p class="text-muted">
                            Ingresá el email de tu cuenta y te mandamos un enlace para elegir una contraseña nueva.
                        </p>

                        <form class="flex flex-col gap-4" @submit.prevent="enviar">
                            <BaseInput
                                id="recuperar-email"
                                v-model="email"
                                label="Correo electrónico"
                                type="email"
                                placeholder="tuemail@gmail.com"
                                autocomplete="email"
                                required
                            />
                            <BaseAlert v-if="error !== ''" variant="error" :message="error" />
                            <BaseButton type="submit" variant="primary" class="w-full" :loading="cargando">
                                {{ cargando ? 'Enviando...' : 'Enviar enlace' }}
                            </BaseButton>
                        </form>
                    </template>
                </div>
            </BaseCard>
        </div>
    </main>
</template>
