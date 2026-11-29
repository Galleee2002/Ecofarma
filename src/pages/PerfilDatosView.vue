<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { ChevronLeft } from '@lucide/vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseCombobox from '../components/ui/BaseCombobox.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import useAuth from '../composables/useAuth.js';
import useGeoref from '../composables/useGeoref.js';
import usePerfil from '../composables/usePerfil.js';
import BaseH1 from '../components/ui/BaseH1.vue';

const { sesion, perfil, errorPerfil } = useAuth();
const { cargando: guardando, error: errorGuardar, mensaje: mensajeGuardar, actualizarDatos } = usePerfil();
const {
    opcionesProvincia,
    opcionesLocalidad,
    cargandoProvincias,
    cargandoLocalidades,
    errorGeoref,
    cargarProvincias,
    limpiarLocalidades,
    cargarLocalidadesProvincia,
    localidadEsValida,
    provinciaEsValida,
} = useGeoref();

const datos = ref({
    name: '',
    email: '',
    dni: '',
    telefono: '',
    provincia: '',
    direccion: '',
    localidad: '',
});

const hayCambios = computed(() => {
    const original = datosDesdeCuenta();
    return (
        datos.value.name !== original.name
        || datos.value.email !== original.email
        || datos.value.dni !== original.dni
        || datos.value.telefono !== original.telefono
        || datos.value.provincia !== original.provincia
        || datos.value.direccion !== original.direccion
        || datos.value.localidad !== original.localidad
    );
});

watch(
    () => {
        return perfil.value;
    },
    (valor) => {
        if (valor === null) {
            return;
        }
        aplicarDatos(datosDesdeCuenta());
        if (datos.value.provincia !== '') {
            cargarLocalidadesProvincia(datos.value.provincia);
        }
    },
    { immediate: true },
);

watch(
    () => {
        return sesion.value;
    },
    (valor) => {
        if (valor === null) {
            return;
        }
        datos.value.email = textoOVacio(valor.user.email);
    },
    { immediate: true },
);

function textoOVacio(valor) {
    if (valor === null || valor === undefined) {
        return '';
    }
    return String(valor);
}

function datosDesdeCuenta() {
    return {
        name: perfil.value === null ? '' : textoOVacio(perfil.value.name),
        email: sesion.value === null ? '' : textoOVacio(sesion.value.user.email),
        dni: perfil.value === null ? '' : textoOVacio(perfil.value.dni),
        telefono: perfil.value === null ? '' : textoOVacio(perfil.value.telefono),
        provincia: perfil.value === null ? '' : textoOVacio(perfil.value.provincia),
        direccion: perfil.value === null ? '' : textoOVacio(perfil.value.direccion),
        localidad: perfil.value === null ? '' : textoOVacio(perfil.value.localidad),
    };
}

function aplicarDatos(valores) {
    datos.value.name = valores.name;
    datos.value.email = valores.email;
    datos.value.dni = valores.dni;
    datos.value.telefono = valores.telefono;
    datos.value.provincia = valores.provincia;
    datos.value.direccion = valores.direccion;
    datos.value.localidad = valores.localidad;
}

onMounted(() => {
    cargarProvincias();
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

async function guardarDatos() {
    errorGuardar.value = '';
    mensajeGuardar.value = '';

    if (!provinciaEsValida(datos.value.provincia)) {
        errorGuardar.value = 'Elegí una provincia de la lista.';
        return;
    }
    if (datos.value.localidad.trim() === '') {
        errorGuardar.value = 'Completá el barrio o localidad.';
        return;
    }
    const localidadValida = await localidadEsValida(datos.value.provincia, datos.value.localidad);
    if (!localidadValida) {
        errorGuardar.value = 'Elegí un barrio o localidad de la lista sugerida.';
        return;
    }

    await actualizarDatos(datos.value);
}

function cancelarCambios() {
    if (guardando.value) {
        return;
    }
    errorGuardar.value = '';
    mensajeGuardar.value = '';
    limpiarLocalidades();
    aplicarDatos(datosDesdeCuenta());
}

</script>

<template>
    <main class="min-h-[calc(100dvh-5.5rem)] bg-background">
        <div class="pagina-media">
            <header class="perfil-entrada flex flex-col gap-1">
                <RouterLink :to="{ name: 'perfil' }" class="boton-volver-circular mb-2" aria-label="Volver al perfil">
                    <ChevronLeft :size="22" aria-hidden="true" />
                </RouterLink>
                <BaseH1 class="text-balance">Mis datos personales</BaseH1>
                <p class="text-pretty text-muted">Actualizá tu información de contacto y ubicación.</p>
            </header>

            <BaseAlert v-if="errorPerfil !== ''" class="perfil-entrada perfil-entrada-2" variant="error" :message="errorPerfil" />
            <p v-else-if="perfil === null" class="perfil-entrada perfil-entrada-2 text-muted">Cargando tus datos...</p>

            <form
                v-else
                class="perfil-entrada perfil-entrada-2"
                novalidate
                @submit.prevent="guardarDatos"
            >
                <BaseCard variant="surface" padding="md" class="rounded-lg shadow-md sm:p-8">
                    <div class="flex flex-col gap-6">
                        <div class="flex flex-col gap-4">
                            <div class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                                <BaseInput
                                    id="perfil-nombre"
                                    v-model="datos.name"
                                    label="Nombre"
                                    type="text"
                                    placeholder="Juan Pérez"
                                    autocomplete="name"
                                />
                                <BaseInput
                                    id="perfil-email"
                                    v-model="datos.email"
                                    label="Email"
                                    type="email"
                                    placeholder="tuemail@gmail.com"
                                    autocomplete="email"
                                />
                                <BaseInput
                                    id="perfil-dni"
                                    v-model="datos.dni"
                                    label="DNI"
                                    type="text"
                                    placeholder="12345678"
                                    inputmode="numeric"
                                />
                                <BaseInput
                                    id="perfil-telefono"
                                    v-model="datos.telefono"
                                    label="Teléfono"
                                    type="tel"
                                    placeholder="11 1234-5678"
                                    autocomplete="tel"
                                />
                            </div>
                            <BaseSelect
                                id="perfil-provincia"
                                :model-value="datos.provincia"
                                label="Provincia"
                                placeholder="Elegí una provincia"
                                :options="opcionesProvincia"
                                :disabled="cargandoProvincias"
                                @update:model-value="alActualizarProvincia"
                            />
                            <BaseCombobox
                                id="perfil-localidad"
                                :model-value="datos.localidad"
                                label="Barrio / Localidad"
                                placeholder="Elegí o escribí para filtrar"
                                :options="opcionesLocalidad"
                                :disabled="datos.provincia === '' || cargandoLocalidades"
                                :hint="cargandoLocalidades ? 'Cargando localidades...' : ''"
                                @update:model-value="alActualizarLocalidad"
                            />
                            <BaseInput
                                id="perfil-direccion"
                                v-model="datos.direccion"
                                label="Calle"
                                type="text"
                                placeholder="Av. Corrientes 1234"
                                autocomplete="street-address"
                            />
                        </div>

                        <BaseAlert
                            v-if="errorGeoref !== ''"
                            variant="error"
                            :message="errorGeoref"
                        />
                        <BaseAlert v-if="errorGuardar !== ''" variant="error" :message="errorGuardar" />
                        <BaseAlert v-if="mensajeGuardar !== ''" variant="success" :message="mensajeGuardar" />

                        <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
                            <BaseButton
                                type="submit"
                                variant="primary"
                                class="w-full min-w-0 sm:order-2 sm:w-auto"
                                :loading="guardando"
                            >
                                {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
                            </BaseButton>
                            <BaseButton
                                type="button"
                                variant="neutral"
                                class="w-full min-w-0 sm:order-1 sm:w-auto"
                                :disabled="guardando || !hayCambios"
                                @click="cancelarCambios"
                            >
                                Cancelar
                            </BaseButton>
                        </div>
                    </div>
                </BaseCard>
            </form>
        </div>
    </main>
</template>
