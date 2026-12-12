# Implementación de notificaciones in-app en Ecofarma

*Documento de estudio. Proyecto Ecofarma MVP (Vue 3 + Supabase).*

---

## 1. Resumen

Este documento describe cómo se agregó un sistema de **notificaciones in-app** a Ecofarma. El objetivo es que el usuario se entere en el momento de estas situaciones:

1. Alguien pidió un medicamento que donó.
2. Le llegó un mensaje en el chat de una solicitud.
3. Se canceló una solicitud en la que participa.
4. Se confirmó la entrega de un medicamento que pidió, o de uno que donó.
5. Un administrador aprobó o rechazó una donación suya.
6. Cambió el estado de la verificación de su DNI, o recibimos las fotos.
7. Actualizó su perfil o acaba de crear su cuenta.

Los avisos 1 a 4 nacen de una solicitud y abren su chat. Los 5 a 7 son **avisos de cuenta**: no tienen solicitud y abren la pantalla donde se resuelven (ver `rutasNotificacion`).

La solución tiene tres partes. La **base de datos** genera las notificaciones con *triggers*. **Supabase Realtime** las envía en vivo al navegador. El **frontend en Vue** las muestra como un *toast* (aviso flotante), como un contador sobre una campanita en Inicio y como una lista en la página `/notificaciones`.

---

## 2. Problema y objetivos

**Problema.** Antes de este cambio el usuario solo se enteraba de una novedad si entraba a mirar "Mis donaciones", "Mis solicitudes" o el chat. Un donante podía tener un pedido esperando durante días sin saberlo.

**Objetivos.**

- Avisar a la persona correcta en cada evento, y **solo a ella**.
- Que el aviso llegue en tiempo real, sin recargar la página.
- Guardar un historial que se pueda marcar como leído.
- Respetar la arquitectura del proyecto: `services → composables → páginas/componentes`.
- Mantener la implementación simple y fácil de explicar.

---

## 3. Decisión de diseño: in-app vs. Web Push

Se evaluaron dos alternativas:

| | In-app (elegida) | Web Push |
|---|---|---|
| ¿Llega con la app cerrada? | No | Sí |
| Piezas necesarias | Tabla + triggers + Realtime | Service worker, claves VAPID, edge function que envía el push, permiso del navegador |
| Complejidad | Baja | Alta |
| Reutiliza lo existente | Sí (el chat ya usaba Realtime) | Poco |

Se eligió **in-app** porque cubre el caso principal (el usuario está usando la app) con piezas que el proyecto ya conocía. Web Push queda como trabajo futuro (ver sección 11).

Otra decisión importante fue **quién crea la notificación**. Había tres candidatos:

- **El frontend:** descartado. El cliente podría crear notificaciones falsas para otros usuarios, y si el insert se hace por otro camino, el aviso no se genera.
- **Las edge functions:** posible, pero no todos los eventos pasan por ellas. Los mensajes del chat se insertan directo desde el cliente, protegidos con RLS.
- **La base de datos, con triggers:** elegida. Cualquier `INSERT` o `UPDATE` sobre las tablas genera el aviso, sin importar de dónde venga. El destinatario se calcula del lado del servidor, donde el usuario no puede manipularlo.

---

## 4. Arquitectura y flujo

```mermaid
sequenceDiagram
    participant R as Receptor (navegador)
    participant EF as Edge function crear-solicitud
    participant DB as Postgres
    participant RT as Supabase Realtime
    participant D as Donante (navegador)

    R->>EF: POST crear-solicitud
    EF->>DB: INSERT en solicitudes
    DB->>DB: trigger notificar_nueva_solicitud()
    DB->>DB: INSERT en notificaciones (user_id = donante)
    DB-->>RT: cambio publicado (supabase_realtime)
    RT-->>D: evento INSERT (filtrado por RLS)
    D->>D: useNotificaciones agrega a la lista
    D->>D: toast + contador en la campanita
```

El flujo de un mensaje de chat es igual, pero el insert lo hace directamente el cliente en `solicitud_mensajes`, y el trigger es `notificar_nuevo_mensaje()`.

---

## 5. Modelo de datos

Archivo: `supabase/migrations/20261210224537_notificaciones.sql`

```sql
create table public.notificaciones (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  solicitud_id uuid not null references public.solicitudes (id) on delete cascade,
  tipo varchar not null check (tipo in ('nueva_solicitud', 'nuevo_mensaje', 'solicitud_cancelada', 'entrega_confirmada')),
  mensaje text not null,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);
```

Qué guarda cada columna:

- **`user_id`**: el **destinatario** de la notificación, no quien la provocó.
- **`solicitud_id`**: cada aviso está ligado a una solicitud. Así la página sabe a qué chat llevar al usuario cuando hace clic.
- **`tipo`**: el `check` limita los valores posibles. Es la misma técnica que usan `medicamentos.estado` y `solicitudes.estado`.
- **`mensaje`**: el texto ya armado en el servidor (por ejemplo "Lucía pidió tu donación de Ibuprofeno."). El frontend no necesita hacer más consultas para mostrarlo.
- **`leida`**: empieza en `false`. El usuario la pone en `true`.
- **`on delete cascade`**: si se borra la solicitud (por `eliminar_donacion` o al eliminar una cuenta), sus notificaciones también se borran. Sin esto, esos borrados fallarían por la clave foránea.

> **Actualización.** La migración `20261212120000_avisos_cuenta_y_donaciones.sql` hizo `solicitud_id` **nullable** (los avisos de cuenta no tienen solicitud) y amplió el `check` de `tipo` a 12 valores. Para no perder la garantía original, un segundo `check` (`notificaciones_solicitud_requerida_check`) sigue exigiendo `solicitud_id` en los 5 tipos que nacen de una solicitud: el frontend arma el enlace al chat con ese dato.

Tipos agregados: `donacion_completada`, `donacion_aprobada`, `donacion_rechazada`, `perfil_actualizado`, `bienvenida`, `verificacion_pendiente`, `verificacion_aprobada`, `verificacion_rechazada`.

Se agregaron dos índices:

- `(user_id, created_at desc)`, porque la consulta principal es "las últimas notificaciones de este usuario".
- `solicitud_id`, para que el borrado en cascada y el "marcar leídas de una solicitud" sean rápidos.

Además se agregó una columna a `solicitudes`:

```sql
alter table public.solicitudes
  add column cancelada_por uuid references public.profiles (id) on delete set null;
```

Hace falta por un detalle técnico. La edge function `cancelar-solicitud` escribe con la clave **service role**, y por eso dentro del trigger `auth.uid()` vale `null`: el trigger no tiene forma de saber quién canceló. La edge function ahora guarda ese dato:

```js
.update({ estado: 'cancelado', cancelada_por: usuario.id })
```

---

## 6. Los triggers, explicados

Un **trigger** es una función que Postgres ejecuta sola cuando ocurre un evento sobre una tabla. Todos los de esta implementación son `after insert` o `after update` y se ejecutan `for each row`, o sea una vez por cada fila afectada.

### 6.1. Nueva solicitud → avisa al donante

```sql
create or replace function public.notificar_nueva_solicitud()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_donante_id uuid;
  v_medicamento varchar;
  v_receptor varchar;
begin
  select m.user_id, m.nombre_comercial
  into v_donante_id, v_medicamento
  from public.medicamentos m
  where m.id = new.medicamento_id;
  -- ...busca el nombre del receptor en profiles...
  insert into public.notificaciones (user_id, solicitud_id, tipo, mensaje)
  values (v_donante_id, new.id, 'nueva_solicitud',
          format('%s pidió tu donación de %s.', coalesce(v_receptor, 'Alguien'), v_medicamento));
  return new;
end;
$$;

create trigger solicitudes_notificar_nueva
  after insert on public.solicitudes
  for each row execute function public.notificar_nueva_solicitud();
```

Puntos clave:

- **`new`** es la fila recién insertada en `solicitudes`.
- La tabla `solicitudes` **no guarda al donante**. Se llega a él con el camino `solicitudes.medicamento_id → medicamentos.user_id`.
- **`format('%s ...', a, b)`** reemplaza cada `%s` por un valor. Es como un template literal de JavaScript.
- **`coalesce(x, 'Alguien')`** devuelve `'Alguien'` si `x` es `null`.
- **`security definer`** hace que la función se ejecute con los permisos de quien la creó, no del usuario. Es necesario porque el usuario no tiene permiso de `insert` en `notificaciones`.
- **`set search_path = ''`** obliga a escribir `public.tabla` y evita que alguien "pise" una tabla con otra del mismo nombre. Es una buena práctica de seguridad que ya usa todo el proyecto.

### 6.2. Mensaje nuevo → avisa a la otra parte

```sql
if new.user_id = v_receptor_id then
  v_destinatario_id := v_donante_id;
else
  v_destinatario_id := v_receptor_id;
end if;
```

`solicitud_mensajes.user_id` es **quien escribió**. Si escribió el receptor, se avisa al donante, y al revés. El texto incluye los primeros 80 caracteres del mensaje: `left(new.mensaje, 80)`.

### 6.3. Cambio de estado → entrega confirmada o cancelación

```sql
create trigger solicitudes_notificar_cambio_estado
  after update of estado on public.solicitudes
  for each row
  when (old.estado is distinct from new.estado)
  execute function public.notificar_cambio_estado_solicitud();
```

- **`after update of estado`**: solo se dispara si el `UPDATE` toca la columna `estado`.
- **`when (old.estado is distinct from new.estado)`**: solo se dispara si el valor realmente cambió. `old` es la fila antes del cambio y `new` la fila después.
- **`is distinct from`** es como `<>`, pero trata bien los `null` (`null is distinct from null` es falso).

Dentro de la función:

- Si `new.estado = 'completado'`, avisa al **receptor**: el donante fue quien confirmó la entrega con el código.
- Si `new.estado = 'cancelado'`, avisa a cada parte que **no sea** `cancelada_por`. Si `cancelada_por` es `null`, se avisa a las dos.

### 6.4. Avisos de cuenta y donaciones

Agregados en la segunda migración. Todos siguen el mismo patrón (`security definer`, `search_path = ''`, `revoke execute`).

| Trigger | Tabla y evento | Aviso |
|---|---|---|
| `solicitudes_notificar_cambio_estado` (función ampliada) | `solicitudes`, `estado` → `completado` | Además del receptor, avisa al **donante** (`donacion_completada`). |
| `medicamentos_notificar_estado` | `medicamentos`, cambio de `estado` | `pendiente_revision` → `disponible`: `donacion_aprobada`. A `rechazado`: `donacion_rechazada`, con el motivo. |
| `profiles_notificar_bienvenida` | `profiles`, `insert` | `bienvenida`. |
| `profiles_notificar_perfil_actualizado` | `profiles`, cambio en nombre, DNI, teléfono, provincia, dirección o localidad | `perfil_actualizado`. |
| `profiles_notificar_verificacion_dni` | `profiles`, cambio en `dni_estado` o `dni_frente_path` | Fotos nuevas: `verificacion_pendiente`. `pendiente` → `aprobado` o `rechazado`: el aviso correspondiente. |

Dos detalles de diseño:

- **`old.estado` en la donación.** Cuando se cancela una solicitud, el medicamento pasa de `reservado` a `disponible`. Si el trigger mirara solo `new.estado = 'disponible'`, avisaría "aprobada" por error. Por eso exige `old.estado = 'pendiente_revision'`.
- **`when` en el perfil.** El formulario de perfil envía todas las columnas aunque no cambien, y `after update of` se dispara por estar en el `SET`, no por cambiar de valor. La condición `when (old.x is distinct from new.x or ...)` evita avisos falsos.

### 6.5. Nadie más puede ejecutarlas

```sql
revoke execute on function public.notificar_nueva_solicitud(), ... from public, anon, authenticated;
```

Estas funciones solo tienen sentido dentro de un trigger, así que se le quita a la API el permiso de llamarlas.

---

## 7. Seguridad: RLS y permisos

**RLS (Row Level Security)** es un filtro que Postgres aplica a cada consulta según quién la hace. Con RLS activado, una tabla sin políticas no devuelve nada.

```sql
alter table public.notificaciones enable row level security;

create policy "notificaciones: leer las propias"
  on public.notificaciones for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notificaciones: marcar las propias como leídas"
  on public.notificaciones for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
```

- **`using`** define qué filas puede ver o modificar el usuario: solo las suyas.
- **`with check`** valida cómo queda la fila después del cambio. Impide "regalarle" una notificación a otro usuario cambiando su `user_id`.
- **`(select auth.uid())`** va entre paréntesis con `select` para que Postgres lo calcule una sola vez por consulta y no por cada fila. Es una optimización recomendada por Supabase.

Además de RLS se controlan los **permisos (grants)**:

```sql
grant select on public.notificaciones to authenticated;
grant update (leida) on public.notificaciones to authenticated;
```

El usuario puede leer, y solo puede modificar **la columna `leida`**. Es un *grant por columna*: aunque intente cambiar `mensaje` o `tipo`, Postgres lo rechaza. No tiene permiso de `insert` ni de `delete`; las notificaciones solo las crean los triggers.

Resumen: **RLS decide qué filas, los grants deciden qué operaciones y qué columnas.**

---

## 8. Realtime

```sql
alter publication supabase_realtime add table public.notificaciones;
```

Supabase Realtime escucha los cambios de las tablas que están en la *publicación* `supabase_realtime`. Cuando se inserta una notificación, Realtime la envía a los navegadores suscriptos.

Hay un detalle de seguridad importante: **Realtime respeta la política de `select`**. Antes de enviar el evento a cada suscriptor, evalúa si esa persona podría leer la fila. Por eso un usuario nunca recibe notificaciones ajenas, aunque intente suscribirse sin filtro. Es el mismo mecanismo que ya protegía al chat (`20261006224509_realtime_solicitud_mensajes.sql`).

---

## 9. Frontend

Se respeta la división en capas del proyecto. Cada capa solo habla con la de abajo:

```
NotificacionesView / HeaderInicio / ChatView / App   (presentación)
                │
        useNotificaciones.js                          (estado reactivo)
                │
        services/notificaciones.js                    (acceso a Supabase)
```

### 9.1. Service: `src/services/notificaciones.js`

Es la **única** capa que habla con Supabase. Ejemplo:

```js
export async function listarNotificaciones(userId) {
    return supabase
        .from('notificaciones')
        .select(COLUMNAS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
}
```

Devuelve `{ data, error }` y no lanza excepciones, igual que el resto de los services. El filtro `.eq('user_id', userId)` no es lo que da la seguridad (eso lo hace RLS); sirve para que la consulta use el índice.

La suscripción en vivo sigue el patrón del chat (`suscribirMensajesSolicitud`):

```js
export function suscribirNotificaciones(userId, alInsertar) {
    const canal = supabase
        .channel(`usuario:${userId}:notificaciones`)
        .on('postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: `user_id=eq.${userId}` },
            (payload) => { alInsertar(payload.new); })
        .subscribe();

    return () => supabase.removeChannel(canal);
}
```

- El nombre del canal sigue la convención `entidad:id:tema`.
- `payload.new` es la fila insertada.
- La función **devuelve otra función** que corta la suscripción. Quien se suscribe es responsable de llamarla.

### 9.2. Composable: `src/composables/useNotificaciones.js`

La mayoría de los composables del proyecto crean su estado **dentro** de la función, así que cada componente tiene su propia copia. Este, en cambio, lo declara **afuera**, a nivel módulo, igual que `useAuth` y `useToast`:

```js
const notificaciones = ref([]);
const noLeidas = computed(() => notificaciones.value.filter((n) => !n.leida).length);
```

Es un **singleton**: como un módulo de JavaScript se evalúa una sola vez, todos los que llaman a `useNotificaciones()` comparten la misma lista. Así, cuando App.vue recibe una notificación, la campanita de Inicio y la página `/notificaciones` se actualizan solas.

Funciones principales:

- **`iniciar(userId)`**: carga la lista y se suscribe. Si mientras cargaba el usuario cerró sesión, descarta el resultado: `if (usuarioActual !== userId) return;`.
- **`detener()`**: corta la suscripción y vacía la lista (al cerrar sesión).
- **`agregarNotificacion(n)`**: es el callback de Realtime.
  - Evita duplicados.
  - Si el usuario **ya está mirando ese chat**, no muestra toast y la marca leída.
  - Si el tipo está en `tiposSinToast` (`perfil_actualizado`, `verificacion_pendiente`, `bienvenida`), no muestra toast: la pantalla donde ocurre la acción ya la confirma.
  - En otro caso muestra `toast.info(...)`.
  - Si el tipo está en `tiposQueCambianPerfil` (`verificacion_aprobada`, `verificacion_rechazada`), recarga el perfil con `recargarPerfil()`. El guard del router decide con `perfil.dni_estado`; sin recargarlo, un rechazo en vivo no llevaría al usuario a `/registro`.

  ```js
  function estaEnElChat(solicitudId) {
      const ruta = router.currentRoute.value;
      return ruta.name === 'chat-solicitud' && ruta.params.solicitudId === solicitudId;
  }
  ```

  Se usa `router.currentRoute` (importando el router) y no `useRoute()`, porque `useRoute()` solo funciona dentro del `setup` de un componente, y este código corre en un callback de Realtime.
- **`marcarLeida`, `marcarTodas`, `marcarDeSolicitud`**: primero actualizan la lista local, para que la UI responda al instante, y después avisan al servidor. A esto se le llama **actualización optimista**.

### 9.3. Arranque: `src/App.vue`

```js
const usuarioId = computed(() => (sesion.value === null ? null : sesion.value.user.id));

watch(usuarioId, (id) => {
    if (id === null) {
        detenerNotificaciones();
        return;
    }
    iniciarNotificaciones(id);
}, { immediate: true });
```

App.vue existe durante toda la vida de la aplicación, así que es el lugar natural para escuchar notificaciones **en cualquier pantalla**:

- El `watch` reacciona al login y al logout.
- `immediate: true` hace que también corra al cargar la página si el usuario ya estaba logueado.

### 9.4. Componentes

- **`HeaderInicio.vue`**:
  - Muestra la campanita (`<Bell>` de lucide) con un `RouterLink` a `/notificaciones`.
  - Si hay notificaciones sin leer, aparece la insignia `.insignia-contador` (definida en `style.css` con `@apply`), que muestra "9+" si son más de 9.
  - El `aria-label` cambia a "Notificaciones, 3 sin leer" para lectores de pantalla.
  - El acceso al panel admin, que antes ocupaba ese lugar, pasó a una fila "Panel de administración" en **Mi perfil** (`PerfilView.vue`), visible solo para administradores.
- **`NotificacionesView.vue`**:
  - Encabezado en fila: botón circular de volver, `<BaseH1>` y un contador ("Tenés **2 notificaciones** nuevas", con singular y plural).
  - La lista va de borde a borde en pantallas chicas, sin tarjeta contenedora, y con esquinas redondeadas desde `sm`. Es un `<ol>/<li>`, según las convenciones del proyecto.
  - Cada fila muestra ícono por tipo, título, hora relativa ("hace 6 minutos", con la fecha completa en el `title` del `<time>`), subtítulo y mensaje. Las clases fijas están en `.fila-notificacion` (`style.css`).
  - Las no leídas tienen fondo blanco y una barra celeste a la izquierda; las leídas quedan sobre el fondo de la página con textos atenuados por color (no por opacidad general, para conservar el contraste). Un `sr-only` "Sin leer" las anuncia a lectores de pantalla. Todo con `:class` (ternario).
  - El enlace de cada fila lo resuelve `destino()`: el chat si hay `solicitud_id`, o la ruta de `rutasNotificacion` si no. Al hacer clic se marca como leída.
  - Tiene un botón "Marcar todas como leídas".
- **`lib/fechas.js`**: `formatearTiempoRelativo()` usa `Intl.RelativeTimeFormat('es-AR')` y elige la mayor unidad que entra en la diferencia. Devuelve "Recién" si pasó menos de un minuto o si el reloj del navegador atrasa.
- **`ChatView.vue`**: al montarse llama a `marcarDeSolicitud(solicitudId)`. Abrir un chat cuenta como haber visto sus avisos.
- **`constants/tiposNotificacion.js`**: asocia cada `tipo` con título, subtítulo e ícono, igual que `estadosDonacion.js` hace con los estados. También define `rutasNotificacion`, `tiposSinToast` y `tiposQueCambianPerfil`.

---

## 10. Archivos creados y modificados

| Archivo | Cambio |
|---|---|
| `supabase/migrations/20261210224537_notificaciones.sql` | **Nuevo.** Tabla, columna `cancelada_por`, RLS, grants, 3 triggers, realtime. |
| `supabase/migrations/20261212120000_avisos_cuenta_y_donaciones.sql` | **Nuevo.** `solicitud_id` nullable, 8 tipos nuevos, 4 triggers nuevos y el de cambio de estado ampliado. |
| `src/lib/fechas.js` | `formatearTiempoRelativo()`. |
| `supabase/functions/cancelar-solicitud/index.js` | Guarda `cancelada_por` (y lo limpia si revierte). |
| `src/services/notificaciones.js` | **Nuevo.** Consultas y suscripción. |
| `src/composables/useNotificaciones.js` | **Nuevo.** Estado singleton, toasts, marcar leídas. |
| `src/constants/tiposNotificacion.js` | **Nuevo.** Títulos e íconos por tipo. |
| `src/pages/NotificacionesView.vue` | **Nuevo.** Página con la lista. |
| `src/router/router.js` | Ruta `/notificaciones` (requiere sesión). |
| `src/App.vue` | Inicia y detiene las notificaciones según la sesión. |
| `src/components/layout/HeaderInicio.vue` | Campanita con contador (reemplaza el botón admin). |
| `src/pages/PerfilView.vue` | Fila "Panel de administración" para admins. |
| `src/pages/ChatView.vue` | Marca leídas las notificaciones del chat abierto. |
| `src/style.css` | Clases `.insignia-contador` y `.fila-notificacion`. |

---

## 11. Limitaciones y trabajo futuro

- **No llegan con la app cerrada.** Para eso haría falta **Web Push**: un service worker, claves VAPID, una tabla de suscripciones y una edge function que envíe el push. Podría dispararse desde un *Database Webhook* sobre `notificaciones`.
- **Solo se cargan las últimas 50.** El contador de no leídas se calcula sobre esa lista. Con muchas notificaciones convendría una consulta `count` aparte y paginación.
- **Hueco entre la carga y la suscripción.** Una notificación creada justo en ese instante aparece recién al recargar la página.
- **Si la cancelación se revierte** (por un error al liberar el medicamento), el aviso de cancelación ya fue enviado.
- **Cuentas anteriores a la migración** no reciben aviso de bienvenida: el trigger solo corre al crear el perfil.
- **Rechazo de DNI sin acceso a la lista.** Quien tiene el DNI rechazado es enviado a `/registro` por el guard del router, así que se entera por el toast y no puede abrir `/notificaciones` hasta volver a subir las fotos.
- **Muchos avisos en un chat activo.** Cada mensaje genera una notificación. Se podrían agrupar por chat.

---

## 12. Glosario

- **Trigger:** función que la base ejecuta automáticamente ante un `INSERT`, `UPDATE` o `DELETE`.
- **`new` / `old`:** dentro de un trigger, la fila después y antes del cambio.
- **`security definer`:** la función corre con los permisos de su dueño, no de quien la invoca.
- **RLS:** filtro por fila que Postgres aplica según el usuario (`auth.uid()`).
- **Grant por columna:** permiso que habilita una operación solo sobre ciertas columnas.
- **Publicación (`supabase_realtime`):** lista de tablas cuyos cambios Realtime transmite.
- **Postgres Changes:** el modo de Supabase Realtime que envía los cambios de las tablas.
- **Singleton:** objeto o estado del que existe una sola instancia compartida.
- **Actualización optimista:** cambiar la UI antes de que el servidor confirme.
- **Toast:** aviso flotante temporal.

---

## 13. Preguntas de repaso

1. ¿Por qué las notificaciones se crean con triggers y no desde el frontend?
2. La tabla `solicitudes` no tiene columna de donante. ¿Cómo lo encuentra el trigger?
3. ¿Para qué sirve `cancelada_por`? ¿Por qué `auth.uid()` no alcanzaba?
4. ¿Qué diferencia hay entre `using` y `with check` en una política RLS?
5. ¿Qué pasa si un usuario intenta `update notificaciones set mensaje = 'hola'`? ¿Qué lo impide?
6. ¿Cómo garantiza Realtime que un usuario no reciba notificaciones de otro?
7. ¿Por qué `useNotificaciones` guarda el estado a nivel módulo y `useMensajes` no?
8. ¿Por qué se usa `router.currentRoute` y no `useRoute()` dentro del composable?
9. ¿Qué hace `{ immediate: true }` en el `watch` de App.vue?
10. ¿Qué cambiaría para tener notificaciones con la app cerrada?
