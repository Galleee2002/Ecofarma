// pendiente_receta no existe en medicamentos.estado: es una donación reservada cuya solicitud espera la validación de
// la receta. Los servicios lo calculan en `estado_visible`.
export const textosEstadoDonacion = {
    pendiente_revision: 'En revisión',
    disponible: 'Disponible',
    pendiente_receta: 'Pendiente',
    reservado: 'Reservado',
    entregado: 'Entregado',
    rechazado: 'Rechazado',
};

export const variantesEstadoDonacion = {
    pendiente_revision: 'warning',
    disponible: 'success',
    pendiente_receta: 'warning',
    reservado: 'info',
    entregado: 'success',
    rechazado: 'danger',
};
