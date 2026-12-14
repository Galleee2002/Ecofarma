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
    <main class="relative flex min-h-[calc(100dvh-5rem)] items-center justify-center overflow-hidden bg-background px-4 py-6 sm:py-10">
        <div class="pointer-events-none absolute inset-0" aria-hidden="true">
            <svg class="absolute -top-6 -right-8 h-44 w-64 sm:-top-4 sm:h-56 sm:w-80" viewBox="0 0 360 220" fill="none">
                <g transform="rotate(-18 250 20)">
                    <ellipse cx="250" cy="10" rx="170" ry="90" fill="#d4eee4" />
                </g>
                <g transform="rotate(22 310 80)">
                    <ellipse cx="320" cy="78" rx="150" ry="108" fill="var(--color-primary)" fill-opacity="0.58" />
                </g>
                <g transform="rotate(-6 280 40)">
                    <ellipse cx="290" cy="28" rx="120" ry="64" fill="#6aafa4" fill-opacity="0.5" />
                </g>
                <path
                    d="M40 78C130 28 230 12 370 52"
                    stroke="#2f9a88"
                    stroke-width="2.25"
                    stroke-opacity="0.7"
                    stroke-linecap="round"
                />
            </svg>
            <svg class="absolute -bottom-8 -left-10 h-40 w-72 sm:-bottom-4 sm:h-52 sm:w-96" viewBox="0 0 400 200" fill="none">
                <g transform="rotate(14 80 160)">
                    <ellipse cx="70" cy="168" rx="200" ry="96" fill="#d4eee4" />
                </g>
                <g transform="rotate(-16 30 175)">
                    <ellipse cx="24" cy="178" rx="130" ry="88" fill="var(--color-primary)" fill-opacity="0.55" />
                </g>
                <g transform="rotate(8 140 150)">
                    <ellipse cx="150" cy="150" rx="150" ry="58" fill="#6aafa4" fill-opacity="0.4" />
                </g>
                <path
                    d="M-8 118C70 158 170 172 300 128"
                    stroke="#2f9a88"
                    stroke-width="2.25"
                    stroke-opacity="0.7"
                    stroke-linecap="round"
                />
            </svg>
        </div>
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
