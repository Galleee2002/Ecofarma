import { computed, ref } from 'vue';
import { cambiarRol, cambiarSuspension, listarUsuarios } from '../services/usuarios.js';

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
                (filtro.value === 'suspendidos' && !usuario.is_validado);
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
    };
}
