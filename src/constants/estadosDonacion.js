// pendiente_receta y pendiente_dni_tercero no existen en medicamentos.estado: son donaciones reservadas cuya solicitud
// espera la revisión del administrador (receta, o DNI del destinatario si es para un tercero). Los servicios lo calculan
// en `estado_visible`.
export const textosEstadoDonacion = {
    pendiente_revision: 'En revisión',
    disponible: 'Disponible',
    pendiente_receta: 'Pendiente',
    pendiente_dni_tercero: 'DNI a verificar',
    reservado: 'Reservado',
    entregado: 'Entregado',
    rechazado: 'Rechazado',
};

export const variantesEstadoDonacion = {
    pendiente_revision: 'warning',
    disponible: 'success',
    pendiente_receta: 'warning',
    pendiente_dni_tercero: 'warning',
    reservado: 'info',
    entregado: 'success',
    rechazado: 'danger',
};
