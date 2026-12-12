<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import useAuth from '../composables/useAuth.js';

const route = useRoute();
const router = useRouter();
const { sesion, cargando, error, cambiarContrasena, mostrarAviso } = useAuth();
const { enlaceInvalido } = useEnlaceRecuperacion(route, router, sesion);
const { password, confirmacion, guardar } = useNuevaContrasenaForm(router, cambiarContrasena, mostrarAviso);

// El guard ya esperó la sesión inicial: si el enlace era válido, supabase-js ya creó la sesión.
// Si venció o ya se usó, el hash trae `error=...` o directamente no hay sesión.
function useEnlaceRecuperacion(route, router, sesion) {
    const hashRecibido = route.hash;
    const enlaceInvalido = ref(hashRecibido.includes('error=') || sesion.value === null);

    // El hash puede traer tokens: se saca de la barra de direcciones.
    if (hashRecibido !== '') {
        router.replace({ name: 'restablecer-contrasena' });
    }

    return {
        enlaceInvalido,
    };
}

function useNuevaContrasenaForm(router, cambiarContrasena, mostrarAviso) {
    const password = ref('');
    const confirmacion = ref('');

    async function guardar() {
        const cambio = await cambiarContrasena(password.value, confirmacion.value);
        if (!cambio) {
            return;
        }

        mostrarAviso('Cambiaste tu contraseña.', 'exito');
        router.push({ name: 'catalogo' });
    }

    return {
        password,
        confirmacion,
        guardar,
    };
}
</script>

<template>
    <main class="fondo-trama-login flex min-h-[calc(100dvh-5rem)] items-center justify-center px-4 py-6 sm:py-10">
        <div class="flex w-full max-w-md flex-col gap-4">
            <BaseCard variant="surface" padding="lg" class="w-full rounded-md shadow-md">
                <div class="flex flex-col gap-4">
                    <template v-if="enlaceInvalido">
                        <BaseH1>El enlace no es válido</BaseH1>
                        <BaseAlert
                            variant="warning"
                            message="El enlace venció o ya se usó. Pedí uno nuevo para cambiar tu contraseña."
                        />
                        <RouterLink :to="{ name: 'olvide-contrasena' }" class="text-primary">
                            Pedir un enlace nuevo
                        </RouterLink>
                    </template>

                    <template v-else>
                        <BaseH1>Elegí tu nueva contraseña</BaseH1>
                        <p class="text-muted">Usá al menos 6 caracteres.</p>

                        <form class="flex flex-col gap-4" @submit.prevent="guardar">
                            <BaseInput
                                id="restablecer-password"
                                v-model="password"
                                label="Contraseña nueva"
                                type="password"
                                placeholder="Mínimo 6 caracteres"
                                autocomplete="new-password"
                                minlength="6"
                                required
                            />
                            <BaseInput
                                id="restablecer-confirmacion"
                                v-model="confirmacion"
                                label="Confirmar contraseña"
                                type="password"
                                placeholder="Repetí tu contraseña"
                                autocomplete="new-password"
                                required
                            />
                            <BaseAlert v-if="error !== ''" variant="error" :message="error" />
                            <BaseButton type="submit" variant="primary" class="w-full" :loading="cargando">
                                {{ cargando ? 'Guardando...' : 'Guardar contraseña' }}
                            </BaseButton>
                        </form>
                    </template>
                </div>
            </BaseCard>
        </div>
    </main>
</template>
