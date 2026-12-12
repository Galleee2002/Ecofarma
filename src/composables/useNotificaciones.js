import { computed, ref } from 'vue';
import router from '../router/router.js';
import {
    listarNotificaciones,
    marcarLeidasDeSolicitud,
    marcarNotificacionLeida,
    marcarTodasLeidas,
    suscribirNotificaciones,
} from '../services/notificaciones.js';
import { tiposQueCambianPerfil, tiposSinToast, titulosNotificacion } from '../constants/tiposNotificacion.js';
import useAuth from './useAuth.js';
import useToast from './useToast.js';

// Estado a nivel módulo (singleton, como useAuth y useToast): App.vue lo inicia al loguearse
// y la campanita, la página de notificaciones y el chat leen la misma lista.
const notificaciones = ref([]);
const cargando = ref(false);
const error = ref('');
const noLeidas = computed(() => notificaciones.value.filter((notificacion) => !notificacion.leida).length);

let usuarioActual = null;
let cancelarSuscripcion = () => {};

function estaEnElChat(solicitudId) {
    const ruta = router.currentRoute.value;
    return ruta.name === 'chat-solicitud' && ruta.params.solicitudId === solicitudId;
}

function marcarLocalmente(condicion) {
    for (const notificacion of notificaciones.value) {
        if (condicion(notificacion)) {
            notificacion.leida = true;
        }
    }
}

export default function useNotificaciones() {
    const toast = useToast();
    const { recargarPerfil } = useAuth();

    function agregarNotificacion(notificacion) {
        if (notificaciones.value.some((item) => item.id === notificacion.id)) {
            return;
        }

        notificaciones.value.unshift(notificacion);

        // El guard del router decide con el perfil cargado: si cambió el estado del DNI, se vuelve a pedir.
        if (tiposQueCambianPerfil.includes(notificacion.tipo)) {
            recargarPerfil();
        }

        // Si el usuario ya está mirando ese chat no hace falta avisarle: queda leída.
        if (estaEnElChat(notificacion.solicitud_id)) {
            marcarLeida(notificacion.id);
            return;
        }
        if (tiposSinToast.includes(notificacion.tipo)) {
            return;
        }
        toast.info(notificacion.mensaje, { title: titulosNotificacion[notificacion.tipo] });
    }

    async function iniciar(userId) {
        if (usuarioActual === userId) {
            return;
        }
        detener();
        usuarioActual = userId;
        cargando.value = true;
        error.value = '';

        const { data, error: errorListar } = await listarNotificaciones(userId);

        // Si cerró sesión (o cambió de cuenta) mientras cargaba, se descarta el resultado.
        if (usuarioActual !== userId) {
            return;
        }

        cargando.value = false;

        if (errorListar) {
            console.error(errorListar);
            error.value = 'No pudimos cargar tus notificaciones. Intentá de nuevo en unos minutos.';
            return;
        }

        notificaciones.value = data;
        cancelarSuscripcion = suscribirNotificaciones(userId, agregarNotificacion);
    }

    function detener() {
        cancelarSuscripcion();
        cancelarSuscripcion = () => {};
        usuarioActual = null;
        notificaciones.value = [];
        cargando.value = false;
        error.value = '';
    }

    async function marcarLeida(id) {
        marcarLocalmente((notificacion) => notificacion.id === id);
        const { error: errorMarcar } = await marcarNotificacionLeida(id);
        if (errorMarcar) {
            console.error(errorMarcar);
        }
    }

    async function marcarTodas() {
        if (usuarioActual === null) {
            return;
        }
        marcarLocalmente(() => true);
        const { error: errorMarcar } = await marcarTodasLeidas(usuarioActual);
        if (errorMarcar) {
            console.error(errorMarcar);
        }
    }

    async function marcarDeSolicitud(solicitudId) {
        if (usuarioActual === null) {
            return;
        }
        marcarLocalmente((notificacion) => notificacion.solicitud_id === solicitudId);
        const { error: errorMarcar } = await marcarLeidasDeSolicitud(usuarioActual, solicitudId);
        if (errorMarcar) {
            console.error(errorMarcar);
        }
    }

    return {
        notificaciones,
        noLeidas,
        cargando,
        error,
        iniciar,
        detener,
        marcarLeida,
        marcarTodas,
        marcarDeSolicitud,
    };
}
