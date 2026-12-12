const formatoPesos = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
});

/**
 * Da formato de pesos argentinos sin centavos.
 * @param {number} monto
 * @returns {string} Por ejemplo `$ 5.000`.
 */
export function formatearPesos(monto) {
    return formatoPesos.format(monto);
}
