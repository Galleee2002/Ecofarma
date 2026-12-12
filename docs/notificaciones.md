# Guía de estudio: notificaciones in-app en Ecofarma

Esta guía explica, pieza por pieza, cómo funcionan las notificaciones de Ecofarma. Cada bloque de código va seguido de un desglose de lo que hace cada parte.

Las notificaciones tienen tres capas:

1. **Base de datos (Postgres):** guarda cada aviso y lo crea automáticamente con *triggers*.
2. **Supabase Realtime:** envía el aviso al navegador en el momento en que se crea.
3. **Frontend (Vue):** muestra el aviso como toast, contador en la campanita y lista en `/notificaciones`.

---

## 1. Conceptos previos

### 1.1. Trigger

Un **trigger** es una función que Postgres ejecuta sola cuando ocurre un evento sobre una tabla (`insert`, `update` o `delete`). Nadie la llama desde el código: la base la dispara.

```sql
create trigger solicitudes_notificar_nueva        -- nombre del trigger
  after insert on public.solicitudes              -- evento: después de insertar en solicitudes
  for each row                                    -- se ejecuta una vez por cada fila afectada
  execute function public.notificar_nueva_solicitud();  -- función que se ejecuta
```

Dentro de la función se usan dos variables especiales:

- **`new`**: la fila después del cambio.
- **`old`**: la fila antes del cambio (solo en `update`).

### 1.2. Índice

Un **índice** es una estructura que permite a Postgres encontrar filas sin recorrer toda la tabla, parecido al índice de un libro. Acelera las consultas `where` y `order by`, a costa de ocupar espacio y de hacer un poco más lentos los inserts.

```sql
create index notificaciones_user_id_created_at_idx
  on public.notificaciones (user_id, created_at desc);
```

- **`create index <nombre>`**: le da nombre al índice.
- **`on public.notificaciones`**: tabla sobre la que se crea.
- **`(user_id, created_at desc)`**: columnas indexadas, en ese orden. `desc` deja las fechas más nuevas primero.

Sirve para la consulta principal "las últimas notificaciones de este usuario".

### 1.3. RLS (Row Level Security)

**RLS** es un filtro por fila que Postgres aplica a cada consulta según quién la hace. Con RLS activado, una tabla **sin políticas no devuelve nada**.

### 1.4. Publicación de Realtime

Una **publicación** es una lista de tablas cuyos cambios se transmiten. La publicación `supabase_realtime` es la que escucha Supabase Realtime.

### 1.5. `security definer` y `search_path`

- **`security definer`**: la función corre con los permisos de quien la creó, no de quien la invoca. Hace falta porque el usuario no tiene permiso de `insert` en `notificaciones`.
- **`set search_path = ''`**: obliga a escribir `public.tabla` y evita que alguien "pise" una tabla con otra del mismo nombre.

---

## 2. La tabla `notificaciones`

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

**`id`** es el número que identifica cada notificación. Postgres lo asigna solo y va sumando de a uno (1, 2, 3...), así que no hace falta indicarlo al crear un aviso.

**`user_id`** es la persona que **recibe** el aviso. No es quien lo provocó: si Lucía pide un medicamento, el `user_id` es el donante, no Lucía. Además, tiene `references public.profiles`, lo que significa que solo puede contener un usuario que exista.

**`solicitud_id`** es la solicitud a la que pertenece el aviso. Gracias a este dato, cuando el usuario hace clic en una notificación, la aplicación sabe a qué chat llevarlo.

**`tipo`** indica qué pasó, por ejemplo `nueva_solicitud` o `entrega_confirmada`. El `check` de la definición funciona como una lista cerrada: si alguien intenta guardar un tipo que no está en la lista, Postgres rechaza la fila. Así no pueden aparecer valores inventados por error.

**`mensaje`** es el texto que se muestra al usuario, como "Lucía pidió tu donación de Ibuprofeno.". Se arma en el servidor, así que el frontend lo muestra tal cual, sin hacer consultas extra.

**`leida`** dice si el usuario ya vio el aviso. Cuando se crea vale `false`, y pasa a `true` cuando el usuario lo abre o marca como leído.

**`created_at`** guarda el momento en que se creó el aviso. La lista se ordena por este dato para mostrar primero los más recientes.

**`on delete cascade`** significa "borrado en cascada". Cuando se borra la fila a la que apunta una clave foránea, Postgres borra también las filas que dependen de ella. Aplicado acá: si se borra un usuario de `profiles`, todas sus notificaciones se borran junto con él. Lo mismo pasa si se borra una solicitud de `solicitudes`. Sin esta regla, Postgres impediría el borrado, porque quedarían notificaciones apuntando a una fila que ya no existe.

### 2.1. Índices de la tabla

```sql
create index notificaciones_user_id_created_at_idx on public.notificaciones (user_id, created_at desc);
create index notificaciones_solicitud_id_idx on public.notificaciones (solicitud_id);
```

- El primero acelera "las notificaciones de este usuario, de la más nueva a la más vieja".
- El segundo acelera el borrado en cascada y el "marcar leídas las de esta solicitud".

### 2.2. Columna nueva en `solicitudes`

```sql
alter table public.solicitudes
  add column cancelada_por uuid references public.profiles (id) on delete set null;
```

Hace falta por un detalle técnico. La edge function `cancelar-solicitud` escribe con la clave **service role**, así que dentro del trigger `auth.uid()` vale `null`. El trigger no tiene forma de saber quién canceló. Por eso la función guarda el dato:

```js
.update({ estado: 'cancelado', cancelada_por: usuario.id })
```

---

## 3. Triggers de notificación

### 3.1. Nueva solicitud → avisa al donante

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
```

Desglose:

- **`returns trigger`**: indica que es una función de trigger.
- **`select ... into`**: busca el donante. La tabla `solicitudes` **no guarda al donante**, así que el trigger sigue el camino `solicitudes.medicamento_id → medicamentos.user_id`.
- **`format('%s ...', a, b)`**: reemplaza cada `%s` por un valor. Es como un template literal de JavaScript.
- **`coalesce(x, 'Alguien')`**: devuelve `'Alguien'` si `x` es `null`.
- **`insert into notificaciones`**: crea el aviso para el donante, con `new.id` como solicitud.
- **`return new`**: un trigger `after` debe devolver la fila; no cambia nada.

### 3.2. Mensaje nuevo → avisa a la otra parte

```sql
if new.user_id = v_receptor_id then
  v_destinatario_id := v_donante_id;
else
  v_destinatario_id := v_receptor_id;
end if;
```

Desglose:

- `solicitud_mensajes.user_id` es **quien escribió** el mensaje.
- Si escribió el receptor, el destinatario es el donante, y al revés.
- El texto usa los primeros 80 caracteres del mensaje: `left(new.mensaje, 80)`.

### 3.3. Cambio de estado → entrega confirmada o cancelación

```sql
create trigger solicitudes_notificar_cambio_estado
  after update of estado on public.solicitudes
  for each row
  when (old.estado is distinct from new.estado)
  execute function public.notificar_cambio_estado_solicitud();
```

Desglose:

- **`after update of estado`**: solo se dispara si el `update` toca la columna `estado`.
- **`when (old.estado is distinct from new.estado)`**: solo se dispara si el valor cambió de verdad.
- **`is distinct from`**: es como `<>`, pero trata bien los `null`. `null is distinct from null` es falso.

Dentro de la función:

- Si `new.estado = 'completado'`, avisa al **receptor** (`entrega_confirmada`) y al **donante** (`donacion_completada`).
- Si `new.estado = 'cancelado'`, avisa a cada parte **que no sea** `cancelada_por`. Si `cancelada_por` es `null`, avisa a las dos.

### 3.4. Avisos de cuenta y donaciones

Estos triggers vienen de la segunda migración. Todos usan `security definer`, `search_path = ''` y `revoke execute`.

- **`medicamentos_notificar_estado`** (tabla `medicamentos`, cambio de `estado`):
  - `pendiente_revision` → `disponible` genera `donacion_aprobada`.
  - Pasar a `rechazado` genera `donacion_rechazada`, con el motivo.
  - Exige `old.estado = 'pendiente_revision'`. Así, cuando una cancelación devuelve el medicamento de `reservado` a `disponible`, no se avisa "aprobada" por error.
- **`profiles_notificar_bienvenida`** (tabla `profiles`, `insert`): genera `bienvenida`.
- **`profiles_notificar_perfil_actualizado`** (tabla `profiles`, `update`): genera `perfil_actualizado` si cambian nombre, DNI, teléfono, provincia, dirección o localidad.

  ```sql
  when (old.nombre is distinct from new.nombre or old.dni is distinct from new.dni or ...)
  ```

  El formulario envía todas las columnas aunque no cambien. `after update of` se dispara por estar en el `set`, no por cambiar el valor. La condición `when` evita avisos falsos.
- **`profiles_notificar_verificacion_dni`** (tabla `profiles`, cambio en `dni_estado` o `dni_frente_path`): si llegan fotos nuevas genera `verificacion_pendiente`. Si `pendiente` pasa a `aprobado` o `rechazado`, genera el aviso correspondiente.

### 3.5. Nadie más puede ejecutar estas funciones

```sql
revoke execute on function public.notificar_nueva_solicitud(), ... from public, anon, authenticated;
```

Las funciones de trigger solo tienen sentido dentro de un trigger. `revoke execute` le quita a la API el permiso de llamarlas directamente.

---

## 4. Seguridad: RLS y grants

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

Desglose:

- **`enable row level security`**: activa el filtro por fila en la tabla.
- **`for select ... using (...)`**: el usuario solo puede leer filas donde `user_id` es el suyo.
- **`for update ... using (...)`**: el usuario solo puede modificar filas que son suyas.
- **`with check (...)`**: valida la fila **después** del cambio. Impide "regalarle" una notificación a otro cambiando su `user_id`.
- **`(select auth.uid())`**: el `select` entre paréntesis hace que Postgres calcule el `uid` una sola vez por consulta, no por cada fila.

Además de RLS, están los **grants** (permisos sobre operaciones y columnas):

```sql
grant select on public.notificaciones to authenticated;
grant update (leida) on public.notificaciones to authenticated;
```

- El usuario puede **leer** la tabla.
- Solo puede **modificar la columna `leida`**. Si intenta cambiar `mensaje` o `tipo`, Postgres lo rechaza. Es un *grant por columna*.
- No tiene `insert` ni `delete`. Las notificaciones las crean solo los triggers.

**Regla para recordar:** RLS decide **qué filas**; los grants deciden **qué operaciones y qué columnas**.

---

## 5. Realtime

```sql
alter publication supabase_realtime add table public.notificaciones;
```

- Agrega la tabla a la publicación `supabase_realtime`. Desde ese momento, cada `insert` en `notificaciones` se transmite a los navegadores suscriptos.
- **Realtime respeta la política de `select`.** Antes de enviar cada evento, verifica si ese usuario podría leer la fila. Por eso nadie recibe avisos ajenos, aunque se suscriba sin filtro.
- Es el mismo mecanismo que ya protegía el chat.

---

## 6. Frontend

### 6.1. Service: `src/services/notificaciones.js`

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

- **`.from().select()`**: elige la tabla y las columnas.
- **`.eq('user_id', userId)`**: filtra. No da seguridad (eso lo hace RLS), pero permite usar el índice.
- **`.order(...)` y `.limit(50)`**: las 50 más nuevas.
- Devuelve `{ data, error }` y no lanza excepciones, igual que el resto de los services.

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

- **`.channel(nombre)`**: el nombre sigue la convención `entidad:id:tema`.
- **`.on('postgres_changes', {...}, callback)`**: escucha los `INSERT` de la tabla para ese usuario.
- **`payload.new`**: la fila insertada.
- **`.subscribe()`**: abre la conexión.
- **`return () => ...`**: la función **devuelve otra función** que cierra la suscripción. Quien se suscribe debe llamarla.

### 6.2. Composable: `src/composables/useNotificaciones.js`

La mayoría de los composables crean su estado **dentro** de la función. Este lo declara **afuera**, a nivel módulo:

```js
const notificaciones = ref([]);
const noLeidas = computed(() => notificaciones.value.filter((n) => !n.leida).length);
```

- Un módulo de JavaScript se evalúa una sola vez. Por eso todos los que llaman a `useNotificaciones()` comparten la misma lista. Es un **singleton**.
- Cuando App.vue recibe un aviso, la campanita y la página se actualizan solas.

Funciones principales:

- **`iniciar(userId)`**: carga la lista y se suscribe. Si mientras tanto el usuario cerró sesión, descarta el resultado con `if (usuarioActual !== userId) return;`.
- **`detener()`**: cierra la suscripción y vacía la lista.
- **`agregarNotificacion(n)`**: es el callback de Realtime. Hace cuatro cosas:
  1. Evita duplicados.
  2. Si el usuario ya está mirando ese chat, no muestra toast y la marca como leída.
  3. Si el tipo está en `tiposSinToast`, no muestra toast, porque la pantalla de la acción ya lo confirma.
  4. Si el tipo está en `tiposQueCambianPerfil`, recarga el perfil con `recargarPerfil()`. El guard del router decide según `perfil.dni_estado`.

  ```js
  function estaEnElChat(solicitudId) {
      const ruta = router.currentRoute.value;
      return ruta.name === 'chat-solicitud' && ruta.params.solicitudId === solicitudId;
  }
  ```

  - Se usa `router.currentRoute` (importando el router) y no `useRoute()`, porque `useRoute()` solo funciona dentro del `setup` de un componente. Este código corre en un callback de Realtime.
- **`marcarLeida`, `marcarTodas`, `marcarDeSolicitud`**: primero cambian la lista local y después avisan al servidor. Eso es una **actualización optimista**: la UI responde al instante.

### 6.3. Arranque: `src/App.vue`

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

- **`computed`**: devuelve el id del usuario, o `null` si no hay sesión.
- **`watch`**: reacciona a cada login y logout.
- **`{ immediate: true }`**: ejecuta el callback también al cargar la página, si el usuario ya estaba logueado.
- App.vue vive durante toda la aplicación, así que las notificaciones funcionan en **cualquier pantalla**.

### 6.4. Componentes

- **`HeaderInicio.vue`**: muestra la campanita (`<Bell>`) con un `RouterLink` a `/notificaciones`. Si hay no leídas, aparece la insignia `.insignia-contador`, que muestra "9+" a partir de 10. El `aria-label` cambia según la cantidad.
- **`NotificacionesView.vue`**: lista de `<ol>/<li>`. Cada fila muestra ícono, título, hora relativa y mensaje. Las no leídas tienen fondo blanco y una barra lateral; las leídas, texto atenuado. Al hacer clic se marca como leída y lleva a su destino.
- **`ChatView.vue`**: al montarse llama a `marcarDeSolicitud(solicitudId)`. Abrir un chat cuenta como haber visto sus avisos.
- **`lib/fechas.js`**: `formatearTiempoRelativo()` usa `Intl.RelativeTimeFormat('es-AR')` y elige la unidad más grande que entra en la diferencia ("hace 6 minutos").
- **`constants/tiposNotificacion.js`**: asocia cada `tipo` con su título, subtítulo e ícono. También define `rutasNotificacion`, `tiposSinToast` y `tiposQueCambianPerfil`.
