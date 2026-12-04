<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import BasePaginacion from '../components/ui/BasePaginacion.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import useAuth from '../composables/useAuth.js';
import useGestionUsuarios from '../composables/useGestionUsuarios.js';
import usePaginacion from '../composables/usePaginacion.js';
import { CLAVE_MODAL_EXITO } from '../constants/symbols.js';
import { dniEnRevision, obtenerUrlsDni } from '../services/verificacionDni.js';

const { sesion } = useAuth();
const { mostrar: mostrarModalExito } = inject(CLAVE_MODAL_EXITO);
const {
    usuarios,
    cargando,
    error,
    busqueda,
    filtro,
    usuariosFiltrados,
    procesando,
    errorAccion,
    exito,
    cargarUsuarios,
    suspender,
    reactivar,
    darAdministrador,
    quitarAdministrador,
    eliminar,
    aprobarDni,
    rechazarDni,
} = useGestionUsuarios();

const usuariosPorPagina = 8;

const { pagina, total, visibles } = usePaginacion(usuariosFiltrados, () => {
    return `${busqueda.value}|${filtro.value}`;
}, usuariosPorPagina);

const filtros = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'administradores', etiqueta: 'Administradores' },
    { valor: 'suspendidos', etiqueta: 'Suspendidos' },
    { valor: 'dni_pendiente', etiqueta: 'DNI pendiente' },
];

const acciones = {
    aprobar_dni: {
        etiqueta: 'Aprobar DNI',
        titulo: 'Aprobar DNI',
        confirmar: 'Sí, aprobar',
        variante: 'primary',
        varianteConfirmar: 'primary',
        texto: (nombre) => `${nombre} va a poder donar y solicitar medicamentos.`,
        ejecutar: aprobarDni,
    },
    rechazar_dni: {
        etiqueta: 'Rechazar DNI',
        titulo: 'Rechazar DNI',
        confirmar: 'Sí, rechazar',
        variante: 'danger-soft',
        varianteConfirmar: 'danger',
        texto: (nombre) => `${nombre} va a tener que subir las fotos del DNI de nuevo.`,
        ejecutar: rechazarDni,
    },
    suspender: {
        etiqueta: 'Suspender cuenta',
        titulo: 'Suspender cuenta',
        confirmar: 'Sí, suspender',
        variante: 'danger-soft',
        varianteConfirmar: 'danger',
        texto: (nombre) => `${nombre} no va a poder donar, solicitar ni escribir en los chats. Podés reactivar la cuenta cuando quieras.`,
        ejecutar: suspender,
    },
    reactivar: {
        etiqueta: 'Reactivar cuenta',
        titulo: 'Reactivar cuenta',
        confirmar: 'Sí, reactivar',
        variante: 'primary',
        varianteConfirmar: 'primary',
        texto: (nombre) => `${nombre} va a poder volver a donar, solicitar y escribir en los chats.`,
        ejecutar: reactivar,
    },
    dar_admin: {
        etiqueta: 'Hacer administrador',
        titulo: 'Hacer administrador',
        confirmar: 'Sí, hacer administrador',
        variante: 'outline',
        varianteConfirmar: 'primary',
        texto: (nombre) => `${nombre} va a poder moderar donaciones, editar el vademécum y gestionar cuentas.`,
        ejecutar: darAdministrador,
    },
    quitar_admin: {
        etiqueta: 'Quitar administrador',
        titulo: 'Quitar administrador',
        confirmar: 'Sí, quitar el rol',
        variante: 'danger-soft',
        varianteConfirmar: 'danger',
        texto: (nombre) => `${nombre} va a perder el acceso al panel de administración.`,
        ejecutar: quitarAdministrador,
    },
    eliminar: {
        etiqueta: 'Eliminar cuenta',
        titulo: 'Eliminar cuenta',
        confirmar: 'Sí, eliminar definitivamente',
        variante: 'danger',
        varianteConfirmar: 'danger',
        texto: (nombre) => `Se borran de forma permanente la cuenta de ${nombre}, sus medicamentos donados, sus solicitudes, sus chats y sus fotos. No se puede deshacer.`,
        ejecutar: eliminar,
    },
};

// El usuario elegido se conserva al cerrar para que el texto del modal no cambie durante la animación.
const usuarioElegido = ref(null);
const accionPendiente = ref('');
const modalAbierto = ref(false);
const fotosDni = ref({ frente: '', dorso: '' });

const accionesDisponibles = computed(() => {
    const usuario = usuarioElegido.value;
    if (usuario === null || esCuentaPropia(usuario)) {
        return [];
    }
    const claves = [];
    if (dniEnRevision(usuario)) {
        claves.push('aprobar_dni', 'rechazar_dni');
    }
    if (!usuario.is_validado) {
        claves.push('reactivar');
    } else if (usuario.rol === 'user') {
        claves.push('suspender');
    }
    if (usuario.rol === 'admin') {
        claves.push('quitar_admin');
    } else if (usuario.is_validado) {
        claves.push('dar_admin');
    }
    if (usuario.rol === 'user') {
        claves.push('eliminar');
    }
    return claves;
});

const avisoAcciones = computed(() => {
    const usuario = usuarioElegido.value;
    if (usuario === null || esCuentaPropia(usuario)) {
        return '';
    }
    if (usuario.rol === 'admin') {
        return 'Para suspender o eliminar a un administrador, primero quitale el rol.';
    }
    if (!usuario.is_validado) {
        return 'Para hacerlo administrador, primero reactivá la cuenta.';
    }
    return '';
});

const datosUsuario = computed(() => {
    const usuario = usuarioElegido.value;
    if (usuario === null) {
        return [];
    }
    return [
        { etiqueta: 'Email', valor: usuario.email },
        { etiqueta: 'DNI', valor: usuario.dni },
        { etiqueta: 'Teléfono', valor: usuario.telefono },
        { etiqueta: 'Provincia', valor: usuario.provincia },
        { etiqueta: 'Localidad', valor: usuario.localidad },
        { etiqueta: 'Dirección', valor: usuario.direccion },
        { etiqueta: 'Rol', valor: usuario.rol === 'admin' ? 'Administrador' : 'Usuario' },
        { etiqueta: 'Estado', valor: usuario.is_validado ? 'Activa' : 'Suspendida' },
        { etiqueta: 'DNI', valor: textoEstadoDni(usuario.dni_estado, dniEnRevision(usuario)) },
        { etiqueta: 'Alta', valor: new Date(usuario.created_at).toLocaleDateString('es-AR') },
    ];
});

function esCuentaPropia(usuario) {
    return sesion.value !== null && usuario.id === sesion.value.user.id;
}

function textoEstadoDni(estado, enRevision) {
    if (estado === 'aprobado') {
        return 'Verificado';
    }
    if (estado === 'rechazado') {
        return 'Rechazado';
    }
    return enRevision ? 'Pendiente de revisión' : 'Sin fotos';
}

async function abrirFicha(usuario) {
    errorAccion.value = '';
    usuarioElegido.value = usuario;
    accionPendiente.value = '';
    fotosDni.value = { frente: '', dorso: '' };
    modalAbierto.value = true;
    if (usuario.dni_frente_path && usuario.dni_dorso_path) {
        const urls = await obtenerUrlsDni(usuario.dni_frente_path, usuario.dni_dorso_path);
        if (usuarioElegido.value !== null && usuarioElegido.value.id === usuario.id) {
            fotosDni.value = urls;
        }
    }
}

function pedirConfirmacion(clave) {
    errorAccion.value = '';
    accionPendiente.value = clave;
}

function volverALaFicha() {
    errorAccion.value = '';
    accionPendiente.value = '';
}

async function alConfirmar() {
    const id = usuarioElegido.value.id;
    const ok = await acciones[accionPendiente.value].ejecutar(usuarioElegido.value);
    if (ok) {
        modalAbierto.value = false;
        return;
    }
    // Los datos pudieron cambiar desde que se cargó la lista: el modal muestra la versión actual.
    const actualizado = usuarios.value.find((usuario) => usuario.id === id);
    if (actualizado) {
        usuarioElegido.value = actualizado;
    }
    accionPendiente.value = '';
}

// El éxito se muestra cuando el modal ya cerró, para que no se pisen al bloquear el scroll.
function alCerrarModal() {
    if (exito.value === null) {
        return;
    }
    mostrarModalExito(exito.value.titulo, exito.value.detalle);
    exito.value = null;
}

onMounted(cargarUsuarios);
</script>

<template>
    <section class="flex flex-col gap-4">
        <header class="flex flex-col gap-1">
            <BaseH1 class="text-balance">Usuarios</BaseH1>
            <p class="text-pretty text-muted">Consultá las cuentas, suspendelas, eliminá las que haga falta o dales acceso de administrador.</p>
        </header>

        <BaseInput
            id="busqueda-usuarios"
            v-model="busqueda"
            type="search"
            label="Buscar cuentas"
            placeholder="Nombre, email o DNI"
        />

        <div class="flex flex-wrap gap-2" aria-label="Filtrar cuentas">
            <BaseButton
                v-for="opcion in filtros"
                :key="opcion.valor"
                size="sm"
                :variant="filtro === opcion.valor ? 'outline' : 'neutral'"
                :aria-pressed="filtro === opcion.valor"
                @click="filtro = opcion.valor"
            >
                {{ opcion.etiqueta }}
            </BaseButton>
        </div>

        <LoadingContext :loading="cargando" mensaje="Cargando cuentas...">
            <div v-if="error !== ''" class="flex flex-col items-start gap-3">
                <BaseAlert variant="error" :message="error" />
                <BaseButton variant="outline" @click="cargarUsuarios">Reintentar</BaseButton>
            </div>
            <BaseAlert v-else-if="total === 0" variant="info" message="No hay cuentas para mostrar." />
            <template v-else>
                <p class="text-muted">{{ total }} cuentas</p>
                <ul class="flex list-none flex-col gap-3 md:grid md:grid-cols-2">
                    <li
                        v-for="usuario in visibles"
                        :key="usuario.id"
                        class="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-sm"
                    >
                        <div class="min-w-0">
                            <h2 class="text-balance break-words text-lg text-primary">{{ usuario.name }}</h2>
                            <p class="break-all text-sm text-muted">{{ usuario.email }}</p>
                        </div>
                        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <BaseStatus :variant="usuario.rol === 'admin' ? 'info' : 'neutral'">
                                {{ usuario.rol === 'admin' ? 'Administrador' : 'Usuario' }}
                            </BaseStatus>
                            <BaseStatus :variant="usuario.is_validado ? 'success' : 'danger'">
                                {{ usuario.is_validado ? 'Activa' : 'Suspendida' }}
                            </BaseStatus>
                            <BaseStatus v-if="dniEnRevision(usuario)" variant="warning">DNI pendiente</BaseStatus>
                            <span v-if="esCuentaPropia(usuario)" class="text-sm font-semibold text-primary">Tu cuenta</span>
                        </div>
                        <BaseButton variant="outline" class="w-full sm:w-auto sm:self-start" @click="abrirFicha(usuario)">
                            Ver datos
                        </BaseButton>
                    </li>
                </ul>
                <BasePaginacion v-model:pagina="pagina" :total="total" :por-pagina="usuariosPorPagina" />
            </template>
        </LoadingContext>

        <BaseModal
            v-model:open="modalAbierto"
            :variant="accionPendiente !== '' && acciones[accionPendiente].varianteConfirmar === 'danger' ? 'danger' : 'default'"
            :size="accionPendiente === '' ? 'md' : 'sm'"
            :title="accionPendiente === '' ? (usuarioElegido?.name ?? '') : acciones[accionPendiente].titulo"
            :description="accionPendiente === '' ? '' : acciones[accionPendiente].texto(usuarioElegido.name)"
            :locked="procesando"
            :close-on-backdrop="!procesando"
            :close-on-esc="!procesando"
            @close="alCerrarModal"
        >
            <div class="flex flex-col gap-4">
                <dl v-if="accionPendiente === ''" class="flex flex-col gap-2 text-sm">
                    <div v-for="dato in datosUsuario" :key="dato.etiqueta" class="flex min-w-0 flex-col sm:flex-row sm:gap-2">
                        <dt class="shrink-0 text-muted sm:w-24">{{ dato.etiqueta }}</dt>
                        <dd class="min-w-0 break-words text-foreground">{{ dato.valor || 'Sin dato' }}</dd>
                    </div>
                </dl>
                <div v-if="accionPendiente === '' && fotosDni.frente !== ''" class="grid gap-3 sm:grid-cols-2">
                    <figure class="flex min-w-0 flex-col gap-1">
                        <img :src="fotosDni.frente" alt="Frente del DNI" class="w-full rounded-md border border-line object-contain" />
                        <figcaption class="text-sm text-muted">Frente</figcaption>
                    </figure>
                    <figure class="flex min-w-0 flex-col gap-1">
                        <img :src="fotosDni.dorso" alt="Dorso del DNI" class="w-full rounded-md border border-line object-contain" />
                        <figcaption class="text-sm text-muted">Dorso</figcaption>
                    </figure>
                </div>
                <BaseAlert
                    v-if="accionPendiente === '' && usuarioElegido !== null && esCuentaPropia(usuarioElegido)"
                    variant="info"
                    message="Esta es tu cuenta: no podés cambiar su estado ni su rol desde acá."
                />
                <p v-else-if="accionPendiente === '' && avisoAcciones !== ''" class="text-sm text-muted">
                    {{ avisoAcciones }}
                </p>
                <BaseAlert v-if="errorAccion !== ''" variant="error" :message="errorAccion" />
            </div>
            <template #footer>
                <template v-if="accionPendiente === ''">
                    <BaseButton
                        v-for="clave in accionesDisponibles"
                        :key="clave"
                        :variant="acciones[clave].variante"
                        :class="clave === 'eliminar' ? 'sm:mr-auto' : ''"
                        @click="pedirConfirmacion(clave)"
                    >
                        {{ acciones[clave].etiqueta }}
                    </BaseButton>
                    <BaseButton variant="neutral" @click="modalAbierto = false">Cerrar</BaseButton>
                </template>
                <template v-else>
                    <BaseButton variant="outline" :disabled="procesando" @click="volverALaFicha">No, volver</BaseButton>
                    <BaseButton :variant="acciones[accionPendiente].varianteConfirmar" :loading="procesando" @click="alConfirmar">
                        {{ acciones[accionPendiente].confirmar }}
                    </BaseButton>
                </template>
            </template>
        </BaseModal>
    </section>
</template>
