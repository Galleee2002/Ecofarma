import { ref } from 'vue';
import {
    actualizarContrasena,
    cerrarSesionUsuario,
    consultarPerfil,
    iniciarSesionUsuario,
    registrarUsuario,
    solicitarRecuperacionContrasena,
    suscribirAuth,
    traducirError,
    validarNuevaContrasena,
    validarRegistro,
} from '../services/auth.js';
import useToast from './useToast.js';

const sesion = ref(null);
const perfil = ref(null);
const errorPerfil = ref('');
let authIniciado = false;

let resolverSesionInicial;
const sesionInicial = new Promise((resolver) => {
    resolverSesionInicial = resolver;
});

let resolverPerfil;
let perfilListo = new Promise((resolver) => {
    resolverPerfil = resolver;
});

function marcarPerfilListo() {
    resolverPerfil();
}

function resetearEsperaPerfil() {
    perfilListo = new Promise((resolver) => {
        resolverPerfil = resolver;
    });
}

async function cargarPerfil() {
    errorPerfil.value = '';

    if (sesion.value === null) {
        perfil.value = null;
        marcarPerfilListo();
        return;
    }

    const { data, error: errorConsulta } = await consultarPerfil(sesion.value.user.id);

    if (errorConsulta) {
        console.error(errorConsulta);
        perfil.value = null;
        errorPerfil.value = 'No pudimos cargar tus datos. Recargá la página para intentar de nuevo.';
    } else {
        perfil.value = data;
    }

    marcarPerfilListo();
}

function actualizarSesion(nuevaSesion) {
    let idAnterior = null;
    if (sesion.value !== null) {
        idAnterior = sesion.value.user.id;
    }

    sesion.value = nuevaSesion;

    if (nuevaSesion === null) {
        perfil.value = null;
        errorPerfil.value = '';
        marcarPerfilListo();
    } else if (nuevaSesion.user.id !== idAnterior) {
        resetearEsperaPerfil();
        setTimeout(cargarPerfil, 0);
    }
}

function esperarPerfil() {
    if (sesion.value === null) {
        return Promise.resolve();
    }
    if (perfil.value !== null && perfil.value.id === sesion.value.user.id) {
        return Promise.resolve();
    }
    if (errorPerfil.value !== '') {
        return Promise.resolve();
    }
    return perfilListo;
}

function mostrarAviso(texto, tipo) {
    const { success, warning } = useToast();
    const opciones = { duration: 3000 };

    if (tipo === 'advertencia') {
        warning(texto, opciones);
        return;
    }

    success(texto, opciones);
}

function iniciarAuth() {
    if (authIniciado) {
        return;
    }
    authIniciado = true;

    suscribirAuth((evento, nuevaSesion) => {
        actualizarSesion(nuevaSesion);

        if (evento === 'INITIAL_SESSION') {
            resolverSesionInicial();
        }
    });
}

function esperarSesionInicial() {
    iniciarAuth();
    return sesionInicial;
}

export default function useAuth() {
    const cargando = ref(false);
    const error = ref('');

    async function registrarse(datos) {
        error.value = '';

        const errorValidacion = validarRegistro(datos);
        if (errorValidacion !== '') {
            error.value = errorValidacion;
            return false;
        }

        cargando.value = true;

        const { error: errorRegistro } = await registrarUsuario(datos);

        cargando.value = false;

        if (errorRegistro) {
            if (errorRegistro.code === 'unexpected_failure') {
                console.error(errorRegistro);
                error.value = 'No pudimos crear la cuenta. Verificá que el DNI no esté registrado.';
                return false;
            }
            error.value = traducirError(errorRegistro, 'No pudimos crear tu cuenta. Intentá de nuevo en unos minutos.');
            return false;
        }

        return true;
    }

    async function iniciarSesion(email, password) {
        error.value = '';

        if (email.trim() === '' || password === '') {
            error.value = 'Ingresá tu email y tu contraseña.';
            return false;
        }

        cargando.value = true;

        const { error: errorLogin } = await iniciarSesionUsuario(email, password);

        cargando.value = false;

        if (errorLogin) {
            error.value = traducirError(errorLogin, 'No pudimos iniciar sesión. Intentá de nuevo en unos minutos.');
            return false;
        }

        return true;
    }

    async function solicitarRecuperacion(email) {
        error.value = '';

        if (email.trim() === '') {
            error.value = 'Ingresá tu email para recibir el enlace.';
            return false;
        }

        cargando.value = true;

        const { error: errorEnvio } = await solicitarRecuperacionContrasena(email);

        cargando.value = false;

        if (errorEnvio) {
            error.value = traducirError(errorEnvio, 'No pudimos enviar el mail. Intentá de nuevo en unos minutos.');
            return false;
        }

        return true;
    }

    async function cambiarContrasena(password, confirmacion) {
        error.value = '';

        const errorValidacion = validarNuevaContrasena(password, confirmacion);
        if (errorValidacion !== '') {
            error.value = errorValidacion;
            return false;
        }

        cargando.value = true;

        const { error: errorCambio } = await actualizarContrasena(password);

        cargando.value = false;

        if (errorCambio) {
            error.value = traducirError(errorCambio, 'No pudimos cambiar tu contraseña. Intentá de nuevo en unos minutos.');
            return false;
        }

        return true;
    }

    async function cerrarSesion() {
        error.value = '';
        cargando.value = true;

        const { error: errorLogout } = await cerrarSesionUsuario();

        cargando.value = false;

        if (errorLogout) {
            error.value = traducirError(errorLogout, 'No pudimos cerrar la sesión. Intentá de nuevo.');
            return false;
        }

        return true;
    }

    return {
        sesion,
        perfil,
        errorPerfil,
        cargando,
        error,
        esperarSesionInicial,
        esperarPerfil,
        recargarPerfil: cargarPerfil,
        mostrarAviso,
        registrarse,
        iniciarSesion,
        solicitarRecuperacion,
        cambiarContrasena,
        cerrarSesion,
    };
}
