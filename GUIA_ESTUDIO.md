# Guía de estudio: Vue en Ecofarma

Esta guía explica, en lenguaje simple, algunas cosas de Vue que aparecen en el proyecto. Para cada tema hay una analogía de la vida real, un ejemplo chiquito y dónde lo usamos en el código.

Es una primera versión: la vamos a mejorar a medida que encontremos más dudas.

---

## Índice

1. [Mini-glosario](#mini-glosario)
2. [Cómo se pasan datos entre componentes](#como-se-pasan-datos-entre-componentes)
   - [defineProps y modelValue](#defineprops-y-modelvalue)
   - [defineEmits](#defineemits)
   - [defineOptions](#defineoptions)
3. [Datos que reaccionan solos](#datos-que-reaccionan-solos)
   - [reactive](#reactive)
   - [computed](#computed)
   - [watch](#watch)
4. [Esperar al momento justo](#esperar-al-momento-justo)
   - [queueMicrotask](#queuemicrotask)
   - [nextTick](#nexttick)
   - [new Promise](#new-promise)
5. [Avisos (warning)](#avisos-warning)
6. [Navegación](#navegacion)
   - [router.push con name y params](#routerpush-con-name-y-params)
   - [window.history.length y router.back](#windowhistorylength-y-routerback)
   - [route.query.redirect](#routequeryredirect)
7. [Rutas: por qué /admin se escribe así](#rutas-por-que-admin-se-escribe-asi)
8. [Para completar con el equipo](#para-completar-con-el-equipo)

---

## Mini-glosario

- **Componente**: una pieza de la pantalla que se reutiliza, por ejemplo un botón, un campo de texto o una tarjeta de medicamento. Son archivos `.vue`.
- **Padre e hijo**: un componente que usa a otro componente adentro. El que usa es el *padre*; el usado es el *hijo*.
- **Ruta**: la dirección de una página (`/catalogo`, `/login`).
- **Guard**: un control que corre *antes* de entrar a una página. Como el patovica de un boliche.
- **DOM**: lo que el navegador dibuja en pantalla (la "versión visible" de la página).
- **Ref**: una caja que guarda un valor y avisa cuando cambia. Para leerla o cambiarla se usa `.value`.

---

## Cómo se pasan datos entre componentes

### defineProps y modelValue

**En una frase:** `defineProps` declara qué datos *recibe* un componente desde el padre.

**Analogía:** es como un formulario de pedido de una pizzería. El padre (el local) te entrega el pedido escrito en el papel. Vos no lo inventás: lo recibís ya armado.

**Para qué sirve:** que un mismo componente (por ejemplo, un campo de texto) sirva para muchos lugares, cambiando el dato que le llega.

**Ejemplo mínimo:**

```vue
<!-- MiCampo.vue (el hijo) -->
<script setup>
const props = defineProps({
    titulo: String,
});
</script>

<template>
    <p>{{ props.titulo }}</p>
</template>
```

```vue
<!-- Padre -->
<MiCampo titulo="Hola" />
```

**`modelValue`** es un nombre especial. Es el dato que viaja cuando usás `v-model`.

**Analogía de v-model:** es un pedido con ida y vuelta. El padre te manda el valor actual (`modelValue`). Si lo querés cambiar, no lo tocás directamente: le avisás al padre con un mensaje (eso lo hace `defineEmits`, ver la siguiente sección).

Cuando escribís `<BaseInput v-model="email" />`, Vue hace por dentro esto:

```vue
<BaseInput :modelValue="email" @update:modelValue="email = $event" />
```

**Dónde lo usamos en Ecofarma:**
- `src/components/ui/BaseInput.vue:11`: recibe `modelValue` y otras props (`label`, `error`, `placeholder`).
- `src/pages/LoginView.vue:56` y `:65`: `v-model="email"` y `v-model="password"`.

**Ojo con esto:** no cambies `props.modelValue` directamente dentro del hijo. Es del padre. Para cambiarlo, se emite un evento.

---

### defineEmits

**En una frase:** `defineEmits` declara qué *avisos* puede mandar un componente hacia su padre.

**Analogía:** es como el timbre de un departamento. El hijo no entra a la casa del padre a cambiar nada; toca el timbre con un mensaje ("cerrame la alerta", "cambiá este valor") y el padre decide qué hacer.

**Ejemplo mínimo:**

```vue
<!-- Hijo -->
<script setup>
const emit = defineEmits(['close']);
</script>

<template>
    <button @click="emit('close')">Cerrar</button>
</template>
```

```vue
<!-- Padre -->
<Alerta @close="ocultarAlerta" />
```

**Dónde lo usamos en Ecofarma:**
- `src/components/ui/BaseAlert.vue:29` y `BaseToast.vue:29`: emiten `close` cuando el usuario toca la X.
- `src/components/ui/BaseInput.vue:54`: emite `update:modelValue` para que `v-model` funcione (es el "timbre" del que hablamos antes).
- `src/components/layout/HeaderInicio.vue:14`: emite `buscar` y `update:modelValue`.

**Ojo con esto:** el nombre `update:modelValue` no es casual. Vue lo reconoce y, por eso, `v-model` puede actualizar el valor del padre.

---

### defineOptions

**En una frase:** `defineOptions` le pone al componente datos de "identificación" o reglas que `defineProps` no cubre: su nombre, y cómo recibe atributos sueltos.

**Analogía:** es como el DNI del componente. Tiene un nombre con el que lo reconocen las demás partes del sistema, y también tiene reglas de cómo recibe cosas extra que le llegan de afuera.

**Ejemplo mínimo:**

```vue
<script setup>
defineOptions({
    name: 'DonarView',
});
</script>
```

**Por qué sirve el `name`:** en `src/App.vue:16` hay una lista de nombres: `['RegistroView', 'DonarView', 'MedicamentoDetalleView']`. `KeepAlive` usa esos nombres para saber qué páginas guardar en memoria. Así, si escribiste un formulario en Donar y cambiaste de página, el borrador no se pierde. Por eso `DonarView` tiene `defineOptions({ name: 'DonarView' })` en `src/pages/DonarView.vue:19-21`.

**Otro uso: `inheritAttrs: false`.** En `src/components/ui/BaseInput.vue:7-9`.

Por defecto, si le pasás una clase o un atributo a un componente (por ejemplo `<BaseInput class="mt-4" />`), Vue lo pone en el elemento de más afuera. Con `inheritAttrs: false`, el componente decide dónde va: en este caso, al `<input>` interno, y no a la caja que lo envuelve.

**Analogía:** es como un paquete con una etiqueta "para el departamento 3B". Sin la regla, el portero lo deja en la entrada. Con la regla, el paquete va directo al departamento que corresponde.

**Ojo con esto:** `defineOptions` no es obligatorio. Sirve para casos especiales (nombre o atributos).

---

## Datos que reaccionan solos

### reactive

**En una frase:** `reactive` crea un objeto cuyos campos Vue vigila. Si cambia alguno, la pantalla se actualiza.

**Analogía:** `ref` es una caja con *un* papel adentro: para leerlo tenés que abrir la caja (`.value`). `reactive` es una carpeta con *varias* hojas: Vue mira cada hoja, y cuando alguna cambia, se entera.

**Ejemplo mínimo:**

```js
import { reactive } from 'vue';

const imagenesRotas = reactive({});

imagenesRotas['abc'] = true; // Vue se entera y redibuja lo que dependa de esto
```

**Dónde lo usamos en Ecofarma:** `src/components/layout/LugaresAdheridos.vue:19` (`imagenesRotas`). Cuando la foto de un lugar no carga, se marca con `imagenesRotas[id] = true` (línea 22). Después, la función de la línea 26 pregunta si esa imagen está rota para mostrar un plan B.

**Ojo con esto:** con `reactive` no se usa `.value`. Con `ref` sí. Si mezclás los dos, la pantalla no se actualiza y es difícil de encontrar el error.

---

### computed

**En una frase:** `computed` es un valor que se calcula solo, a partir de otros datos, y se vuelve a calcular cuando esos datos cambian.

**Analogía:** es como la cuenta de un restaurante con el 21% de IVA. Si cambiás el precio de un plato, el total se recalcula solo. No tenés que volver a sumar a mano.

**Ejemplo mínimo:**

```js
import { ref, computed } from 'vue';

const precio = ref(100);
const precioConIva = computed(() => precio.value * 1.21);

precio.value = 200; // precioConIva.value ahora vale 242
```

**Dónde lo usamos en Ecofarma:** `src/components/ui/BaseInput.vue:60-84`. Ahí hay varios `computed` que se van armando uno sobre otro:
- `idInput`: decide qué `id` usar.
- `idError` y `idHint`: se construyen a partir de `idInput`.
- `mensajeError` y `tieneError`: deciden si mostrar un error.

**Ojo con esto:** un `computed` no se llama con paréntesis en el template. Se escribe `{{ tieneError }}`, no `{{ tieneError() }}`. Dentro del `<script>` sí se usa `.value`.

---

### watch

**En una frase:** `watch` vigila un dato y ejecuta una acción cada vez que cambia.

**Analogía:** es como un vigilante en una puerta. No hace nada hasta que alguien pasa; cuando pasa, reacciona (anota la hora, avisa al encargado).

**Ejemplo mínimo:**

```js
import { ref, watch } from 'vue';

const cantidad = ref(0);

watch(cantidad, (nuevo, viejo) => {
    console.log(`Cambió de ${viejo} a ${nuevo}`);
});
```

**Dónde lo usamos en Ecofarma:**
- `src/components/layout/BaseNavbar.vue:24-31`: vigila la ruta actual (`ruta.fullPath`). Cuando cambia de página, cierra el menú móvil. Así, si el usuario tocó un link, el menú se cierra solo.
- `src/pages/ChatView.vue:100-113`: vigila la cantidad de mensajes. Cuando llega uno nuevo, baja el scroll hasta el final.

**Ojo con esto:** `watch` *reacciona* a un cambio; `computed` *calcula* un valor. Si lo que querés es un valor derivado, usá `computed`. Si lo que querés es una acción (llamar a una función, scrollear, navegar), usá `watch`.

---

## Esperar al momento justo

Vue no actualiza la pantalla al instante: junta varios cambios y los dibuja de una vez. Estas herramientas sirven para decir "hacelo cuando ya esté todo listo".

### queueMicrotask

**En una frase:** `queueMicrotask` programa una tarea para que corra apenas termine el código actual, antes de que el navegador dibuje.

**Analogía:** es como dejar una nota en la mesada que dice "cuando termines de cocinar, lavá los platos". No lo hacés ahora, pero tampoco esperás a la próxima comida.

**Ejemplo mínimo:**

```js
console.log('1');
queueMicrotask(() => console.log('3'));
console.log('2');
// imprime: 1, 2, 3
```

El `3` va al final, aunque esté escrito en el medio.

**Dónde lo usamos en Ecofarma:** `src/components/layout/BaseNavbar.vue:37-44`, en la función `cerrarMenu`. Se usa para cerrar el menú un poquito después de que termina el clic que lo disparó, para que ese mismo clic no choque con el cierre.

**Ojo con esto:** en el día a día es raro necesitarlo. Si ves uno, es un ajuste fino; no hace falta entenderlo al detalle para usar el componente.

---

### nextTick

**En una frase:** `nextTick` espera a que Vue termine de aplicar los cambios en pantalla, y recién ahí ejecuta tu código.

**Analogía:** es como esperar a que el mozo termine de servir la mesa antes de revisar si el plato quedó bien. Si mirás antes, todavía no está.

**Ejemplo mínimo:**

```js
import { nextTick } from 'vue';

mensajes.value.push(nuevo);      // agregás un mensaje a la lista
await nextTick();                // esperás a que aparezca en pantalla
hilo.value.scrollTop = hilo.value.scrollHeight; // ahora sí, bajás el scroll
```

**Dónde lo usamos en Ecofarma:**
- `src/pages/ChatView.vue:87`: después de agregar un mensaje, espera a que aparezca y baja el scroll.
- `src/components/ui/BaseModal.vue:300` y `:312`: espera a que el modal aparezca antes de mover el foco adentro.
- `src/components/layout/UserMenu.vue:48`: al abrir el menú, espera a que se dibuje antes de poner el foco en sus opciones.

**Ojo con esto:** si tocás el DOM justo después de cambiar un dato, muchas veces todavía no se actualizó. `nextTick` evita ese problema.

---

### new Promise

**En una frase:** una promesa (`Promise`) es un "ticket" de algo que va a pasar más tarde. Cuando eso pasa, el ticket se "resuelve" y avisa.

**Analogía:** es el número de turno en una pizzería. No tenés la pizza todavía, pero tenés el comprobante. Cuando la cocina termina, la llaman y podés retirarla. `await` es quedarte sentado esperando el llamado.

**Ejemplo mínimo:**

```js
const listo = new Promise((resolver) => {
    setTimeout(() => resolver('datos cargados'), 1000);
});

const resultado = await listo; // espera 1 segundo y recién después sigue
```

`resolver` es la función que llamás cuando "la pizza está lista".

**Dónde lo usamos en Ecofarma:** `src/composables/useAuth.js:19-36`.
- `sesionInicial`: se resuelve cuando ya sabemos si hay usuario logueado.
- `perfilListo`: se resuelve cuando ya cargamos los datos del perfil (si es admin, por ejemplo).

Después, el guard de rutas (`src/router/router.js:138` y `:149`) hace `await` de estas promesas. Así no decide si deja pasar a una página antes de saber quién es el usuario.

**Ojo con esto:** si una promesa nunca se resuelve, el `await` queda esperando para siempre. Por eso en `useAuth.js` hay funciones que vuelven a crear la promesa (`resetearEsperaPerfil`) cuando cambia la sesión.

---

## Avisos (warning)

**En una frase:** un *warning* es un aviso que **no frena** la aplicación. Algo podría estar mal, pero el programa sigue.

**Analogía:** es la luz amarilla del semáforo. Te avisa "ojo, algo pasa", pero podés seguir. El error es la luz roja: te frena.

En Ecofarma aparecen en dos lugares distintos:

1. **Aviso para desarrolladores (consola).** `src/lib/env.js:9`: si falta una variable de entorno en desarrollo, se escribe un `console.warn` en la consola del navegador. Solo lo ve quien programa.

   ```js
   console.warn(`Falta la variable de entorno ${nombre}`);
   ```

2. **Aviso para el usuario (pantalla).** `src/router/router.js:156`: si alguien sin permisos intenta entrar al panel de admin, aparece un mensaje amarillo en pantalla (`'advertencia'`) que dice "Esta sección es solo para administradores."

Vue también muestra sus propios warnings en la consola cuando algo se usa mal (por ejemplo, un componente que espera una prop y no la recibe). Si ves `[Vue warn]` en la consola, es un aviso de ese tipo.

**Ojo con esto:** un warning no es un bug que rompe la página, pero conviene leerlo: muchas veces explica por qué algo no funciona.

---

## Navegación

### router.push con name y params

**En una frase:** `router.push` te lleva a otra página. Con `name` la nombrás por su nombre; con `params` le pasás datos que van dentro de la dirección.

**Analogía:** es como decirle al taxista "llevame a la sucursal Centro" (name) en vez de darle la dirección completa a mano. Y si la sucursal necesita un número (el `:id`), lo pasás en `params`.

**Ejemplo mínimo:**

```js
router.push({ name: 'medicamento-detalle', params: { id: 7 } });
// equivale a ir a /medicamento/7
```

La ruta en `src/router/router.js:21` es `path: '/medicamento/:id'`. Ese `:id` es el hueco que `params` rellena.

**Dónde lo usamos en Ecofarma:** `src/components/medicamentos/MedicamentoCard.vue:49` y `:53`.

**Ojo con esto:** si usás `params`, tenés que usar `name`. Con `path` los `params` se ignoran. Por eso en el proyecto se ve `{ name: ... , params: ... }` y no `{ path: '/medicamento/' + id }`. Esta última forma funciona, pero hay que armar el texto a mano y es más fácil equivocarse.

---

### window.history.length y router.back

**En una frase:** `window.history.length` dice cuántas páginas hay guardadas en el historial del navegador (el botón "atrás"). `router.back()` vuelve a la página anterior.

**Analogía:** es como una pila de platos. Si hay platos en la pila, sacás el de arriba y volvés al anterior. Si la pila está vacía, no hay a qué volver, así que vas a un lugar seguro conocido.

**Dónde lo usamos en Ecofarma:** `src/pages/DeclaracionJuradaView.vue:7-13`:

```js
function volver() {
    if (window.history.length > 1) {
        router.back();        // hay páginas anteriores: volvemos
        return;
    }
    router.push({ name: 'recibir' }); // llegaron directo al link: vamos a un lugar conocido
}
```

**Ojo con esto:** `history.length` cuenta *todas* las páginas de la pestaña, también las de otros sitios. Si alguien llegó desde Google, `router.back()` lo devuelve a Google. Es un atajo simple; para una app más grande se usa una lógica más precisa.

---

### route.query.redirect

**En una frase:** es un dato que viaja en la dirección (después del `?`) para recordar a dónde querías ir antes de loguearte.

**Analogía:** es un post-it que dice "cuando vuelvas, seguí acá". Si pusiste el post-it, el que te atiende lo lee y te manda a esa página. Pero solo si la dirección es de esta casa: no te manda a otro edificio.

**Ejemplo de dirección:** `/login?redirect=/perfil/donaciones`

**Dónde lo usamos en Ecofarma:**
1. El guard de rutas (`src/router/router.js:141`) manda al login agregando el `redirect` si la persona no está logueada.
2. `src/pages/LoginView.vue:28-33` lo lee después de loguearse:

```js
const destino = route.query.redirect;
if (typeof destino === 'string' && destino.startsWith('/')) {
    router.push(destino);
} else {
    router.push({ name: 'catalogo' });
}
```

3. `src/pages/SolicitarMedicamentoView.vue:108` hace lo mismo cuando alguien intenta pedir un medicamento sin sesión.

**Ojo con esto:** el chequeo `startsWith('/')` es importante. Sin él, alguien podría armar un link `?redirect=https://sitio-falso.com` y, después de loguearse, la persona terminaría en un sitio ajeno. Solo se acepta una dirección que empieza con `/` (es decir, interna a la app).

---

## Rutas: por qué /admin se escribe así

Este es el bloque de `src/router/router.js:94-119`:

```js
{
    path: '/admin',
    component: () => import('../pages/AdminLayout.vue'),
    meta: { requiereSesion: true, requiereAdmin: true },
    children: [
        { path: '', redirect: { name: 'admin-donaciones' } },
        { path: 'donaciones', name: 'admin-donaciones', component: () => import('../pages/AdminDonacionesView.vue') },
        { path: 'vademecum', name: 'admin-vademecum', component: () => import('../pages/AdminVademecumView.vue') },
        { path: 'usuarios', name: 'admin-usuarios', component: () => import('../pages/AdminUsuariosView.vue') },
    ],
},
```

Lo vamos a leer pieza por pieza.

### `component: () => import(...)`: carga "perezosa"

**Analogía:** es como pedir un libro a la biblioteca solo cuando lo vas a leer, en lugar de cargar toda la biblioteca en tu casa al entrar al edificio.

Con `() => import(...)` el navegador descarga el código de la página recién cuando alguien entra. Así la primera carga de la app es más liviana. Todas las rutas del archivo usan este mismo patrón.

### `meta`: las etiquetas del paquete

**Analogía:** son stickers que pegás en un paquete: "frágil", "pesado", "no abrir sin firma". `meta` no hace nada por sí solo. Es el cartero (el guard `router.beforeEach` de `router.js:136`) el que lee la etiqueta y decide si entrega el paquete o lo frena.

- `requiereSesion: true`: hay que estar logueado.
- `requiereAdmin: true`: además hay que ser admin.

Por eso `meta` no aparece en el código de las páginas: vive en la ruta, y el guard se encarga.

### `children`: el marco y lo que va adentro

**Analogía:** es como una hoja con membrete. El membrete (la barra lateral, el título del panel) queda fijo. Lo que cambia es el texto del medio. En el código, `AdminLayout` es el membrete y tiene un `<RouterView>` (en `src/pages/AdminLayout.vue:117`) en el medio, donde se dibuja cada subpágina (donaciones, vademécum, usuarios).

### `path: ''` con `redirect`

**Analogía:** si alguien llega a la recepción del edificio sin decir a qué piso va, lo mandás al piso más usado.

Entonces `/admin` (sin nada más) se redirige a `/admin/donaciones`.

### Por qué la ruta padre no tiene `name`

**Analogía:** el membrete no es una página en sí: es el marco de varias. Nadie "va a ir al membrete"; van a una de sus hojas. Por eso la ruta padre no necesita nombre, y las páginas hijas sí (`admin-donaciones`, `admin-vademecum`, `admin-usuarios`), porque es con esos nombres que hacemos `router.push`.

---

## Para completar con el equipo

Temas que todavía no están en la guía y que conviene agregar en la próxima versión:

- [ ] Cómo funciona `v-model` con varios campos a la vez.
- [ ] `provide` / `inject` (la clase de `CLAVE_MODAL_EXITO`).
- [ ] `KeepAlive` en detalle (qué guarda y cuándo se borra).
- [ ] Props con valores por defecto y validación (`type`, `default`).
- [ ] Supabase: qué es el cliente, RLS (quién puede leer o escribir cada fila), Storage (fotos y recetas), Realtime (el chat) y las funciones de borde (`supabase/functions`).
- [ ] Por qué `crear-solicitud` y otras funciones usan una clave de servicio y el frontend no.
