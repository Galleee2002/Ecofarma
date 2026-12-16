# Guía de estudio: Vue y Supabase en Ecofarma

Funcionalidades de Vue y Supabase que usa Ecofarma. Cada tema: una frase y un ejemplo.

---

## Índice

**Parte I: Vue**

1. [Anatomía de un componente](#anatomia-de-un-componente)
2. [Directivas de template](#directivas-de-template)
3. [Cómo se pasan datos entre componentes](#como-se-pasan-datos-entre-componentes)
4. [Slots](#slots)
5. [Datos que reaccionan solos](#datos-que-reaccionan-solos)
6. [Ciclo de vida](#ciclo-de-vida)
7. [Esperar al momento justo](#esperar-al-momento-justo)
8. [Referencias al DOM (template refs)](#referencias-al-dom-template-refs)
9. [Componentes integrados de Vue](#componentes-integrados-de-vue)
10. [Composables del proyecto](#composables-del-proyecto)
11. [Navegación con vue-router](#navegacion-con-vue-router)
12. [Accesibilidad en los componentes](#accesibilidad-en-los-componentes)
13. [Avisos (warning)](#avisos-warning)

**Parte II: Supabase**

14. [Cómo está organizado el backend](#como-esta-organizado-el-backend)
15. [El cliente y sus claves](#el-cliente-y-sus-claves)
16. [Autenticación (Auth)](#autenticacion-auth)
17. [Consultas a la base de datos](#consultas-a-la-base-de-datos)
18. [Funciones RPC](#funciones-rpc)
19. [Base de datos: tablas, triggers y funciones](#base-de-datos-tablas-triggers-y-funciones)
20. [Seguridad por filas (RLS) y permisos](#seguridad-por-filas-rls-y-permisos)
21. [Storage (archivos)](#storage-archivos)
22. [Realtime (chat y notificaciones en vivo)](#realtime-chat-y-notificaciones-en-vivo)
23. [Edge Functions](#edge-functions)
24. [Configuración y entorno local](#configuracion-y-entorno-local)

---

# Parte I: Vue

## Anatomía de un componente

Un archivo `.vue` junta lógica, estructura y estilos; lo declarado en `<script setup>` queda disponible en el template.

```vue
<script setup>
const mensaje = 'Hola';
</script>

<template>
    <p>{{ mensaje }}</p>
</template>

<style scoped>
p { color: green; }
</style>
```

---

## Directivas de template

### v-if, v-else-if y v-else

Muestran u ocultan un elemento quitándolo del DOM según una condición.

```vue
<p v-if="cargando">Cargando...</p>
<p v-else-if="error">Algo salió mal</p>
<p v-else>Listo</p>
```

### v-for y :key

Repiten un elemento por cada ítem de una lista; `:key` identifica cada uno.

```vue
<ol>
    <li v-for="medicamento in medicamentos" :key="medicamento.id">
        {{ medicamento.nombre_comercial }}
    </li>
</ol>
```

### v-show

Ocultan un elemento con `display: none` sin quitarlo del DOM.

```vue
<div v-show="abierto">Contenido del desplegable</div>
```

### v-model

Conectan de ida y vuelta un valor con un campo de formulario.

```vue
<input v-model="email" type="email" />
```

### v-bind y :

Pasan un valor de JavaScript a un atributo, clase o estilo (`:` es el atajo).

```vue
<img :src="foto" :alt="nombre" />
<button :disabled="enviando">Enviar</button>
```

### v-on y @

Escuchan un evento y ejecutan código (`@` es el atajo).

```vue
<button @click="contador++">Sumar</button>
<form @submit.prevent="enviar">...</form>
```

#### .prevent

Evita el comportamiento por defecto del navegador (por ejemplo, recargar el formulario).

```vue
<form @submit.prevent="enviar">...</form>
```

#### .stop

Evita que el evento suba a los elementos padres.

```vue
<button @click.stop="cerrar">Cerrar</button>
```

#### .esc

Filtra la tecla Escape.

```vue
<div @keydown.esc="cerrarMenu">...</div>
```

#### .passive

Indica que el listener no va a cancelar el scroll.

```vue
<div @touchmove.passive="alDeslizar">...</div>
```

#### .capture

Escucha el evento en la fase de captura, antes que los hijos.

```vue
<form @click.capture="bloquearSiInvalido">...</form>
```

---

## Cómo se pasan datos entre componentes

### defineProps

Declaran qué datos recibe un componente desde el padre.

```vue
<script setup>
const props = defineProps({
    titulo: String,
    obligatorio: { type: String, required: true },
});
</script>

<template>
    <p>{{ props.titulo }}</p>
</template>
```

### defineEmits

Declaran qué avisos puede mandar un componente a su padre.

```vue
<script setup>
const emit = defineEmits(['close']);
</script>

<template>
    <button @click="emit('close')">Cerrar</button>
</template>
```

### defineOptions

Agregan opciones al componente, como su `name` o `inheritAttrs`.

```vue
<script setup>
defineOptions({
    name: 'DonarView',
    inheritAttrs: false,
});
</script>
```

### $attrs, useAttrs y useSlots

Acceden a atributos y slots que el padre pasó sin declararlos como props.

```vue
<script setup>
defineOptions({ inheritAttrs: false });
</script>

<template>
    <input v-bind="$attrs" />
</template>
```

### provide e inject

Comparten un valor con cualquier descendiente sin pasarlo por cada nivel.

```js
// App.vue
provide(CLAVE_MODAL_EXITO, { mostrar });

// Página hija
const modalExito = inject(CLAVE_MODAL_EXITO);
modalExito.mostrar('Donación enviada');
```

---

## Slots

Un slot es un hueco que el padre rellena con contenido propio.

### Slot por defecto

Recibe el contenido entre las etiquetas del componente.

```vue
<!-- Hijo -->
<button><slot /></button>

<!-- Padre -->
<BaseButton>Guardar</BaseButton>
```

### Slot con fallback

Muestra un texto de respaldo si el padre no pasa contenido.

```vue
<slot>Sin etiqueta</slot>
```

### Slot nombrado

Usa un nombre para varios huecos distintos.

```vue
<!-- Hijo -->
<slot name="header" />

<!-- Padre -->
<template #header>
    <h2>Título</h2>
</template>
```

### Slot con scope

Pasa datos del hijo al contenido que el padre inserta.

```vue
<!-- Hijo -->
<slot name="acciones" :cerrar="cerrar" />

<!-- Padre -->
<template #acciones="{ cerrar }">
    <BaseButton @click="cerrar">Entendido</BaseButton>
</template>
```

---

## Datos que reaccionan solos

### ref y reactive

Crean valores que Vue vigila; cuando cambian, la pantalla se actualiza.

```js
import { ref, reactive } from 'vue';

const cantidad = ref(0);
cantidad.value++;

const imagenesRotas = reactive({});
imagenesRotas['abc'] = true;
```

### computed

Calculan un valor a partir de otros datos y se recalculan cuando esos datos cambian.

```js
import { ref, computed } from 'vue';

const precio = ref(100);
const precioConIva = computed(() => precio.value * 1.21);
```

### watch

Observan un valor y ejecutan una acción cada vez que cambia.

```js
import { ref, watch } from 'vue';

const cantidad = ref(0);

watch(cantidad, (nuevo, viejo) => {
    console.log(`Cambió de ${viejo} a ${nuevo}`);
});
```

### Estado compartido fuera de un componente

Variables a nivel de módulo que todos los importadores comparten.

```js
// useAuth.js
const sesion = ref(null);

export default function useAuth() {
    return { sesion };
}
```

---

## Ciclo de vida

### onMounted

Corren cuando el componente ya está en el DOM.

```js
import { onMounted } from 'vue';

onMounted(() => {
    cargarMedicamentos();
});
```

### onBeforeUnmount

Corren justo antes de destruir el componente, para cancelar o limpiar.

```js
import { onBeforeUnmount } from 'vue';

onBeforeUnmount(() => {
    URL.revokeObjectURL(previewUrl);
});
```

### onUnmounted

Corren después de destruir el componente, para quitar suscripciones.

```js
import { onUnmounted } from 'vue';

onUnmounted(() => {
    cancelarSuscripcion();
});
```

### onActivated

Corren cada vez que un componente guardado por `KeepAlive` vuelve a mostrarse (ahí `onMounted` no se repite).

```js
import { onActivated } from 'vue';

onActivated(async () => {
    await esperarPerfil();
    if (necesitaFotosDni(perfil.value)) {
        paso.value = 4;
    }
});
```

---

## Esperar al momento justo

### nextTick

Esperan a que Vue termine de dibujar los cambios y después ejecutan el código.

```js
import { nextTick } from 'vue';

mensajes.value.push(nuevo);
await nextTick();
hilo.value.scrollTop = hilo.value.scrollHeight;
```

### queueMicrotask

Programan una tarea para apenas termine el código actual, antes de que el navegador dibuje.

```js
console.log('1');
queueMicrotask(() => console.log('3'));
console.log('2');
// imprime: 1, 2, 3
```

### new Promise

Representan un valor que llegará más tarde; `await` espera a que se resuelva.

```js
const listo = new Promise((resolver) => {
    setTimeout(() => resolver('datos cargados'), 1000);
});

const resultado = await listo;
```

---

## Referencias al DOM (template refs)

Obtienen el elemento real del DOM (o el componente) desde el script.

```vue
<template>
    <div ref="hilo">...</div>
</template>

<script setup>
import { ref } from 'vue';

const hilo = ref(null);
</script>
```

---

## Componentes integrados de Vue

### component :is

Dibujan un componente elegido en tiempo de ejecución.

```vue
<component :is="iconoActual" />
```

### KeepAlive

Guardan en memoria componentes ocultos para no perder su estado al cambiar de página.

```vue
<KeepAlive :include="['RegistroView', 'DonarView', 'MedicamentoDetalleView']">
    <component :is="Component" />
</KeepAlive>
```

### Transition y TransitionGroup

Animan la entrada y salida de un elemento o de una lista.

```vue
<Transition name="modal">
    <div v-if="abierto">...</div>
</Transition>
```

### Teleport

Dibujan el contenido en otro lugar del DOM sin cambiar su lugar en el código.

```vue
<Teleport to="body">
    <div class="modal">...</div>
</Teleport>
```

---

## Composables del proyecto

Un composable es una función `useAlgo()` que reúne estado y lógica reactiva reutilizable.

### useAuth

Manejan la sesión, el perfil y las promesas de espera globales.

```js
const { sesion, perfil, esperarSesionInicial } = useAuth();
```

### useToast

Muestran una cola de avisos temporales en pantalla.

```js
const { success, error, warning, info } = useToast();
success('Listo');
info('Te escribieron', { title: 'Mensaje nuevo' });
```

### useNotificaciones

Mantienen la lista de notificaciones del usuario y la suscripción en vivo, compartidas por toda la app.

```js
const { notificaciones, noLeidas, marcarLeida, marcarTodas } = useNotificaciones();
```

### useModalExito

Controlan el modal de éxito provisto desde `App.vue`.

```js
const modalExito = inject(CLAVE_MODAL_EXITO);
modalExito.mostrar('Donación enviada');
```

### useMedicamentos, useSolicitudes, useDonaciones, useVademecum, usePerfil, useMensajes

Cargan y modifican datos del dominio llamando a los servicios.

```js
const { medicamentos, cargando, cargarMedicamentos } = useMedicamentos();
```

### useModeracion, useGestionUsuarios, useGestionVademecum

Manejan las tres secciones del panel admin: donaciones, cuentas y vademécum.

```js
const { donacionesFiltradas, busqueda, filtroEstado, cargando, error } = useModeracion();
```

### useAportes

Manejan el monto de un aporte en dinero y mandan a la persona al checkout de Mercado Pago.

```js
const { opcion, otroMonto, monto, cargando, error, iniciar } = useAportes(montoInicial);
```

### useGeoref

Traen provincias y localidades; descartan la respuesta si ya hay un pedido más nuevo o se desmontó el componente.

```js
const { opcionesProvincia, opcionesLocalidad, cargarLocalidadesProvincia } = useGeoref();
```

### usePaginacion

Paginan una lista y vuelven a la página 1 cuando cambia el filtro (segundo argumento).

```js
const { pagina, total, visibles } = usePaginacion(listaFiltrada, busqueda);
```

---

## Navegación con vue-router

vue-router cambia la página según la dirección del navegador sin recargar la app.

### Rutas, name y params

Definen una página y sus parámetros dinámicos.

```js
{ path: '/medicamento/:id', name: 'medicamento-detalle', component: ... }

router.push({ name: 'medicamento-detalle', params: { id: 7 } });
```

### Lazy loading

Cargan el código de la página solo cuando alguien entra.

```js
{ path: '/catalogo', component: () => import('../pages/CatalogoView.vue') }
```

### meta

Etiquetan una ruta con datos que el guard lee.

```js
{ path: '/perfil', meta: { requiereSesion: true } }
```

### children

Anidan rutas bajo un layout padre con su propio `<RouterView>`.

```js
{
    path: '/admin',
    component: AdminLayout,
    children: [
        { path: 'donaciones', name: 'admin-donaciones', component: ... },
    ],
}
```

### Guard global: router.beforeEach

Ejecutan una función antes de cada navegación para dejar pasar o redirigir.

```js
router.beforeEach(async (to) => {
    await esperarSesionInicial();
    if (to.meta.requiereSesion && sesion.value === null) {
        return { name: 'login', query: { redirect: to.fullPath } };
    }
});
```

### useRoute

Leen la ruta actual (params, query, name).

```js
const route = useRoute();
const id = route.params.id;
```

### useRouter

Navegan desde el script.

```js
const router = useRouter();
router.push({ name: 'catalogo' });
```

### RouterLink

Crean un enlace de navegación en el template.

```vue
<RouterLink :to="{ name: 'medicamento-detalle', params: { id } }">
    Ver detalle
</RouterLink>
```

### scrollBehavior

Deciden dónde queda el scroll después de navegar.

```js
createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition;
        if (to.hash) return { el: to.hash, top: 32 };
        return { top: 0 };
    },
});
```

### route.query.redirect

Recuerdan a dónde ir después del login.

```js
const destino = route.query.redirect;
if (typeof destino === 'string' && destino.startsWith('/')) {
    router.push(destino);
}
```

---

## Accesibilidad en los componentes

Hacen la app usable con teclado y lectores de pantalla mediante `role`, `aria-*` y elementos nativos.

```vue
<dialog ref="nodoDialogo" :role="rolDialogo" aria-labelledby="titulo-modal">
    <h2 id="titulo-modal">Confirmar</h2>
</dialog>
```

### useId

Generan un `id` único por instancia, para unir un `label` o un `aria-*` con su elemento sin que se repita.

```vue
<script setup>
import { useId } from 'vue';

const id = useId();
</script>

<template>
    <label :for="id">Email</label>
    <input :id="id" type="email" />
</template>
```

---

## Avisos (warning)

Avisan algo que podría estar mal sin frenar la aplicación.

```js
console.warn(`Falta la variable de entorno ${nombre}`);
```

---

# Parte II: Supabase

## Cómo está organizado el backend

El componente llama al composable, el composable al servicio, y solo el servicio habla con Supabase.

```js
// página
const { cargarMedicamentos } = useMedicamentos();

// composable → servicio
const { data, error } = await listarMedicamentos();

// servicio
const { data, error } = await supabase.from('medicamentos').select('*');
```

---

## El cliente y sus claves

El cliente abre la conexión con Supabase una sola vez usando la URL y la clave pública.

```js
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

---

## Autenticación (Auth)

Supabase Auth maneja registro, login y sesión; con sesión, cada pedido lleva un token.

### Registro: signUp

Crean un usuario con email, contraseña y metadatos.

```js
await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, dni, telefono, provincia } },
});
```

### Login: signInWithPassword

Inician sesión con email y contraseña.

```js
await supabase.auth.signInWithPassword({ email, password });
```

### Logout: signOut

Cierran la sesión actual.

```js
await supabase.auth.signOut();
```

### onAuthStateChange

Avisan cada vez que cambia la sesión.

```js
supabase.auth.onAuthStateChange((evento, sesion) => {
    if (evento === 'INITIAL_SESSION') {
        // la sesión inicial ya se conoce
    }
});
```

### JWT y bearer token

Identifican al usuario en el encabezado `Authorization`.

```js
const token = req.headers.get('Authorization')?.replace('Bearer ', '');
const { data: { user } } = await supabase.auth.getUser(token);
```

---

## Consultas a la base de datos

`supabase.from('tabla')` arma una consulta encadenando métodos y siempre devuelve `{ data, error }`.

### select

Leen columnas de una tabla.

```js
const { data, error } = await supabase
    .from('medicamentos')
    .select('id, nombre_comercial')
    .eq('estado', 'disponible');
```

### select con relaciones

Traen datos de otra tabla en la misma consulta.

```js
await supabase
    .from('solicitudes')
    .select('*, medicamentos(nombre_comercial, principio_activo)');
```

### insert

Agregan filas.

```js
await supabase.from('solicitud_mensajes').insert({ solicitud_id, user_id, mensaje }).select().single();
```

### update

Modifican filas.

```js
await supabase.from('profiles').update({ telefono }).eq('id', userId);
```

### delete

Borran filas; con `.select()` devuelven las borradas, así se sabe si realmente se borró algo.

```js
const { data: filas } = await supabase
    .from('medicamentos_habilitados')
    .delete()
    .eq('id', id)
    .select('id');
```

### eq, in, gte, order

Filtran y ordenan resultados.

```js
await supabase
    .from('medicamentos')
    .select('*')
    .eq('estado', 'disponible')
    .in('user_id', ids)
    .gte('fecha_vencimiento', hoy)
    .order('created_at', { ascending: false });
```

### single

Esperan exactamente una fila; 0 o más de 1 dan error.

```js
await supabase.from('profiles').select('*').eq('id', userId).single();
```

### maybeSingle

Aceptan 0 o 1 fila; si no hay ninguna, `data` es `null`.

```js
await supabase.from('medicamentos').select('*').eq('id', id).maybeSingle();
```

### limit

Traen como máximo `n` filas.

```js
await supabase.from('medicamentos_habilitados').select('*').limit(1);
```

---

## Funciones RPC

Llaman a una función SQL desde el cliente con `supabase.rpc`.

```js
const { data, error } = await supabase.rpc('obtener_codigo_confirmacion', {
    p_solicitud_id: solicitudId,
});
```

### participantes_solicitud

Devuelven id y nombre del donante y del receptor.

```js
await supabase.rpc('participantes_solicitud', { p_solicitud_id: id });
```

### obtener_codigo_confirmacion

Devuelven el código de 6 dígitos solo al receptor.

```js
await supabase.rpc('obtener_codigo_confirmacion', { p_solicitud_id: id });
```

### eliminar_donacion

Borran la donación (y solicitudes canceladas) y devuelven las URLs de las fotos.

```js
await supabase.rpc('eliminar_donacion', { p_medicamento_id: id });
```

### aprobar_donacion y rechazar_donacion

Resuelven una donación desde el panel; solo las puede ejecutar un admin.

```js
await supabase.rpc('aprobar_donacion', { p_medicamento_id: id, p_habilitado_id: habilitadoId });
await supabase.rpc('rechazar_donacion', { p_medicamento_id: id, p_motivo: motivo });
```

### listar_usuarios, cambiar_suspension_usuario y cambiar_rol_usuario

Listan y administran cuentas desde el panel; también exigen ser admin.

```js
await supabase.rpc('listar_usuarios');
await supabase.rpc('cambiar_suspension_usuario', { p_usuario_id: id, p_suspendido: true });
await supabase.rpc('cambiar_rol_usuario', { p_usuario_id: id, p_rol: 'admin' });
```

### enviar_verificacion_dni y resolver_verificacion_dni

La primera registra las fotos del DNI que subió el usuario; la segunda es la aprobación o el rechazo del admin.

```js
await supabase.rpc('enviar_verificacion_dni', { p_frente: rutaFrente, p_dorso: rutaDorso });
await supabase.rpc('resolver_verificacion_dni', { p_usuario_id: id, p_aprobado: true });
```

---

## Base de datos: tablas, triggers y funciones

### Tablas principales

Guardan perfiles, vademécum, donaciones, solicitudes, mensajes del chat, notificaciones y aportes en dinero.

```sql
create table public.medicamentos (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.profiles(id),
    estado varchar not null
);
```

### PRIMARY KEY y FOREIGN KEY

Identifican cada fila y obligan a que el valor exista en otra tabla.

```sql
user_id uuid references public.profiles(id) on delete cascade
```

### UNIQUE, CHECK, NOT NULL y DEFAULT

Restringen valores repetidos, condiciones, obligatoriedad y valores por defecto.

```sql
dni varchar unique not null,
estado varchar check (estado in ('disponible', 'reservado', 'entregado')),
rol varchar default 'user'
```

### Índices

Aceleran búsquedas sobre columnas usadas en filtros.

```sql
create index medicamentos_busqueda_idx
    on public.medicamentos (nombre_comercial, principio_activo, estado);
```

### Triggers

Ejecutan código SQL al insertar, actualizar o borrar una fila.

```sql
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
```

### Funciones de base de datos (plpgsql)

Corren lógica dentro de Postgres; con `security definer` usan los permisos del creador.

```sql
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and rol = 'admin'
    );
$$;
```

### Máquinas de estado

Limitan los cambios de `estado` según reglas de negocio.

```
medicamentos: pendiente_revision → disponible → reservado → entregado
              pendiente_revision | disponible → rechazado
              reservado → disponible (si se cancela la solicitud)

solicitudes:  pendiente_coordinacion → en_camino → completado
              pendiente_coordinacion | en_camino → cancelado

dni_estado:   pendiente → aprobado | rechazado
              rechazado → pendiente (al volver a subir las fotos)

aportes:      iniciado → pendiente | aprobado | rechazado
              aprobado → devuelto
```

---

## Seguridad por filas (RLS) y permisos

RLS decide, fila por fila, qué puede leer o escribir cada usuario.

### using y with check

`using` filtra lecturas; `with check` valida escrituras.

```sql
create policy "Catálogo público" on public.medicamentos
    for select to anon, authenticated
    using (estado = 'disponible' and fecha_vencimiento >= current_date);
```

### auth.uid()

Devuelven el id del usuario del token JWT.

```sql
using (id = (select auth.uid()))
```

### Helpers security definer

Evitan bucles entre políticas que se consultan entre sí.

```sql
create policy "Participantes ven mensajes" on public.solicitud_mensajes
    for select to authenticated
    using (public.es_participante(solicitud_id));
```

### Grants

Dan o quitan permisos de tabla o de columna, aparte de RLS.

```sql
revoke update on public.profiles from anon, authenticated;
grant update (telefono, direccion, localidad) on public.profiles to authenticated;
```

---

## Storage (archivos)

Guardan archivos en buckets públicos o privados.

### Bucket público (fotos-envases)

Exponen las fotos de envases con URL pública.

```js
const { data } = await supabase.storage
    .from('fotos-envases')
    .upload(`${userId}/${uuid}.jpg`, archivo);
```

### Bucket privado (recetas-medicas)

Guardan recetas que no se abren con la URL pública.

```js
await supabase.storage
    .from('recetas-medicas')
    .upload(`${userId}/${uuid}.jpg`, archivo);
```

### Bucket privado (dni-verificacion)

Guarda el frente y el dorso del DNI; los ve su dueño y los admins.

```js
await supabase.storage
    .from('dni-verificacion')
    .upload(`${userId}/${uuid}.jpg`, archivo);
```

### getPublicUrl

Devuelven la URL pública de un archivo.

```js
const { data } = supabase.storage.from('fotos-envases').getPublicUrl(ruta);
```

### createSignedUrl

Devuelven una URL temporal para ver un archivo de un bucket privado.

```js
const { data } = await supabase.storage
    .from('dni-verificacion')
    .createSignedUrl(ruta, 300); // vence en 300 segundos
```

### remove

Borran archivos del bucket.

```js
await supabase.storage.from('fotos-envases').remove([ruta]);
```

### Políticas de Storage

Restringen subidas a la carpeta del propio usuario.

```sql
create policy "Dueño sube su foto" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'fotos-envases'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );
```

---

## Realtime (chat y notificaciones en vivo)

Avisan al navegador cuando cambia una fila, sin recargar. Hay dos canales: `solicitud:{id}:mensajes` para el chat y `usuario:{id}:notificaciones` para las notificaciones.

```js
const canal = supabase
    .channel(`solicitud:${solicitudId}:mensajes`)
    .on(
        'postgres_changes',
        {
            event: 'INSERT',
            schema: 'public',
            table: 'solicitud_mensajes',
            filter: `solicitud_id=eq.${solicitudId}`,
        },
        (payload) => onNuevoMensaje(payload.new),
    )
    .subscribe();

return () => supabase.removeChannel(canal);
```

### Publicación Realtime

Habilitan la tabla en la publicación de cambios.

```sql
alter publication supabase_realtime add table public.solicitud_mensajes;
alter publication supabase_realtime add table public.notificaciones;
```

### Notificaciones generadas por triggers

El cliente nunca inserta notificaciones: las crea la base cuando pasa algo, y Realtime se las entrega a su destinatario.

```sql
create trigger solicitudes_notificar_nueva
    after insert on public.solicitudes
    for each row execute function public.notificar_nueva_solicitud();
```

---

## Edge Functions

Corren lógica de negocio en el servidor de Supabase (Deno) con `service_role`.

### Estructura

Atienden HTTP con `Deno.serve`, validan y escriben.

```js
Deno.serve(async function (req) {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }
    // autenticar, validar, escribir, responder
});
```

### CORS y preflight

Permiten pedidos del navegador desde otro origen.

```js
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
```

### Autenticación manual

Validan el bearer token dentro de la función (`verify_jwt = false`).

```js
const token = req.headers.get('Authorization')?.replace('Bearer ', '');
const { data: { user }, error } = await supabase.auth.getUser(token);
if (error || !user) return responder({ error: 'No autorizado' }, 401);
```

### Secretos

Se leen con `Deno.env.get`; en local salen de `supabase/functions/.env` y nunca llevan el prefijo `VITE_`.

```js
const token = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
```

### Código compartido (_shared)

Lo que usan varias funciones vive en `supabase/functions/_shared/` y se importa con ruta relativa.

```js
import { corsHeaders, responder } from '../_shared/mercadopago.js';
```

### Borrar un usuario: auth.admin

Con `service_role`, `eliminar-cuenta` borra la cuenta de Auth después de comprobar que quien llama es admin.

```js
await supabase.auth.admin.deleteUser(usuarioId);
```

### Aportes con Mercado Pago

`crear-aporte` arma el checkout, `verificar-aporte` confirma el pago cuando la persona vuelve y `webhook-mercadopago` recibe los avisos de Mercado Pago; ninguna confía en el estado que diga el navegador.

```js
const { data } = await supabase.functions.invoke('crear-aporte', {
    body: { monto: 5000 },
});

window.location.assign(data.url_pago);
```

### Webhooks y firma HMAC

A un webhook lo llama otro servidor, sin sesión de usuario: en vez de un bearer token se valida la firma `x-signature` con una clave secreta.

```js
const firmado = await firmaValida(req, dataId, Deno.env.get('MP_WEBHOOK_SECRET') ?? '');
if (!firmado) return responder({ error: 'Firma no válida.' }, 401);
```

### Códigos HTTP

Comunican el resultado: 200/201 ok, 400 inválido, 401/403 auth, 404 no existe, 409 conflicto, 500 error.

```js
return new Response(JSON.stringify({ error: 'Ya fue solicitado' }), {
    status: 409,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
```

### Concurrencia optimista

Actualizan solo si el estado anterior sigue siendo el esperado.

```js
const { data } = await supabase
    .from('medicamentos')
    .update({ estado: 'reservado' })
    .eq('id', medicamentoId)
    .eq('estado', 'disponible')
    .select('id')
    .maybeSingle();

if (!data) {
    return responder({ error: 'Ya fue solicitado por otra persona' }, 409);
}
```

### Compensación manual

Revierten el primer paso si falla el segundo.

```js
if (errorInsert) {
    await supabase
        .from('medicamentos')
        .update({ estado: 'disponible' })
        .eq('id', medicamentoId);
}
```

### Invocar desde el cliente

Llaman a la función con `functions.invoke`.

```js
const { data, error } = await supabase.functions.invoke('crear-solicitud', {
    body: { medicamento_id, receta_medica_url },
});
```

---

## Configuración y entorno local

Supabase CLI corre el stack local: base, Auth, Storage y funciones.

```bash
pnpm exec supabase start
pnpm exec supabase db reset
pnpm exec supabase functions serve
pnpm exec supabase functions deploy <nombre>
```
