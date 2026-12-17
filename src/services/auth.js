import { supabase } from './supabase.js';

/**
 * Traduce un error de Supabase Auth a un mensaje en español.
 * @param {{ code?: string, status?: number, message?: string }} errorAuth
 * @param {string} mensajePorDefecto
 * @returns {string}
 */
export function traducirError(errorAuth, mensajePorDefecto) {
    console.error(errorAuth);

    if (errorAuth.code === 'invalid_credentials') {
        return 'El email o la contraseña no son correctos.';
    }
    if (errorAuth.code === 'user_already_exists' || errorAuth.code === 'email_exists') {
        return 'Ya existe una cuenta con ese email.';
    }
    if (errorAuth.code === 'weak_password') {
        return 'La contraseña es muy débil. Usá al menos 6 caracteres.';
    }
    if (errorAuth.code === 'email_address_invalid') {
        return 'El email ingresado no es válido.';
    }
    if (errorAuth.code === 'over_request_rate_limit') {
        return 'Hiciste demasiados intentos. Esperá unos minutos y volvé a probar.';
    }
    if (errorAuth.code === 'over_email_send_rate_limit') {
        return 'Se enviaron demasiados mails. Esperá unos minutos y volvé a probar.';
    }
    if (errorAuth.code === 'same_password') {
        return 'La contraseña nueva tiene que ser distinta a la anterior.';
    }
    if (errorAuth.code === 'session_not_found' || errorAuth.code === 'session_expired') {
        return 'El enlace venció. Pedí uno nuevo para cambiar tu contraseña.';
    }
    if (errorAuth.status === 0) {
        return 'No pudimos conectarnos con el servidor. Revisá tu conexión e intentá de nuevo.';
    }

    return mensajePorDefecto;
}

/**
 * Valida los datos del formulario de registro.
 * @param {{ nombre: string, dni: string, email: string, password: string, aceptaTerminos: boolean, aceptaDeclaracion: boolean }} datos
 * @returns {string} Mensaje de error, o `""` si los datos son válidos.
 */
export function validarRegistro(datos) {
    const camposObligatorios = [
        datos.name,
        datos.dni,
        datos.telefono,
        datos.provincia,
        datos.direccion,
        datos.localidad,
        datos.email,
        datos.password,
    ];

    for (const campo of camposObligatorios) {
        if (campo.trim() === '') {
            return 'Completá todos los campos para crear tu cuenta.';
        }
    }

    if (!/^\d{7,8}$/.test(datos.dni.trim())) {
        return 'El DNI debe tener 7 u 8 números.';
    }

    if (datos.password.length < 6) {
        return 'La contraseña debe tener al menos 6 caracteres.';
    }

    if (datos.aceptoDdjj !== true) {
        return 'Para registrarte tenés que aceptar los Términos y la Declaración Jurada.';
    }

    return '';
}

/**
 * Valida la nueva contraseña del formulario de restablecimiento.
 * @param {string} password
 * @param {string} confirmacion
 * @returns {string} Mensaje de error, o `""` si los datos son válidos.
 */
export function validarNuevaContrasena(password, confirmacion) {
    if (password === '' || confirmacion === '') {
        return 'Completá los dos campos para cambiar tu contraseña.';
    }

    if (password.length < 6) {
        return 'La contraseña debe tener al menos 6 caracteres.';
    }

    if (password !== confirmacion) {
        return 'Las contraseñas no coinciden.';
    }

    return '';
}

/**
 * Trae el perfil del usuario.
 * @param {string} userId
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function consultarPerfil(userId) {
    return supabase
        .from('profiles')
        .select('id, name, dni, telefono, provincia, direccion, localidad, rol, is_validado, suspendida_hasta, dni_estado, dni_frente_path')
        .eq('id', userId)
        .single();
}

/**
 * Crea la cuenta en Supabase Auth. El perfil lo completa el trigger de la base.
 * @param {object} datos
 * @returns {Promise<{ data: object, error: object | null }>}
 */
export async function registrarUsuario(datos) {
    return supabase.auth.signUp({
        email: datos.email.trim(),
        password: datos.password,
        options: {
            data: {
                name: datos.name.trim(),
                dni: datos.dni.trim(),
                telefono: datos.telefono.trim(),
                provincia: datos.provincia.trim(),
                direccion: datos.direccion.trim(),
                localidad: datos.localidad.trim(),
                acepto_ddjj: true,
            },
        },
    });
}

/**
 * Inicia sesión con email y contraseña.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ data: object, error: object | null }>}
 */
export async function iniciarSesionUsuario(email, password) {
    return supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
    });
}

/**
 * Pide a Supabase Auth que mande el mail de recuperación de contraseña.
 * El enlace del mail lleva a `/restablecer-contrasena` del mismo sitio desde el que se pide.
 * Si el email no tiene cuenta, Supabase responde igual sin error.
 * @param {string} email
 * @returns {Promise<{ data: object, error: object | null }>}
 */
export async function solicitarRecuperacionContrasena(email) {
    return supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/restablecer-contrasena`,
    });
}

/**
 * Cambia la contraseña del usuario con sesión activa (la de recuperación o la normal).
 * @param {string} password
 * @returns {Promise<{ data: object, error: object | null }>}
 */
export async function actualizarContrasena(password) {
    return supabase.auth.updateUser({ password });
}

/**
 * Cierra la sesión actual.
 * @returns {Promise<{ error: object | null }>}
 */
export async function cerrarSesionUsuario() {
    return supabase.auth.signOut();
}

/**
 * Escucha los cambios de sesión de Supabase Auth.
 * @param {Function} callback Recibe `(evento, sesion)`.
 * @returns {{ data: { subscription: { unsubscribe: Function } } }}
 */
export function suscribirAuth(callback) {
    return supabase.auth.onAuthStateChange(callback);
}
