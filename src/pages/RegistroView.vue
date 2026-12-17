<script setup>
import { computed, nextTick, onActivated, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseCheckbox from '../components/ui/BaseCheckbox.vue';
import BaseCombobox from '../components/ui/BaseCombobox.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import CampoDni from '../components/dni/CampoDni.vue';
import FotosDni from '../components/dni/FotosDni.vue';
import useAuth from '../composables/useAuth.js';
import useFotosDni from '../composables/useFotosDni.js';
import useGeoref from '../composables/useGeoref.js';
import { enviarVerificacionDni, necesitaFotosDni, validarFotosDni } from '../services/verificacionDni.js';
import BaseH1 from '../components/ui/BaseH1.vue';

defineOptions({
    name: 'RegistroView',
});

const router = useRouter();
const { sesion, perfil, cargando, error, esperarPerfil, recargarPerfil, registrarse, mostrarAviso } = useAuth();
const {
    opcionesProvincia,
    opcionesLocalidad,
    cargandoProvincias,
    cargandoLocalidades,
    errorGeoref,
    cargarProvincias,
    cargarLocalidadesProvincia,
    localidadEsValida,
    provinciaEsValida,
} = useGeoref();

const { paso, direccionPaso, nombreTransicion, avanzar, retroceder, reiniciarPasos } = usePasosRegistro();
const { fotoFrente, fotoDorso, enviandoDni, elegirFrente, elegirDorso, quitarFrente, quitarDorso, reiniciarFotos } = useFotosDni();
const passwordConfirmacion = ref('');

const dniRechazado = computed(() => {
    return perfil.value !== null && perfil.value.dni_estado === 'rechazado';
});

const datos = ref({
    name: '',
    dni: '',
    telefono: '',
    provincia: '',
    direccion: '',
    localidad: '',
    email: '',
    password: '',
    aceptoDdjj: false,
});

const textoBoton = computed(() => {
    if (paso.value === 4) {
        if (enviandoDni.value) {
            return 'Enviando...';
        }
        return 'Enviar para verificación';
    }
    if (paso.value !== 3) {
        return 'Siguiente';
    }
    if (cargando.value) {
        return 'Creando cuenta...';
    }
    return 'Crear cuenta';
});

function sincronizarConfirmacion() {
    const input = document.getElementById('registro-password-confirmacion');
    if (input === null) {
        return;
    }
    if (passwordConfirmacion.value !== '' && passwordConfirmacion.value !== datos.value.password) {
        input.setCustomValidity('Las contraseñas no coinciden.');
        return;
    }
    input.setCustomValidity('');
}

watch(
    [passwordConfirmacion, () => {
        return datos.value.password;
    }],
    () => {
        sincronizarConfirmacion();
    },
);

onMounted(() => {
    cargarProvincias();
});

// Una cuenta sin fotos del DNI (o con el DNI rechazado) vuelve directo al último paso.
onActivated(async () => {
    await esperarPerfil();
    if (necesitaFotosDni(perfil.value)) {
        paso.value = 4;
    }
});

function alActualizarProvincia(valor) {
    const anterior = datos.value.provincia;
    datos.value.provincia = valor;
    if (valor !== anterior) {
        datos.value.localidad = '';
        cargarLocalidadesProvincia(valor);
    }
}

function alActualizarLocalidad(valor) {
    datos.value.localidad = valor;
}

async function validarDomicilio() {
    if (!provinciaEsValida(datos.value.provincia)) {
        error.value = 'Elegí una provincia de la lista.';
        return false;
    }
    if (datos.value.localidad.trim() === '') {
        error.value = 'Completá el barrio o localidad.';
        return false;
    }
    const localidadValida = await localidadEsValida(datos.value.provincia, datos.value.localidad);
    if (!localidadValida) {
        error.value = 'Elegí un barrio o localidad de la lista sugerida.';
        return false;
    }
    if (datos.value.direccion.trim() === '') {
        error.value = 'Completá la calle.';
        return false;
    }
    return true;
}

function continuar() {
    error.value = '';
    avanzar();
    if (paso.value === 3) {
        nextTick(sincronizarConfirmacion);
    }
}

function atras() {
    error.value = '';
    retroceder();
}

function reiniciarFormulario() {
    reiniciarPasos();
    passwordConfirmacion.value = '';
    reiniciarFotos();
    datos.value = {
        name: '',
        dni: '',
        telefono: '',
        provincia: '',
        direccion: '',
        localidad: '',
        email: '',
        password: '',
        aceptoDdjj: false,
    };
    error.value = '';
}

async function registrar() {
    const domicilioOk = await validarDomicilio();
    if (!domicilioOk) {
        return;
    }
    const registrado = await registrarse(datos.value);
    if (registrado) {
        avanzar();
    }
}

async function enviarDni() {
    const errorValidacion = validarFotosDni(fotoFrente.value, fotoDorso.value);
    if (errorValidacion !== '') {
        error.value = errorValidacion;
        return;
    }
    enviandoDni.value = true;
    await esperarPerfil();
    if (sesion.value === null) {
        enviandoDni.value = false;
        error.value = 'Tu sesión venció. Ingresá de nuevo para subir las fotos.';
        return;
    }
    const { ok, error: mensaje } = await enviarVerificacionDni(sesion.value.user.id, fotoFrente.value, fotoDorso.value);
    enviandoDni.value = false;
    if (!ok) {
        error.value = mensaje;
        return;
    }
    await recargarPerfil();
    reiniciarFormulario();
    mostrarAviso('Recibimos tu DNI. Un administrador lo va a verificar pronto.', 'exito');
    router.push({ name: 'catalogo' });
}

async function enviar() {
    error.value = '';
    if (paso.value === 2) {
        const domicilioOk = await validarDomicilio();
        if (!domicilioOk) {
            return;
        }
        continuar();
        return;
    }
    if (paso.value < 3) {
        continuar();
        return;
    }
    if (paso.value === 3) {
        await registrar();
        return;
    }
    await enviarDni();
}

function usePasosRegistro() {
    const paso = ref(1);
    const direccionPaso = ref('adelante');

    const nombreTransicion = computed(() => {
        if (direccionPaso.value === 'atras') {
            return 'paso-atras';
        }
        return 'paso-adelante';
    });

    function avanzar() {
        direccionPaso.value = 'adelante';
        paso.value += 1;
    }

    function retroceder() {
        if (paso.value > 1) {
            direccionPaso.value = 'atras';
            paso.value -= 1;
        }
    }

    function reiniciarPasos() {
        paso.value = 1;
        direccionPaso.value = 'adelante';
    }

    return { paso, direccionPaso, nombreTransicion, avanzar, retroceder, reiniciarPasos };
}
</script>

<template>
    <main class="fondo-trama flex min-h-[calc(100dvh-5rem)] items-start justify-center px-4 py-6 sm:items-center sm:py-10">
        <div class="flex w-full max-w-md flex-col gap-4">
            <RouterLink :to="{ name: 'catalogo' }" class="boton-volver-circular" aria-label="Volver al catálogo">
                <ChevronLeft :size="22" aria-hidden="true" />
            </RouterLink>
            <BaseCard variant="surface" padding="lg" class="w-full rounded-md shadow-md">
                <div class="flex flex-col gap-4">
                    <BaseH1>Crear cuenta</BaseH1>
                    <p class="text-muted">Completá tus datos para donar o solicitar medicamentos en ecofarma.</p>
                    <Transition name="paso-fade" mode="out-in">
                        <p :key="paso" class="text-sm text-muted">Paso {{ paso }} de 4</p>
                    </Transition>

                    <form class="flex flex-col gap-4" @submit.prevent="enviar">
                        <div class="-mx-2 -my-1 px-2 py-1">
                        <Transition :name="nombreTransicion" mode="out-in">
                            <div :key="paso" class="flex flex-col gap-4 overflow-visible">
                                <template v-if="paso === 1">
                                    <BaseInput
                                        id="registro-nombre"
                                        v-model="datos.name"
                                        label="Nombre y apellido"
                                        type="text"
                                        placeholder="Juan Pérez"
                                        autocomplete="name"
                                        required
                                    />
                                    <CampoDni id="registro-dni" v-model="datos.dni" required />
                                    <BaseInput
                                        id="registro-telefono"
                                        v-model="datos.telefono"
                                        label="Teléfono"
                                        type="tel"
                                        placeholder="11 1234-5678"
                                        autocomplete="tel"
                                        required
                                    />
                                </template>

                                <template v-else-if="paso === 2">
                                    <BaseSelect
                                        id="registro-provincia"
                                        :model-value="datos.provincia"
                                        label="Provincia"
                                        placeholder="Elegí una provincia"
                                        :options="opcionesProvincia"
                                        :disabled="cargandoProvincias"
                                        required
                                        @update:model-value="alActualizarProvincia"
                                    />
                                    <BaseCombobox
                                        id="registro-localidad"
                                        :model-value="datos.localidad"
                                        label="Barrio / Localidad"
                                        placeholder="Elegí o escribí para filtrar"
                                        :options="opcionesLocalidad"
                                        :disabled="datos.provincia === '' || cargandoLocalidades"
                                        :hint="cargandoLocalidades ? 'Cargando localidades...' : ''"
                                        required
                                        @update:model-value="alActualizarLocalidad"
                                    />
                                    <BaseInput
                                        id="registro-direccion"
                                        v-model="datos.direccion"
                                        label="Calle"
                                        type="text"
                                        placeholder="Av. Corrientes 1234"
                                        autocomplete="street-address"
                                        required
                                    />
                                    <BaseAlert
                                        v-if="errorGeoref !== ''"
                                        variant="error"
                                        :message="errorGeoref"
                                    />
                                </template>

                                <template v-else-if="paso === 3">
                                    <BaseInput
                                        id="registro-email"
                                        v-model="datos.email"
                                        label="Email"
                                        type="email"
                                        placeholder="tuemail@gmail.com"
                                        autocomplete="email"
                                        required
                                    />
                                    <BaseInput
                                        id="registro-password"
                                        v-model="datos.password"
                                        label="Contraseña"
                                        type="password"
                                        placeholder="Mínimo 6 caracteres"
                                        autocomplete="new-password"
                                        minlength="6"
                                        required
                                    />
                                    <BaseInput
                                        id="registro-password-confirmacion"
                                        v-model="passwordConfirmacion"
                                        label="Confirmar contraseña"
                                        type="password"
                                        placeholder="Repetí tu contraseña"
                                        autocomplete="new-password"
                                        required
                                    />
                                    <BaseCheckbox
                                        id="registro-ddjj"
                                        v-model="datos.aceptoDdjj"
                                        required
                                    >
                                        Acepto los
                                        <RouterLink
                                            :to="{ name: 'terminos' }"
                                            class="text-primary underline-offset-2 hover:underline"
                                            @click.stop
                                        >
                                            Términos y Condiciones
                                        </RouterLink>
                                        y la
                                        <RouterLink
                                            :to="{ name: 'declaracion-jurada' }"
                                            class="text-primary underline-offset-2 hover:underline"
                                            @click.stop
                                        >
                                            Declaración Jurada
                                        </RouterLink>
                                        de ecofarma.
                                    </BaseCheckbox>
                                </template>

                                <template v-else>
                                    <BaseAlert
                                        v-if="dniRechazado"
                                        variant="error"
                                        message="No pudimos verificar tu DNI con esas fotos. Subilas de nuevo."
                                    />
                                    <div class="flex flex-col gap-1">
                                        <h2 class="text-lg text-primary">Verificá tu identidad</h2>
                                        <p class="text-muted">
                                            Subí una foto del frente y otra del dorso de tu DNI. Un administrador va a
                                            comprobar que coincidan con los datos que cargaste.
                                        </p>
                                    </div>
                                    <ul class="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
                                        <li>La imagen tiene que estar nítida y enfocada.</li>
                                        <li>Sacala con buena luz, sin sombras ni reflejos.</li>
                                        <li>Se tiene que ver el documento completo, sin recortes.</li>
                                        <li>Los datos y tu número de DNI tienen que poder leerse.</li>
                                    </ul>
                                    <FotosDni
                                        prefijo-id="registro-dni"
                                        :frente="fotoFrente"
                                        :dorso="fotoDorso"
                                        :disabled="enviandoDni"
                                        @elegir-frente="elegirFrente"
                                        @elegir-dorso="elegirDorso"
                                        @quitar-frente="quitarFrente"
                                        @quitar-dorso="quitarDorso"
                                    />
                                </template>
                            </div>
                        </Transition>
                        </div>

                        <BaseAlert v-if="error !== ''" variant="error" :message="error" />

                        <BaseButton
                            v-if="paso === 1 || paso === 4"
                            type="submit"
                            variant="primary"
                            class="w-full"
                            :loading="paso === 4 && enviandoDni"
                        >
                            {{ textoBoton }}
                        </BaseButton>
                        <div v-else class="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                            <BaseButton
                                type="submit"
                                variant="primary"
                                class="w-full min-w-0 sm:order-2"
                                :loading="paso === 3 && cargando"
                            >
                                {{ textoBoton }}
                            </BaseButton>
                            <BaseButton type="button" variant="outline" class="w-full min-w-0 sm:order-1" @click="atras">
                                Atrás
                            </BaseButton>
                        </div>
                    </form>

                    <Transition name="paso-fade">
                        <p v-if="paso === 1" class="text-muted">
                            ¿Ya tenés cuenta?
                            <RouterLink :to="{ name: 'login' }" class="text-primary">Ingresá</RouterLink>
                        </p>
                    </Transition>
                </div>
            </BaseCard>
        </div>
    </main>
</template>

<style scoped>
.paso-adelante-enter-active,
.paso-atras-enter-active {
    transition: opacity 280ms ease-out, transform 280ms ease-out;
}

.paso-adelante-leave-active,
.paso-atras-leave-active {
    transition: opacity 180ms ease-in, transform 180ms ease-in;
}

.paso-adelante-enter-from,
.paso-atras-leave-to {
    transform: translateX(1.25rem);
    opacity: 0;
}

.paso-adelante-leave-to,
.paso-atras-enter-from {
    transform: translateX(-1.25rem);
    opacity: 0;
}

.paso-fade-enter-active,
.paso-fade-leave-active {
    transition: opacity 180ms ease-out;
}

.paso-fade-enter-from,
.paso-fade-leave-to {
    opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
    .paso-adelante-enter-active,
    .paso-adelante-leave-active,
    .paso-atras-enter-active,
    .paso-atras-leave-active,
    .paso-fade-enter-active,
    .paso-fade-leave-active {
        transition: none;
    }
}
</style>
