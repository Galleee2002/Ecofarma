export function obtenerFechaDeHoy() {
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
}

const formateadorRelativo = new Intl.RelativeTimeFormat('es-AR', { numeric: 'always' });

// De mayor a menor: la primera unidad que entra en la diferencia es la que se muestra.
const UNIDADES_RELATIVAS = [
    { unidad: 'year', segundos: 365 * 24 * 3600 },
    { unidad: 'month', segundos: 30 * 24 * 3600 },
    { unidad: 'week', segundos: 7 * 24 * 3600 },
    { unidad: 'day', segundos: 24 * 3600 },
    { unidad: 'hour', segundos: 3600 },
    { unidad: 'minute', segundos: 60 },
];

/**
 * Devuelve el tiempo transcurrido desde una fecha ("hace 6 minutos").
 * Si pasó menos de un minuto, o si el reloj del navegador atrasa, devuelve "Recién".
 * @param {string | Date} fecha
 * @returns {string}
 */
export function formatearTiempoRelativo(fecha) {
    const segundos = Math.floor((Date.now() - new Date(fecha).getTime()) / 1000);

    for (const { unidad, segundos: duracion } of UNIDADES_RELATIVAS) {
        if (segundos >= duracion) {
            return formateadorRelativo.format(-Math.floor(segundos / duracion), unidad);
        }
    }
    return 'Recién';
}

export function formatearFecha(fecha) {
    const partes = fecha.split('-');
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}
