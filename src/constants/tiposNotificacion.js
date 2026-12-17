import {
    BadgeCheck,
    CircleX,
    FileCheck,
    FileX,
    HandHeart,
    HeartHandshake,
    MessageCircle,
    PackageCheck,
    PackageX,
    ShieldAlert,
    ShieldBan,
    ShieldCheck,
    ShieldX,
    Sparkles,
    UserRoundCheck,
} from '@lucide/vue';

export const titulosNotificacion = {
    nueva_solicitud: 'Nueva solicitud',
    nuevo_mensaje: 'Mensaje nuevo',
    solicitud_cancelada: 'Solicitud cancelada',
    entrega_confirmada: 'Entrega confirmada',
    donacion_completada: 'Donación completada',
    donacion_aprobada: 'Donación aprobada',
    donacion_rechazada: 'Donación rechazada',
    perfil_actualizado: 'Actualización de perfil',
    bienvenida: '¡Bienvenido a Ecofarma!',
    verificacion_pendiente: 'Verificación de cuenta pendiente',
    verificacion_aprobada: 'Cuenta verificada',
    verificacion_rechazada: 'Verificación rechazada',
    receta_aprobada: 'Receta aprobada',
    receta_rechazada: 'Receta rechazada',
    cuenta_suspendida: 'Cuenta suspendida',
    cuenta_reactivada: 'Cuenta reactivada',
};

export const subtitulosNotificacion = {
    nueva_solicitud: '¡Alguien necesita tu ayuda!',
    nuevo_mensaje: 'Tenés un mensaje nuevo',
    solicitud_cancelada: 'La solicitud ya no sigue en pie',
    entrega_confirmada: '¡Entrega confirmada con éxito!',
    donacion_completada: '¡Donación completada con éxito!',
    donacion_aprobada: '¡Tu donación fue aprobada!',
    donacion_rechazada: 'Tu donación no fue aprobada',
    perfil_actualizado: 'Tu perfil fue actualizado con éxito.',
    bienvenida: 'Gracias por ser parte del cambio',
    verificacion_pendiente: '¡Falta poco!',
    verificacion_aprobada: '¡Tu cuenta fue verificada!',
    verificacion_rechazada: 'Tenés que volver a enviar tu DNI',
    receta_aprobada: '¡Ya podés coordinar la entrega!',
    receta_rechazada: 'Tu solicitud se canceló',
    cuenta_suspendida: 'Revisá el motivo',
    cuenta_reactivada: 'Ya podés volver a usar Ecofarma',
};

export const iconosNotificacion = {
    nueva_solicitud: HandHeart,
    nuevo_mensaje: MessageCircle,
    solicitud_cancelada: CircleX,
    entrega_confirmada: PackageCheck,
    donacion_completada: HeartHandshake,
    donacion_aprobada: BadgeCheck,
    donacion_rechazada: PackageX,
    perfil_actualizado: UserRoundCheck,
    bienvenida: Sparkles,
    verificacion_pendiente: ShieldAlert,
    verificacion_aprobada: ShieldCheck,
    verificacion_rechazada: ShieldX,
    receta_aprobada: FileCheck,
    receta_rechazada: FileX,
    cuenta_suspendida: ShieldBan,
    cuenta_reactivada: UserRoundCheck,
};

// Destino de los avisos que no abren el chat de una solicitud.
export const rutasNotificacion = {
    donacion_aprobada: 'perfil-donaciones',
    donacion_rechazada: 'perfil-donaciones',
    perfil_actualizado: 'perfil-datos',
    bienvenida: 'home',
    verificacion_pendiente: 'perfil',
    verificacion_aprobada: 'perfil',
    verificacion_rechazada: 'registro',
    receta_rechazada: 'perfil-solicitudes',
    cuenta_suspendida: 'perfil',
    cuenta_reactivada: 'perfil',
};

// La pantalla donde ocurren ya confirma la acción: un toast encima sería redundante.
export const tiposSinToast = ['perfil_actualizado', 'verificacion_pendiente', 'bienvenida'];

// Cambian dni_estado o is_validado: hay que recargar el perfil para que el guard del router y las
// pantallas que bloquean a las cuentas suspendidas (chat, donar, solicitar) vean el estado nuevo.
export const tiposQueCambianPerfil = [
    'verificacion_aprobada',
    'verificacion_rechazada',
    'cuenta_suspendida',
    'cuenta_reactivada',
];
