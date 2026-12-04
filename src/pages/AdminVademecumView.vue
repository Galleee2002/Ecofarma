<script setup>
import { inject, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCheckbox from '../components/ui/BaseCheckbox.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import BasePaginacion from '../components/ui/BasePaginacion.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import useGestionVademecum from '../composables/useGestionVademecum.js';
import usePaginacion from '../composables/usePaginacion.js';
import { CLAVE_MODAL_EXITO } from '../constants/symbols.js';

const route = useRoute();
const router = useRouter();
const { mostrar: mostrarModalExito } = inject(CLAVE_MODAL_EXITO);
const {
    cargando,
    error,
    busqueda,
    filtroReceta,
    entradasFiltradas,
    guardando,
    errorGuardar,
    mensajeGuardar,
    eliminando,
    errorEliminar,
    mensajeEliminar,
    cargarEntradas,
    guardarEntrada,
    eliminarEntrada,
} = useGestionVademecum();

const entradasPorPagina = 8;

const { pagina, total, visibles } = usePaginacion(entradasFiltradas, () => {
    return `${busqueda.value}|${filtroReceta.value}`;
}, entradasPorPagina);

const filtrosReceta = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'con_receta', etiqueta: 'Con receta' },
    { valor: 'sin_receta', etiqueta: 'Sin receta' },
];

const datosVacios = {
    principio_activo: '',
    concentracion: '',
    forma_farmaceutica: '',
    presentacion: '',
    nombre_comercial: '',
    requiere_receta: false,
};

// Con `idEditando` en null el formulario da de alta. Las entidades elegidas se conservan al cerrar para que el texto del modal no cambie durante la animación.
const datos = ref({ ...datosVacios });
const idEditando = ref(null);
const modalFormAbierto = ref(false);
const entradaAEliminar = ref(null);
const modalEliminarAbierto = ref(false);

function textoEntrada(entrada) {
    return [entrada.principio_activo, entrada.concentracion, entrada.forma_farmaceutica].filter(Boolean).join(' · ');
}

function abrirAlta(precarga) {
    errorGuardar.value = '';
    idEditando.value = null;
    datos.value = { ...datosVacios, ...precarga };
    modalFormAbierto.value = true;
}

function abrirEdicion(entrada) {
    errorGuardar.value = '';
    idEditando.value = entrada.id;
    datos.value = {
        principio_activo: entrada.principio_activo,
        concentracion: entrada.concentracion ?? '',
        forma_farmaceutica: entrada.forma_farmaceutica ?? '',
        presentacion: entrada.presentacion ?? '',
        nombre_comercial: entrada.nombre_comercial ?? '',
        requiere_receta: entrada.requiere_receta,
    };
    modalFormAbierto.value = true;
}

async function alGuardar() {
    const ok = await guardarEntrada(idEditando.value, datos.value);
    if (ok) {
        modalFormAbierto.value = false;
    }
}

// El éxito se muestra cuando el modal ya cerró, para que no se pisen al bloquear el scroll.
function alCerrarModalForm() {
    if (mensajeGuardar.value === '') {
        return;
    }
    const titulo = idEditando.value === null ? 'Medicamento agregado' : 'Medicamento actualizado';
    mostrarModalExito(titulo, mensajeGuardar.value);
    mensajeGuardar.value = '';
}

function pedirEliminacion(entrada) {
    errorEliminar.value = '';
    entradaAEliminar.value = entrada;
    modalEliminarAbierto.value = true;
}

async function alEliminar() {
    const ok = await eliminarEntrada(entradaAEliminar.value.id);
    if (ok) {
        modalEliminarAbierto.value = false;
    }
}

function alCerrarModalEliminar() {
    if (mensajeEliminar.value === '') {
        return;
    }
    mostrarModalExito('Medicamento eliminado', mensajeEliminar.value);
    mensajeEliminar.value = '';
}

function leerQuery(valor) {
    const texto = Array.isArray(valor) ? valor[0] : valor;
    return typeof texto === 'string' ? texto : '';
}

// Desde el detalle de una donación se llega con los datos precargados para dar de alta la entrada.
function abrirAltaDesdeQuery() {
    const precarga = {
        principio_activo: leerQuery(route.query.principio_activo),
        concentracion: leerQuery(route.query.concentracion),
        forma_farmaceutica: leerQuery(route.query.forma_farmaceutica),
        nombre_comercial: leerQuery(route.query.nombre_comercial),
    };

    if (precarga.principio_activo === '' && precarga.concentracion === '' && precarga.forma_farmaceutica === '') {
        return;
    }

    abrirAlta(precarga);
    router.replace({ name: 'admin-vademecum' });
}

onMounted(() => {
    cargarEntradas();
    abrirAltaDesdeQuery();
});
</script>

<template>
    <section class="flex flex-col gap-4">
        <header class="flex flex-col gap-1">
            <BaseH1 class="text-balance">Vademécum</BaseH1>
            <p class="text-pretty text-muted">Medicamentos que se pueden donar. Agregá, editá o eliminá entradas.</p>
        </header>

        <BaseButton class="w-full sm:w-auto sm:self-start" @click="abrirAlta({})">Agregar medicamento</BaseButton>

        <BaseInput
            id="busqueda-vademecum"
            v-model="busqueda"
            type="search"
            label="Buscar en el vademécum"
            placeholder="Principio activo o nombre comercial"
        />

        <div class="flex flex-wrap gap-2" aria-label="Filtrar el vademécum por receta">
            <BaseButton
                v-for="filtro in filtrosReceta"
                :key="filtro.valor"
                size="sm"
                :variant="filtroReceta === filtro.valor ? 'outline' : 'neutral'"
                :aria-pressed="filtroReceta === filtro.valor"
                @click="filtroReceta = filtro.valor"
            >
                {{ filtro.etiqueta }}
            </BaseButton>
        </div>

        <LoadingContext :loading="cargando" mensaje="Cargando vademécum...">
            <div v-if="error !== ''" class="flex flex-col items-start gap-3">
                <BaseAlert variant="error" :message="error" />
                <BaseButton variant="outline" @click="cargarEntradas">Reintentar</BaseButton>
            </div>
            <BaseAlert v-else-if="total === 0" variant="info" message="No hay medicamentos para mostrar." />
            <template v-else>
                <p class="text-muted">{{ total }} medicamentos</p>
                <ul class="flex list-none flex-col gap-3 md:grid md:grid-cols-2">
                    <li
                        v-for="entrada in visibles"
                        :key="entrada.id"
                        class="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-sm"
                    >
                        <div class="min-w-0">
                            <h2 class="text-balance break-words text-lg text-primary">{{ entrada.principio_activo }}</h2>
                            <p class="mt-1 break-words text-sm text-muted">
                                {{ entrada.concentracion }} · {{ entrada.forma_farmaceutica }}
                            </p>
                            <p v-if="entrada.presentacion" class="break-words text-sm text-muted">{{ entrada.presentacion }}</p>
                            <p v-if="entrada.nombre_comercial" class="break-words text-sm text-icon">
                                {{ entrada.nombre_comercial }}
                            </p>
                        </div>
                        <BaseStatus :variant="entrada.requiere_receta ? 'warning' : 'success'">
                            {{ entrada.requiere_receta ? 'Con receta' : 'Sin receta' }}
                        </BaseStatus>
                        <div class="flex flex-col gap-2 sm:flex-row">
                            <BaseButton variant="outline" class="w-full sm:w-auto" @click="abrirEdicion(entrada)">
                                Editar
                            </BaseButton>
                            <BaseButton variant="danger-soft" class="w-full sm:w-auto" @click="pedirEliminacion(entrada)">
                                Eliminar
                            </BaseButton>
                        </div>
                    </li>
                </ul>
                <BasePaginacion v-model:pagina="pagina" :total="total" :por-pagina="entradasPorPagina" />
            </template>
        </LoadingContext>

        <BaseModal
            v-model:open="modalFormAbierto"
            :title="idEditando === null ? 'Agregar medicamento' : 'Editar medicamento'"
            description="El principio activo, la concentración y la forma farmacéutica tienen que coincidir con lo que escriben los donantes."
            :locked="guardando"
            :close-on-backdrop="!guardando"
            :close-on-esc="!guardando"
            @close="alCerrarModalForm"
        >
            <form id="form-vademecum" class="flex flex-col gap-3" novalidate @submit.prevent="alGuardar">
                <BaseInput id="vademecum-principio" v-model="datos.principio_activo" label="Principio activo" required />
                <BaseInput id="vademecum-concentracion" v-model="datos.concentracion" label="Concentración" required />
                <BaseInput id="vademecum-forma" v-model="datos.forma_farmaceutica" label="Forma farmacéutica" required />
                <BaseInput id="vademecum-presentacion" v-model="datos.presentacion" label="Presentación (opcional)" />
                <BaseInput id="vademecum-nombre" v-model="datos.nombre_comercial" label="Nombre comercial (opcional)" />
                <BaseCheckbox id="vademecum-receta" v-model="datos.requiere_receta" label="Requiere receta" />
                <BaseAlert v-if="errorGuardar !== ''" variant="error" :message="errorGuardar" />
            </form>
            <template #footer>
                <BaseButton variant="outline" :disabled="guardando" @click="modalFormAbierto = false">Cancelar</BaseButton>
                <BaseButton type="submit" form="form-vademecum" :loading="guardando">Guardar</BaseButton>
            </template>
        </BaseModal>

        <BaseModal
            v-model:open="modalEliminarAbierto"
            variant="danger"
            size="sm"
            title="Eliminar del vademécum"
            :description="`Vas a eliminar ${entradaAEliminar ? textoEntrada(entradaAEliminar) : 'esta entrada'}. Si hay donaciones vinculadas, no se puede eliminar.`"
            :locked="eliminando"
            :close-on-backdrop="!eliminando"
            :close-on-esc="!eliminando"
            @close="alCerrarModalEliminar"
        >
            <BaseAlert v-if="errorEliminar !== ''" variant="error" :message="errorEliminar" />
            <template #footer>
                <BaseButton variant="outline" :disabled="eliminando" @click="modalEliminarAbierto = false">
                    No, volver
                </BaseButton>
                <BaseButton variant="danger" :loading="eliminando" @click="alEliminar">Sí, eliminar</BaseButton>
            </template>
        </BaseModal>
    </section>
</template>
