import { createRouter, createWebHistory } from 'vue-router';
import useAuth from '../composables/useAuth.js';
import { necesitaFotosDni } from '../services/verificacionDni.js';

const routes = [
    {
        path: '/',
        name: 'home',
        component: () => import('../pages/HomeView.vue'),
    },
    {
        path: '/recibir',
        name: 'recibir',
        component: () => import('../pages/CatalogoView.vue'),
    },
    {
        path: '/catalogo',
        name: 'catalogo',
        component: () => import('../pages/CatalogoView.vue'),
    },
    {
        path: '/medicamento/:id',
        name: 'medicamento-detalle',
        component: () => import('../pages/MedicamentoDetalleView.vue'),
    },
    {
        path: '/medicamento/:id/solicitar',
        name: 'medicamento-solicitar',
        component: () => import('../pages/SolicitarMedicamentoView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/login',
        name: 'login',
        component: () => import('../pages/LoginView.vue'),
        meta: { soloInvitados: true },
    },
    {
        path: '/registro',
        name: 'registro',
        component: () => import('../pages/RegistroView.vue'),
        meta: { soloInvitados: true },
    },
    {
        path: '/olvide-contrasena',
        name: 'olvide-contrasena',
        component: () => import('../pages/OlvideContrasenaView.vue'),
        meta: { soloInvitados: true },
    },
    {
        // Sin soloInvitados: el enlace del mail crea una sesión y el guard la mandaría al catálogo.
        path: '/restablecer-contrasena',
        name: 'restablecer-contrasena',
        component: () => import('../pages/RestablecerContrasenaView.vue'),
    },
    {
        path: '/terminos',
        name: 'terminos',
        component: () => import('../pages/TerminosView.vue'),
    },
    {
        path: '/declaracion-jurada',
        name: 'declaracion-jurada',
        component: () => import('../pages/DeclaracionJuradaView.vue'),
    },
    {
        path: '/perfil',
        name: 'perfil',
        component: () => import('../pages/PerfilView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/perfil/datos',
        name: 'perfil-datos',
        component: () => import('../pages/PerfilDatosView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/perfil/donaciones',
        name: 'perfil-donaciones',
        component: () => import('../pages/PerfilDonacionesView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/perfil/solicitudes',
        name: 'perfil-solicitudes',
        component: () => import('../pages/PerfilSolicitudesView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/notificaciones',
        name: 'notificaciones',
        component: () => import('../pages/NotificacionesView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/adheridos',
        name: 'adheridos',
        component: () => import('../pages/AdheridosView.vue'),
    },
    {
        path: '/aporte/resultado',
        name: 'aporte-resultado',
        component: () => import('../pages/AporteResultadoView.vue'),
    },
    {
        path: '/donar',
        name: 'donar',
        component: () => import('../pages/DonarView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/solicitud/:solicitudId/chat',
        name: 'chat-solicitud',
        component: () => import('../pages/ChatView.vue'),
        meta: { requiereSesion: true },
    },
    {
        path: '/admin',
        component: () => import('../pages/AdminLayout.vue'),
        meta: { requiereSesion: true, requiereAdmin: true },
        children: [
            {
                path: '',
                redirect: { name: 'admin-donaciones' },
            },
            {
                path: 'donaciones',
                name: 'admin-donaciones',
                component: () => import('../pages/AdminDonacionesView.vue'),
                meta: { seccion: 'admin-donaciones' },
            },
            {
                path: 'donaciones/:id',
                name: 'admin-donacion-detalle',
                component: () => import('../pages/AdminDonacionDetalleView.vue'),
                meta: { seccion: 'admin-donaciones' },
            },
            {
                path: 'vademecum',
                name: 'admin-vademecum',
                component: () => import('../pages/AdminVademecumView.vue'),
                meta: { seccion: 'admin-vademecum' },
            },
            {
                path: 'usuarios',
                name: 'admin-usuarios',
                component: () => import('../pages/AdminUsuariosView.vue'),
                meta: { seccion: 'admin-usuarios' },
            },
        ],
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) {
            return savedPosition;
        }
        if (to.hash) {
            return { el: to.hash, top: 32 };
        }
        return { top: 0 };
    },
});

router.beforeEach(async (to) => {
    const { sesion, perfil, errorPerfil, esperarSesionInicial, esperarPerfil, mostrarAviso } = useAuth();
    await esperarSesionInicial();

    if (to.meta.requiereSesion && sesion.value === null) {
        return { name: 'login', query: { redirect: to.fullPath } };
    }

    if (sesion.value !== null && (to.meta.requiereSesion || to.meta.soloInvitados)) {
        await esperarPerfil();

        if (necesitaFotosDni(perfil.value)) {
            if (to.name === 'registro') {
                return;
            }
            return { name: 'registro' };
        }
    }

    if (to.meta.soloInvitados && sesion.value !== null) {
        return { name: 'catalogo' };
    }

    if (to.meta.requiereAdmin) {
        await esperarPerfil();

        if (errorPerfil.value !== '') {
            return { name: 'catalogo' };
        }

        if (perfil.value === null || perfil.value.rol !== 'admin') {
            mostrarAviso('Esta sección es solo para administradores.', 'advertencia');
            return { name: 'catalogo' };
        }
    }
});

export default router;
