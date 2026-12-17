import { computed, ref } from 'vue';
import { listarReportesUsuario, resolverReporte } from '../services/reportes.js';
import { cambiarRol, cambiarSuspension, eliminarCuenta, listarUsuarios } from '../services/usuarios.js';
import { dniEnRevision, resolverVerificacionDni } from '../services/verificacionDni.js';

export default function useGestionUsuarios() {
    const usuarios = ref([]);
    const cargando = ref(false);
    const error = ref('');
    const busqueda = ref('');
    const filtro = ref('todos');
    const procesando = ref(false);
    const errorAccion = ref('');
    const exito = ref(null);

    const usuariosFiltrados = computed(() => {
        const texto = busqueda.value.trim().toLowerCase();

        return usuarios.value.filter((usuario) => {
            const coincideBusqueda =
                texto === '' ||
                [usuario.name, usuario.email, usuario.dni].some((campo) => (campo ?? '').toLowerCase().includes(texto));
            const coincideFiltro =
                filtro.value === 'todos' ||
                (filtro.value === 'administradores' && usuario.rol === 'admin') ||
                (filtro.value === 'suspendidos' && !usuario.is_validado) ||
                (filtro.value === 'reportados' && usuario.reportes_pendientes > 0) ||
                (filtro.value === 'dni_pendiente' && dniEnRevision(usuario));
            return coincideBusqueda && coincideFiltro;
        });
    });

    async function consultarUsuarios() {
        error.value = '';

        const { data, error: errorConsulta } = await listarUsuarios();

        if (errorConsulta) {
            console.error(errorConsulta);
            error.value = 'No pudimos cargar las cuentas. Intentá de nuevo en unos minutos.';
            usuarios.value = [];
        } else {
            usuarios.value = data;
        }
    }

    async function cargarUsuarios() {
        cargando.value = true;
        await consultarUsuarios();
        cargando.value = false;
    }

    async function ejecutar(accion, textoExito) {
        errorAccion.value = '';
        exito.value = null;
        procesando.value = true;

        const resultado = await accion();

        if (!resultado.ok) {
            errorAccion.value = resultado.error;
            // Un rechazo por regla de negocio puede deberse a datos viejos: se vuelve a consultar.
            await consultarUsuarios();
            procesando.value = false;
            return false;
        }

        await consultarUsuarios();
        exito.value = textoExito;
        procesando.value = false;
        return true;
    }

    function suspender(usuario) {
        return ejecutar(() => cambiarSuspension(usuario.id, true), {
            titulo: 'Cuenta suspendida',
            detalle: `${usuario.name} ya no puede donar, solicitar ni escribir en los chats.`,
        });
    }

    function reactivar(usuario) {
        return ejecutar(() => cambiarSuspension(usuario.id, false), {
            titulo: 'Cuenta reactivada',
            detalle: `${usuario.name} puede volver a usar ecofarma con normalidad.`,
        });
    }

    function darAdministrador(usuario) {
        return ejecutar(() => cambiarRol(usuario.id, 'admin'), {
            titulo: 'Administrador agregado',
            detalle: `${usuario.name} ahora puede entrar al panel de administración.`,
        });
    }

    function quitarAdministrador(usuario) {
        return ejecutar(() => cambiarRol(usuario.id, 'user'), {
            titulo: 'Rol quitado',
            detalle: `${usuario.name} ya no es administrador.`,
        });
    }

    function eliminar(usuario) {
        return ejecutar(() => eliminarCuenta(usuario.id), {
            titulo: 'Cuenta eliminada',
            detalle: `La cuenta de ${usuario.name} y todos sus datos se borraron.`,
        });
    }

    async function cargarReportes(usuario) {
        const { data, error: errorConsulta } = await listarReportesUsuario(usuario.id);
        if (errorConsulta) {
            console.error(errorConsulta);
            return { reportes: [], error: 'No pudimos cargar los reportes de esta cuenta.' };
        }
        return { reportes: data, error: '' };
    }

    function aceptarReporte(usuario, reporte, motivo) {
        return ejecutar(() => resolverReporte(reporte.id, true, motivo), {
            titulo: 'Cuenta suspendida por 7 días',
            detalle: `Le avisamos a ${usuario.name} el motivo de la suspensión y cancelamos el intercambio de ese chat. La cuenta se reactiva sola al terminar el plazo.`,
        });
    }

    function descartarReporte(usuario, reporte) {
        return ejecutar(() => resolverReporte(reporte.id, false, ''), {
            titulo: 'Reporte descartado',
            detalle: `La cuenta de ${usuario.name} sigue igual.`,
        });
    }

    function aprobarDni(usuario) {
        return ejecutar(() => resolverVerificacionDni(usuario.id, true), {
            titulo: 'DNI aprobado',
            detalle: `${usuario.name} ya puede donar y solicitar medicamentos.`,
        });
    }

    function rechazarDni(usuario) {
        return ejecutar(() => resolverVerificacionDni(usuario.id, false), {
            titulo: 'DNI rechazado',
            detalle: `${usuario.name} va a tener que subir las fotos de nuevo.`,
        });
    }

    return {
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
        cargarReportes,
        aceptarReporte,
        descartarReporte,
    };
}
