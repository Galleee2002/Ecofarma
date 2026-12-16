<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import useAuth from '../composables/useAuth.js';
import BaseH1 from '../components/ui/BaseH1.vue';
import FormasEcofarma from '../components/marca/FormasEcofarma.vue';

const route = useRoute();
const router = useRouter();
const { cargando, error, iniciarSesion, mostrarAviso } = useAuth();
const { email, password, ingresar } = useLoginForm(route, router, iniciarSesion, mostrarAviso);

function useLoginForm(route, router, iniciarSesion, mostrarAviso) {
    const email = ref('');
    const password = ref('');

    async function ingresar() {
        const ingreso = await iniciarSesion(email.value, password.value);
        if (!ingreso) {
            return;
        }

        mostrarAviso('Iniciaste sesión correctamente.', 'exito');

        const destino = route.query.redirect;
        if (typeof destino === 'string' && destino.startsWith('/')) {
            router.push(destino);
        } else {
            router.push({ name: 'catalogo' });
        }
    }

    return {
        email,
        password,
        ingresar,
    };
}
</script>

<template>
    <main class="relative flex min-h-[calc(100dvh-5rem)] items-center justify-center overflow-hidden bg-surface px-4 py-6 sm:py-10">
        <div class="pointer-events-none fixed inset-0 bg-surface" aria-hidden="true"></div>
        <FormasEcofarma />
        <div class="relative z-10 flex w-full max-w-md flex-col gap-4">
            <RouterLink :to="{ name: 'catalogo' }" class="boton-volver-circular" aria-label="Volver al catálogo">
                <ChevronLeft :size="22" aria-hidden="true" />
            </RouterLink>
            <BaseCard variant="surface" padding="lg" class="w-full rounded-md shadow-md">
                <div class="flex flex-col gap-4">
                    <BaseH1>Iniciá sesión</BaseH1>
                    <p class="text-muted">Accedé a tu cuenta para donar o solicitar medicamentos.</p>

                    <form class="flex flex-col gap-4" @submit.prevent="ingresar">
                        <BaseInput
                            id="login-email"
                            v-model="email"
                            label="Correo electrónico"
                            type="email"
                            placeholder="tuemail@gmail.com"
                            autocomplete="email"
                            required
                        />
                        <BaseInput
                            id="login-password"
                            v-model="password"
                            label="Contraseña"
                            type="password"
                            placeholder="Tu contraseña"
                            autocomplete="current-password"
                            required
                        />
                        <RouterLink :to="{ name: 'olvide-contrasena' }" class="self-end text-primary">
                            ¿Olvidaste tu contraseña?
                        </RouterLink>
                        <BaseAlert v-if="error !== ''" variant="error" :message="error" />
                        <BaseButton type="submit" variant="primary" class="w-full" :loading="cargando">
                            {{ cargando ? 'Ingresando...' : 'Iniciar sesión' }}
                        </BaseButton>
                    </form>

                    <p class="text-muted">
                        ¿Primera vez en ecofarma?
                        <RouterLink :to="{ name: 'registro' }" class="text-primary">Creá tu cuenta</RouterLink>
                    </p>
                </div>
            </BaseCard>
        </div>
    </main>
</template>
