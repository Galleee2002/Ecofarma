# Guía de estudio: Vue y Supabase en Ecofarma

Cada tema se lee en el mismo orden: qué problema resuelve, un bloque real del proyecto y el desglose de qué hace cada parte. Los contrastes aparecen solo cuando dos mecanismos se confunden en un parcial.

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

**Qué hace.** Un archivo `.vue` junta en un solo módulo la lógica (`<script setup>`), la estructura (`<template>`) y los estilos (`<style>`). Todo lo declarado en el script queda disponible en el template sin un `return`. `scoped` limita el CSS a los elementos de ese componente: Vue le agrega un atributo único, así un `p` de este archivo no pinta los `p` del resto de la app.

**Bloque.** `src/components/ui/BaseH1.vue` es el caso mínimo del proyecto. El título de las páginas no declara script porque no tiene estado: solo envuelve el texto que le pasa el padre.

```vue
<template>
    <h1 class="h1">
        <slot />
    </h1>
</template>
```

**Desglose.**

1. `<template>` es el HTML que Vue compila. No es un string: las directivas y las `{{ }}` se vuelven código que se vuelve a ejecutar cuando cambian los datos.
2. `class="h1"` apunta a una clase fija de `src/style.css`. El color primario no se repite en cada página.
3. `<slot />` es el hueco del texto. `<BaseH1>Notificaciones</BaseH1>` en `NotificacionesView.vue` mete esa palabra adentro del `h1`.
4. Sin `<script setup>`, el componente igual es válido: no toda pieza necesita estado. Cuando sí lo hay, las `const` del script se usan en el template por su nombre.

---

## Directivas de template

Una directiva es un atributo `v-*` (o su atajo) que le dice a Vue cómo crear, repetir, ocultar o conectar un nodo. El valor es una expresión de JavaScript evaluada contra el estado del componente.

### v-if, v-else-if y v-else

**Qué hace.** Eligen un solo nodo y sacan del DOM a los demás. Vue no los esconde con CSS: no los crea. Por eso un `v-if` falso no ocupa lugar, no se puede enfocar y no corre sus hooks. La cadena es excluyente: gana la primera condición verdadera.

**Bloque.** `src/pages/NotificacionesView.vue` elige el subtítulo según la carga y la cantidad de no leídas.

```vue
<p v-if="cargando || error !== ''" class="text-pretty text-muted">
    Enterate de los pedidos, mensajes y entregas de tus medicamentos.
</p>
<p v-else-if="noLeidas === 0" class="text-pretty text-muted">No tenés notificaciones nuevas.</p>
<p v-else class="text-pretty text-muted">
    Tenés
    <span class="font-semibold text-primary">
        {{ noLeidas }} {{ noLeidas === 1 ? 'notificación' : 'notificaciones' }}
    </span>
    {{ noLeidas === 1 ? 'nueva' : 'nuevas' }}
</p>
```

**Desglose.**

1. `v-if="cargando || error !== ''"` crea el primer párrafo mientras carga o hay error. En ese momento no existen los otros dos nodos.
2. `v-else-if` solo se evalúa si el `v-if` fue falso. Acá muestra el texto de “nada nuevo” cuando `noLeidas` es 0.
3. `v-else` es el resto: hay notificaciones sin leer. No lleva condición; hereda “todo lo anterior fue falso”.
4. `v-else` y `v-else-if` tienen que ser hermanos inmediatos del `v-if`. Si se mete otro elemento en el medio, Vue no arma la cadena.
5. `{{ noLeidas }}` interpola el número. En el archivo real también se elige el singular o el plural con un ternario dentro de las llaves.

### v-for y :key

**Qué hace.** Repiten un elemento por cada ítem de un array. `:key` le da a Vue una identidad estable: si la lista se reordena o se filtra, reutiliza el nodo correcto en vez de redibujar todo y perder el foco o el estado interno.

**Bloque.** `src/pages/PerfilDonacionesView.vue` lista las donaciones de la persona.

```vue
<TransitionGroup v-else name="perfil-lista" tag="ul" class="flex flex-col gap-3">
    <li
        v-for="donacion in donaciones"
        :key="donacion.id"
        class="rounded-md border border-line bg-surface p-4 shadow-sm"
    >
        <h2 class="text-balance break-words text-lg text-primary">{{ donacion.nombre_comercial }}</h2>
    </li>
</TransitionGroup>
```

**Desglose.**

1. `v-for="donacion in donaciones"` crea un `<li>` por elemento. `donacion` existe solo dentro de ese `<li>`.
2. `:key="donacion.id"` usa el uuid de la fila. El índice del array es una mala key si la lista se reordena: Vue asociaría el estado del nodo 0 con otro medicamento.
3. `v-else` en el `TransitionGroup` pertenece a la cadena de arriba (error, lista vacía, lista con datos). El `v-for` vive adentro, en cada ítem.
4. Sin key, al borrar una donación del medio Vue puede reciclar el DOM del ítem siguiente y la animación de salida se aplica al elemento equivocado.

### v-show

**Qué hace.** Oculta el elemento con `display: none` y lo deja montado. El estado interno, los listeners y el costo de crearlo se pagan una sola vez. Conviene cuando el nodo se abre y se cierra seguido.

**Bloque.** `src/components/ui/BaseInfoTip.vue` muestra el texto de ayuda sin destruir el panel en cada hover.

```vue
<Transition name="info-tip">
    <div
        v-show="abierto"
        :id="idPanel"
        @click="cerrar"
    >
        {{ texto }}
    </div>
</Transition>
```

**Desglose.**

1. `abierto` es un `ref` booleano. En `false`, el `div` sigue en el DOM con `display: none`.
2. `:id="idPanel"` sigue presente aunque esté oculto, así `aria-controls` del botón apunta a un id que existe.
3. `@click="cerrar"` también sigue registrado. Con `v-if`, ese listener se crearía y se destruiría en cada apertura.
4. La `Transition` anima la opacidad. `v-show` le deja el nodo vivo para entrar y salir.

**Contraste de parcial.** `v-if` no crea el nodo: no se puede medir, enfocar ni leer su id hasta que la condición es verdadera, y al pasar a verdadera corre `onMounted`. `v-show` siempre crea el nodo y solo cambia `display`. En Ecofarma el menú móvil de `BaseNavbar.vue` usa `v-if="menuAbierto"` porque, cerrado, no debe existir en el DOM; el tip de ayuda usa `v-show` porque se abre y se cierra todo el tiempo.

### v-model

**Qué hace.** Ata un dato del padre con un campo del hijo en las dos direcciones. Sobre un input nativo es azúcar de `:value` más `@input`. Sobre un componente es `:modelValue` más `@update:modelValue`. El argumento (`v-model:open`) cambia el nombre de la prop.

**Bloque.** `src/components/dni/CampoDni.vue` no escribe el DNI directo: lo limpia y avisa al padre.

```vue
const emit = defineEmits(['update:modelValue']);

function actualizar(valor) {
    const limpio = String(valor).replace(/\D/g, '').slice(0, 8);
    emit('update:modelValue', limpio);
}
```

```vue
<BaseInput
    :model-value="modelValue"
    @update:model-value="actualizar"
/>
```

El padre, en `RegistroView.vue`, lo usa así: `<CampoDni v-model="datos.dni" />`.

**Desglose.**

1. `modelValue` es la prop que llega desde `v-model`. En el template de Vue, `modelValue` se escribe `model-value`.
2. `emit('update:modelValue', limpio)` es la vuelta. Sin ese emit, el padre no se entera y el input “no escribe”.
3. `replace(/\D/g, '')` tira todo lo que no es dígito y `slice(0, 8)` corta en 8. El valor que sube al padre ya está normalizado.
4. `v-model:open` en `PerfilDonacionesView.vue` (`<BaseModal v-model:open="modalEliminarAbierto">`) usa la prop `open` y el evento `update:open`, no `modelValue`.

### v-bind y :

**Qué hace.** Pasan el resultado de una expresión a un atributo, una prop, una clase o un estilo. `:` es el atajo de `v-bind`. Sin los dos puntos, el atributo queda como texto literal.

**Bloque.** `src/components/medicamentos/GaleriaEnvase.vue` arma cada foto del envase.

```vue
<img
    :src="foto"
    :alt="textoFoto(indice)"
    :fetchpriority="indice === 0 ? 'high' : 'auto'"
    :loading="indice === 0 ? 'eager' : 'lazy'"
/>
```

**Desglose.**

1. `:src="foto"` evalúa la URL. `src="foto"` mostraría la cadena `"foto"`, no la imagen.
2. `:alt="textoFoto(indice)"` llama una función por cada foto. El alt no es el mismo para la primera y para las siguientes.
3. Los ternarios eligen prioridad y carga: la primera foto se pide ya; el resto espera. Son atributos HTML normales, pero el valor sale de JavaScript.
4. `:class` y `:style` aceptan objeto, array o string. En `BaseNavbar.vue`, `:class="[sticky ? 'sticky top-0' : 'relative', claro ? '...' : '...']"` junta dos decisiones en un array.

### v-on y @

**Qué hace.** Escuchan un evento del DOM o un evento emitido por un hijo y corren una función o una expresión. `@` es el atajo de `v-on`. Los modificadores se encadenan con punto y cambian cuándo o cómo corre el listener.

**Bloque.** `src/pages/LoginView.vue` manda el formulario sin recargar la página.

```vue
<form class="flex flex-col gap-4" @submit.prevent="ingresar">
```

**Desglose.**

1. `@submit` escucha el submit del formulario (botón, o Enter en un campo).
2. `.prevent` llama a `event.preventDefault()` antes de `ingresar`. Sin eso, el navegador recarga la página y se pierde el estado de Vue.
3. `"ingresar"` es la función del script. También se puede escribir una expresión, como `@click="contador++"`, pero en el proyecto casi siempre es una función con nombre.

Los otros modificadores que usa el proyecto:

1. **`.stop`** corta la propagación (`stopPropagation`). En `BaseModal.vue`, el fondo cierra el modal con `@click="alClicFondo"` y el panel hace `@click.stop`. Sin `.stop`, un click en el panel sube al fondo y cierra el modal. El mismo patrón está en `BaseInfoTip.vue` (`@click.stop="alternar"`) para que el click del botón no llegue a un padre que también escucha clicks.
2. **`.esc`** filtra la tecla Escape. `BaseNavbar.vue` tiene `@keydown.esc="cerrarMenu"` en el `<header>`: cualquier otra tecla no llama a `cerrarMenu`.
3. **`.passive`** le dice al navegador que el listener no va a cancelar el gesto, así el scroll no espera a JavaScript. `GaleriaEnvase.vue` usa `@scroll.passive="alScroll"` en el carrusel. Un listener de `scroll` o `touchmove` sin `.passive` puede trabar el desplazamiento.
4. **`.capture`** escucha en la fase de captura, de afuera hacia adentro, antes que el hijo. `CampoDni.vue` pone `@invalid.capture="mensajeNativo"` en el `div` padre. El comentario del archivo lo dice: se captura antes que el `invalid` de `BaseInput` para mostrar el mensaje del DNI y no el genérico.

---

## Cómo se pasan datos entre componentes

Los datos bajan con props. Los avisos suben con eventos. Para no pasar lo mismo por cinco niveles, `provide` / `inject` saltea a los intermedios. Los atributos que el hijo no declaró caen en `$attrs`.

### defineProps

**Qué hace.** Declara el contrato del componente: qué datos acepta, de qué tipo, si son obligatorios y cuál es el default. En `<script setup>` la macro no se importa. Las props son de solo lectura: el hijo no las reasigna.

**Bloque.** `src/components/dni/CampoDni.vue`.

```js
const props = defineProps({
    id: { type: String, required: true },
    modelValue: { type: String, default: '' },
    label: { type: String, default: 'DNI' },
    disabled: { type: Boolean, default: false },
    required: { type: Boolean, default: false },
});
```

**Desglose.**

1. `id` es obligatorio. Si el padre no lo pasa, Vue avisa en desarrollo. Hace falta porque el componente busca el input con `document.getElementById(props.id)`.
2. `modelValue` arranca en `''`. El padre puede no mandar valor inicial y el campo igual existe.
3. `type` no convierte solo: documenta y, en desarrollo, avisa si llega un número donde se esperaba un string.
4. `props.id` se usa en el script. En el template se puede escribir `id` directo, sin el prefijo `props.`.
5. Una prop no se muta. `CampoDni` emite el valor nuevo; quien es dueño de `datos.dni` es `RegistroView`.

### defineEmits

**Qué hace.** Declara los eventos que el hijo puede avisarle al padre. Documenta el contrato y, si se emite un nombre no declarado, Vue avisa en desarrollo.

**Bloque.** El mismo `CampoDni.vue` emite el valor limpio. `ValidacionReceta.vue` emite otro nombre cuando el admin termina:

```js
const emit = defineEmits(['update:modelValue']);
emit('update:modelValue', limpio);
```

```js
const emit = defineEmits(['resuelta']);
```

**Desglose.**

1. `defineEmits` devuelve la función `emit`. El primer argumento es el nombre; el segundo, el payload.
2. `update:modelValue` es el nombre que `v-model` escucha. No es un evento del DOM.
3. `resuelta` es un evento de dominio: el padre (`AdminDonacionDetalleView`) se entera de que la receta ya se resolvió y puede recargar. El hijo no navega ni toca la lista del padre.
4. El padre lo escucha con `@resuelta="..."`. El `@` de un evento del hijo y el `@click` de un click nativo usan la misma sintaxis.

### defineOptions

**Qué hace.** Agrega opciones que `<script setup>` no declara solo, sobre todo `name` e `inheritAttrs`. El `name` tiene que coincidir con el nombre del archivo cuando `KeepAlive` filtra por `include`.

**Bloque.** `src/pages/DonarView.vue` y `src/components/ui/BaseModal.vue`.

```js
defineOptions({
    name: 'DonarView',
});
```

```js
defineOptions({
    inheritAttrs: false,
});
```

**Desglose.**

1. `name: 'DonarView'` es el nombre con el que `App.vue` incluye la vista en `KeepAlive`. Si no coincide, al salir de `/donar` Vue destruye el formulario y se pierde el borrador.
2. `inheritAttrs: false` impide que Vue copie al nodo raíz los atributos que el padre pasó y el hijo no declaró como props. `BaseModal` los aplica a mano sobre el `<dialog>`, que no es el único nodo raíz.
3. Sin esa opción, un `class` o un `id` del padre caería en el fragmento raíz y no en el diálogo.

### $attrs, useAttrs y useSlots

**Qué hace.** `$attrs` junta atributos y listeners que el padre pasó y que no son props declaradas. `useAttrs()` es lo mismo, usable en el script y reactivo. `useSlots()` dice si el padre llenó un slot, también desde el script. En el template se puede mirar `$slots`.

**Bloque.** `src/components/ui/BaseModal.vue`.

```js
defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const slots = useSlots();
```

```vue
<dialog ref="nodoDialogo" v-bind="attrs">
    <header v-if="$slots.header || muestraEncabezadoPorDefecto">
        <slot name="header" />
    </header>
    <div v-if="$slots.default">
        <slot />
    </div>
    <div v-if="$slots.footer">
        <slot name="footer" />
    </div>
</dialog>
```

**Desglose.**

1. `inheritAttrs: false` frena el vuelco automático. Si no, los attrs caerían en un nodo que no es el diálogo.
2. `v-bind="attrs"` los copia todos al `<dialog>`: class, id, listeners. Un solo binding reemplaza declarar cada atributo.
3. `useSlots()` en el script (`typeof slots.header !== 'function'`) decide si el encabezado lo arma el componente o lo trajo el padre. Una función presente significa que el slot está lleno.
4. `$slots.footer` en el template evita un `div` de pie vacío cuando el padre no pasó `#footer`.
5. Fallbacks y attrs no se pisan: las props declaradas no entran en `$attrs`. `open`, `title` y `variant` son props; un `class` suelto sí es attr.

### provide e inject

**Qué hace.** Un ancestro publica un valor con una clave y cualquier descendiente lo lee, sin pasarlo por las props de los componentes del medio. En Ecofarma la clave es un `Symbol`, así no choca con un string de otra librería.

**Bloque.** `src/App.vue` publica el modal. `src/pages/DonarView.vue` lo usa.

```js
provide(CLAVE_MODAL_EXITO, { mostrar });
```

```js
const { mostrar: mostrarModalExito } = inject(CLAVE_MODAL_EXITO);
```

**Desglose.**

1. `mostrar` es la función de `useModalExito`. App publica la función, no el booleano: la página pide “mostrá este texto” y App es dueña de `abierto`, `titulo` y `detalle`.
2. `CLAVE_MODAL_EXITO` vive en `src/constants/symbols.js`. Padre e hijo tienen que importar el mismo Symbol.
3. El `inject` devuelve el objeto. Renombrar `mostrar` a `mostrarModalExito` evita pisar otro `mostrar` local.
4. Si una página hace `inject` fuera del árbol de App, el valor es `undefined` y llamar a `mostrar` tira error. Por eso el modal se provee en la raíz, no en una página.
5. No reemplaza a las props cuando el dato es de un padre directo. Se usa porque muchas páginas, a distinta profundidad, necesitan el mismo modal.

---

## Slots

Un slot es un hueco en el template del hijo. El padre lo llena con su propio HTML. El hijo decide dónde va; el padre decide qué va.

### Slot por defecto

**Qué hace.** Recibe lo que el padre escribe entre las etiquetas del componente, sin `name`.

**Bloque.** `src/components/ui/BaseButton.vue` deja el texto (y a veces un ícono) en manos del padre. `NotificacionesView.vue` lo llena.

```vue
<slot />
```

```vue
<BaseButton variant="ghost" size="sm" @click="marcarTodas">
    Marcar todas como leídas
</BaseButton>
```

**Desglose.**

1. `<slot />` marca el punto de inserción. El botón aporta estilos, `type` y el spinner de carga; el texto no está hardcodeado.
2. El contenido del padre se compila en el padre: ahí `marcarTodas` y las variables del padre existen. El hijo no ve esas variables.
3. Se puede pasar más de un nodo. Todo lo que esté entre las etiquetas cae en el mismo slot.

### Slot con fallback

**Qué hace.** Muestra un contenido de respaldo cuando el padre no pasa nada. El fallback se escribe entre `<slot>` y `</slot>`.

**Bloque.** `src/components/ui/BaseCheckbox.vue`.

```vue
<slot>
    {{ label }}
</slot>
```

**Desglose.**

1. Si el padre escribe `<BaseCheckbox label="Acepto" />` y no pone hijos, se ve el texto de `label`.
2. Si el padre pone HTML adentro (`<BaseCheckbox>Leí la <a>declaración</a></BaseCheckbox>`), ese HTML reemplaza al `{{ label }}`.
3. El fallback se evalúa en el hijo. Por eso puede usar la prop `label`. El contenido del padre, en cambio, se evalúa en el padre.
4. `BaseModal` hace lo mismo con `#header`: si el padre no manda encabezado, el modal arma eyebrow, título y descripción con sus props.

### Slot nombrado

**Qué hace.** Distingue varios huecos. El hijo les pone `name`. El padre los llena con `<template #nombre>`, que es el atajo de `v-slot:nombre`.

**Bloque.** `src/pages/PerfilDonacionesView.vue` llena solo el pie del modal. El cuerpo es el alert suelto, que cae en el slot por defecto.

```vue
<BaseModal title="Eliminar donación">
    <BaseAlert v-if="errorEliminar !== ''" variant="error" :message="errorEliminar" />
    <template #footer>
        <BaseButton variant="outline" @click="modalEliminarAbierto = false">
            No, volver
        </BaseButton>
    </template>
</BaseModal>
```

**Desglose.**

1. Lo que no está en un `<template #...>` va al slot sin nombre (`<slot />` del modal).
2. `#footer` entra en `<slot name="footer" />`. El modal lo pone abajo, con las clases del pie, sin que la página conozca ese layout.
3. `#` es obligatorio en el template del padre. `name="footer"` vive en el hijo.
4. `BaseNavbar.vue` tiene varios: `brand`, `desktop-navigation`, `actions`, `mobile-navigation`. Cada zona del header se reemplaza sin reescribir el header.

### Slot con scope

**Qué hace.** El hijo le pasa datos al contenido que el padre inserta. El padre los recibe como argumentos de la función del slot. Así el padre arma el HTML, pero usa una función que solo el hijo sabe implementar.

**Bloque.** `src/components/ui/ModalExito.vue`.

```vue
<slot name="acciones" :cerrar="iniciarCierre">
    <BaseButton @click="iniciarCierre">Volver</BaseButton>
</slot>
```

Un padre que quiera otro botón lo recibe así:

```vue
<template #acciones="{ cerrar }">
    <BaseButton @click="cerrar">Entendido</BaseButton>
</template>
```

**Desglose.**

1. `:cerrar="iniciarCierre"` publica la función del hijo con el nombre `cerrar`. No es una prop del componente: existe solo dentro de ese slot.
2. `{ cerrar }` en el padre desestructura ese objeto. El click llama a `iniciarCierre`, que anima la salida y recién después emite el cierre.
3. El botón “Volver” es el fallback. Si el padre llena `#acciones`, ese fallback no se renderiza.
4. Sin el scope, el padre tendría que emitir un evento o duplicar la lógica de cierre (timers, foco, scroll). El slot le presta la función ya armada.

---

## Datos que reaccionan solos

Vue rastrea qué datos se leyeron durante el render. Si uno de esos datos cambia, vuelve a dibujar solo lo que dependía de él. Para que un valor entre en ese rastreo tiene que ser un `ref` o un `reactive`.

### ref y reactive

**Qué hace.** `ref` envuelve un valor (número, string, objeto, array) en un objeto `{ value }`. En el script se lee y se escribe `.value`. En el template, Vue lo desenvuelve solo. `reactive` convierte un objeto en un proxy: se muta sin `.value`, pero no sirve para reemplazar el objeto entero ni para primitivos.

**Bloque.** Ecofarma guarda el estado con `ref`. `src/composables/useAuth.js` y `src/pages/RegistroView.vue`:

```js
const sesion = ref(null);
const perfil = ref(null);

const datos = ref({
    name: '',
    dni: '',
    email: '',
    password: '',
});
```

```js
sesion.value = nuevaSesion;
datos.value.provincia = valor;
```

`reactive` no aparece en el repositorio. La forma equivalente, solo para comparar, sería `const datos = reactive({ name: '', dni: '' })` y después `datos.dni = '12345678'` sin `.value`.

**Desglose.**

1. `ref(null)` crea la caja. `sesion` no es la sesión: `sesion.value` lo es. Olvidar `.value` en el script asigna sobre la caja y el template no se entera del dato nuevo.
2. En el template se escribe `sesion`, no `sesion.value`. Si se escribe `.value` en el template, se lee la propiedad de la sesión y suele dar `undefined`.
3. `datos.value.provincia = valor` muta una propiedad del objeto que está adentro del ref. Vue la detecta. Reemplazar el objeto (`datos.value = { ...datos.value, provincia: valor }`) también funciona con `ref`.
4. Pasar un `ref` a una función lo pasa por referencia: quien tenga la misma caja ve el cambio. Por eso el `ref` de `useAuth` vive fuera de la función (ver más abajo).

**Contraste de parcial.** `ref` sirve para cualquier valor y se reasigna (`sesion.value = null`). `reactive` solo envuelve objetos; si se reemplaza la variable (`datos = { ... }`), se pierde el proxy y la pantalla no se actualiza. En un objeto guardado con `ref`, hay que acordarse de `.value` solo en el script. Ecofarma eligió `ref` para todo, incluso para los objetos de formulario.

### computed

**Qué hace.** Deriva un valor de otros datos reactivos y lo cachea. Se recalcula cuando cambia alguna dependencia que leyó, no en cada render. No se le asigna: si hace falta escribir, el dato de origen es un `ref`.

**Bloque.** `src/pages/RegistroView.vue` arma el texto del botón según el paso y las cargas. `src/App.vue` deriva el id del usuario logueado.

```js
const textoBoton = computed(() => {
    if (paso.value === 4) {
        if (enviandoDni.value) {
            return 'Enviando...';
        }
        return 'Enviar para verificación';
    }
    if (cargando.value) {
        return 'Creando cuenta...';
    }
    return 'Crear cuenta';
});
```

```js
const usuarioId = computed(() => (sesion.value === null ? null : sesion.value.user.id));
```

**Desglose.**

1. La función no recibe argumentos. Vue anota qué `.value` se leyeron: `paso`, `enviandoDni`, `cargando`.
2. Mientras esas dependencias no cambien, leer `textoBoton.value` devuelve el string cacheado y no vuelve a entrar a la función.
3. En el template se usa `textoBoton`, sin `.value`.
4. `usuarioId` existe para que el `watch` de App tenga una sola dependencia. Mirar `sesion.value.user.id` a mano en un watch es más frágil cuando `sesion` es `null`.
5. Poner un `await` o un `console.log` con efecto adentro de un computed está mal: puede no correr cuando se espera, porque el cache se salta la función.

### watch

**Qué hace.** Corre un efecto cada vez que cambia una fuente. A diferencia del computed, no devuelve un valor para el template: sirve para sincronizar algo externo o para reaccionar con una acción (pedir datos, cerrar un menú, validar un campo).

**Bloque.** `src/App.vue` prende y apaga las notificaciones según haya sesión. `src/pages/RegistroView.vue` revalida la confirmación de contraseña.

```js
watch(
    usuarioId,
    (id) => {
        if (id === null) {
            detenerNotificaciones();
            return;
        }
        iniciarNotificaciones(id);
    },
    { immediate: true },
);
```

```js
watch(
    [passwordConfirmacion, () => datos.value.password],
    () => {
        sincronizarConfirmacion();
    },
);
```

**Desglose.**

1. La fuente puede ser un `ref`, un `computed`, un getter o un array de fuentes. `usuarioId` es un computed: el watch se dispara cuando cambia el id, no cuando cambia otro campo de la sesión.
2. El callback recibe el valor nuevo y, si se pide, el anterior. Acá solo usa el id nuevo.
3. `{ immediate: true }` corre el callback ya en el setup, no espera al primer cambio. Sin eso, un usuario que entra con la sesión ya cargada no suscribiría las notificaciones hasta que el id cambie.
4. El array de `RegistroView` observa dos fuentes. El getter `() => datos.value.password` hace falta porque `datos.value.password` es una propiedad: pasarla pelada copiaría el string del momento y no seguiría siendo reactiva.
5. `sincronizarConfirmacion` toca el DOM (`setCustomValidity`). Eso es un efecto, no un valor derivado: va en un watch, no en un computed.

### Estado compartido fuera de un componente

**Qué hace.** Un `ref` creado a nivel de módulo es un singleton: todos los que importan el composable reciben la misma caja. Un `ref` creado adentro de la función nace de nuevo en cada llamada.

**Bloque.** `src/composables/useAuth.js`.

```js
const sesion = ref(null);
const perfil = ref(null);

export default function useAuth() {
    return { sesion, perfil };
}
```

`useNotificaciones.js` hace lo mismo con `notificaciones` y lo dice en un comentario: la campanita, la página y el chat leen la misma lista. `useToast.js` guarda `toasts` afuera por la misma razón. `useMedicamentos` crea `medicamentos` adentro de la función: cada página tiene su propia lista.

**Desglose.**

1. El módulo se evalúa una vez. `sesion` se crea una vez, no una vez por componente.
2. `App.vue`, el router y `LoginView` importan `useAuth` y ven el mismo `sesion.value`. Si cada uno tuviera su ref, el guard no vería el login que acaba de hacer la página.
3. Devolver la caja, no `sesion.value`, mantiene la reactividad. Si se devolviera el valor pelado, el padre se quedaría con `null` para siempre.
4. El estado de página (el formulario de donar, la lista del catálogo) va adentro de la función. Compartirlo a nivel de módulo mezclaría los datos de dos pantallas.

---

## Ciclo de vida

Los hooks registran una función que Vue llama en un momento del componente. En `<script setup>` se llaman en la raíz del setup, no dentro de un `if` ni de un callback tardío: Vue tiene que anotarlos mientras crea la instancia.

### onMounted

**Qué hace.** Corre después de que el componente se insertó en el DOM. Ahí ya existen los template refs y tiene sentido pedir datos o medir un nodo.

**Bloque.** `src/pages/RegistroView.vue` y `src/components/layout/UserMenu.vue`.

```js
onMounted(() => {
    cargarProvincias();
});
```

```js
onMounted(() => {
    document.addEventListener('pointerdown', cerrarAlHacerClickFuera);
});
```

**Desglose.**

1. `cargarProvincias` pega a la API de georef. Hacerlo en el setup también funcionaría, pero el hook deja explícito que es un efecto de “la pantalla ya está”.
2. El listener de `document` no puede vivir en el template: el template solo escucha eventos de sus propios nodos. `onMounted` es el lugar para suscribirse al documento.
3. Ese listener hay que sacarlo en el hook simétrico. Si no, al destruir el menú el callback sigue corriendo y apunta a un componente muerto.

### onBeforeUnmount

**Qué hace.** Corre cuando el componente todavía está en el DOM, justo antes de que Vue lo saque. Sirve para cortar timers, listeners y previews que el propio nodo todavía necesita un instante.

**Bloque.** `src/components/ui/BaseModal.vue` y `src/composables/useGeoref.js`.

```js
onBeforeUnmount(() => {
    if (temporizadorSalida !== null) {
        clearTimeout(temporizadorSalida);
        temporizadorSalida = null;
    }
    restaurarScroll();
    const dialogo = nodoDialogo.value;
    if (dialogo && dialogo.open) {
        dialogo.close();
    }
});
```

```js
onBeforeUnmount(() => {
    pedidoLocalidad += 1;
});
```

**Desglose.**

1. `clearTimeout` evita que la animación de salida llame a un callback cuando el modal ya no existe.
2. `restaurarScroll` devuelve el `overflow` del `body`. Si el modal se cierra por navegación y no por su botón, sin este hook la página queda sin scroll.
3. `nodoDialogo.value` todavía apunta al `<dialog>`: por eso el hook es `onBefore` y no `onUnmounted`. En el unmounted el ref ya es `null`.
4. En georef, sumar `pedidoLocalidad` invalida el pedido en vuelo. Cuando la respuesta llega, el id no coincide y no escribe localidades en un componente que se está yendo.

### onUnmounted

**Qué hace.** Corre después de sacar el componente del DOM. Los template refs ya son `null`. Queda limpiar suscripciones que no necesitan el nodo.

**Bloque.** `src/pages/AdminLayout.vue` y `src/composables/useMensajes.js`.

```js
onUnmounted(() => {
    consultaEscritorio.removeEventListener('change', alCambiarViewport);
    if (panelAbierto.value) {
        restaurarScroll();
    }
});
```

```js
onUnmounted(() => {
    dejarDeEscuchar();
});
```

**Desglose.**

1. `matchMedia` dispara `change` aunque el layout de admin ya no esté. Sin `removeEventListener`, cada visita a `/admin` suma otro listener.
2. `dejarDeEscuchar` llama a `supabase.removeChannel`. Si el chat se queda suscrito, al volver a entrar habría dos canales y los mensajes se duplicarían.
3. El hook está dentro de `useMensajes`, no en la página. El composable que abre la suscripción es el que la cierra. La página no tiene que acordarse.

### onActivated

**Qué hace.** Corre cuando un componente cacheado por `KeepAlive` vuelve a mostrarse. En esa vuelta `onMounted` no se repite: el componente no se destruyó, solo estuvo oculto.

**Bloque.** `src/pages/RegistroView.vue`.

```js
onActivated(async () => {
    await esperarPerfil();
    if (necesitaFotosDni(perfil.value)) {
        paso.value = 4;
    }
});
```

**Desglose.**

1. `RegistroView` está en la lista de `KeepAlive` de `App.vue`. Salir y volver no resetea el paso ni los campos.
2. `esperarPerfil` espera la promesa de `useAuth`. Sin ese await, `perfil.value` puede seguir en `null` y el `if` no manda al paso 4.
3. `necesitaFotosDni` es verdadero si el DNI fue rechazado o está pendiente y todavía no hay fotos. El guard del router manda a esa persona a `/registro`; este hook la deja en el paso de las fotos, no en el paso 1.
4. Asignar `paso.value = 4` alcanza para cambiar la pantalla porque `paso` es un `ref` y el template depende de él.

**Contraste de parcial.** `onMounted` corre una vez por creación. Con `KeepAlive`, la segunda visita no monta de nuevo, así que un “cargá esto al entrar” puesto solo en `onMounted` no se repite. `onActivated` sí corre en cada vuelta, incluida la primera. `RegistroView` parte el trabajo: las provincias se piden en `onMounted` (alcanza una vez) y el salto al paso 4 se revisa en `onActivated` (hay que mirarlo cada vez que la vista reaparece).

---

## Esperar al momento justo

JavaScript sigue corriendo mientras Vue anota los cambios. El DOM nuevo aparece después, en un tick. Estas tres herramientas eligen en qué momento de esa cola corre el código.

### nextTick

**Qué hace.** Devuelve una promesa que se resuelve cuando Vue ya aplicó al DOM los cambios reactivos pendientes. Se usa para medir o enfocar un nodo que el cambio acaba de crear.

**Bloque.** `src/components/layout/UserMenu.vue`.

```js
async function alternarMenu() {
    abierto.value = !abierto.value;
    if (abierto.value) {
        await nextTick();
        enfocarElemento(0);
    }
}
```

**Desglose.**

1. `abierto.value = !abierto.value` marca el menú como abierto. El `v-if` del menú todavía no insertó los ítems: Vue agrupa las escrituras y pinta después.
2. `await nextTick()` suelta el hilo hasta ese pintado. Recién ahí `querySelectorAll('[role="menuitem"]')` encuentra nodos.
3. `enfocarElemento(0)` mueve el foco al primer ítem. Sin el await, la lista está vacía y el foco no se mueve.
4. El `if` evita esperar un tick cuando el menú se está cerrando: no hay nada que enfocar.

### queueMicrotask

**Qué hace.** Encola una función para que corra cuando termine el código sincrónico actual y antes de que el navegador pinte. No espera a Vue. Sirve para correr un cambio de estado después del evento que todavía se está propagando.

**Bloque.** `src/components/layout/BaseNavbar.vue`.

```js
function cerrarMenu() {
    if (!menuAbierto.value) {
        return;
    }
    queueMicrotask(() => {
        menuAbierto.value = false;
    });
}
```

El menú móvil tiene `@click="cerrarMenu"` en el contenedor. Los links de adentro viven en ese contenedor.

**Desglose.**

1. El click nace en el link y sube hasta el `div` del menú, que llama a `cerrarMenu`.
2. Si `menuAbierto` pasara a `false` en el mismo turno, Vue sacaría el menú del DOM (`v-if`) antes de que el click termine de llegar al `RouterLink`. El link no navegaría.
3. `queueMicrotask` corre la asignación cuando el click ya se despachó y antes del próximo paint. La navegación ocurre; después el menú se cierra.
4. El `if` inicial no hace nada si el menú ya estaba cerrado. No encola microtareas de más.

**Contraste de parcial.** `nextTick` espera el render de Vue: hace falta cuando el código va a leer el DOM nuevo (`enfocarElemento`, `scrollHeight`). `queueMicrotask` no espera a Vue: corre apenas termina el turno actual, a propósito antes de que Vue destruya el nodo. Usar `nextTick` en `cerrarMenu` cerraría el menú tarde (se vería un frame de más). Usar `queueMicrotask` en `alternarMenu` enfocaría antes de que los ítems existan.

### new Promise

**Qué hace.** Representa un resultado que todavía no está. `new Promise` recibe un ejecutor con `resolver` y `rechazar`. `await` pausa la función async hasta que alguien llama a `resolver`. La promesa se puede guardar y esperar más tarde, desde otro archivo.

**Bloque.** `src/composables/useAuth.js`. El guard del router no puede leer `sesion` hasta que Supabase diga si había una sesión guardada.

```js
let resolverSesionInicial;
const sesionInicial = new Promise((resolver) => {
    resolverSesionInicial = resolver;
});

function iniciarAuth() {
    suscribirAuth((evento, nuevaSesion) => {
        actualizarSesion(nuevaSesion);
        if (evento === 'INITIAL_SESSION') {
            resolverSesionInicial();
        }
    });
}

function esperarSesionInicial() {
    iniciarAuth();
    return sesionInicial;
}
```

**Desglose.**

1. El ejecutor corre ya, de forma sincrónica. Ahí se guarda `resolver` en una variable. La promesa queda pendiente: nadie la resolvió todavía.
2. `suscribirAuth` es `supabase.auth.onAuthStateChange`. El primer evento útil es `INITIAL_SESSION`.
3. `resolverSesionInicial()` cumple la promesa sin valor. No importa el dato: importa que ya se puede leer `sesion.value`.
4. `esperarSesionInicial` devuelve siempre la misma promesa. El guard, y cualquiera que llegue después, esperan lo mismo. Una promesa resuelta se puede volver a esperar: el `await` sigue de inmediato.
5. `perfilListo` es otra promesa del mismo archivo, y esa sí se recrea con `new Promise` cuando cambia el usuario (`resetearEsperaPerfil`). La de la sesión inicial no: la sesión inicial ocurre una sola vez por carga de la app.

---

## Referencias al DOM (template refs)

**Qué hace.** Un `ref` con el mismo nombre que el atributo `ref` del template apunta al elemento DOM (o a la instancia del componente hijo) después del montaje. Antes, y cuando un `v-if` lo saca, el valor es `null`.

**Bloque.** `src/pages/ChatView.vue`.

```js
const hilo = ref(null);

function irAlFinal() {
    nextTick(() => {
        const nodo = hilo.value;
        if (nodo === null) {
            return;
        }
        const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        nodo.scrollTo({
            top: nodo.scrollHeight,
            behavior: reducido ? 'auto' : 'smooth',
        });
    });
}
```

```vue
<div ref="hilo" class="flex min-h-64 flex-col overflow-y-auto p-3">
```

**Desglose.**

1. `ref="hilo"` no es una prop. Vue asigna el nodo a la caja `hilo` cuando el `div` se monta.
2. `hilo.value` en el script es el elemento. Tiene `scrollTo` y `scrollHeight`, que no existen en un objeto de Vue.
3. El `if (nodo === null)` cubre el momento en que el chat todavía no pintó, o el `v-if` de la página lo ocultó.
4. `nextTick` hace falta si se llama a `irAlFinal` en el mismo turno en que se hizo `mensajes.value.push`: la altura nueva todavía no está medida.
5. `UserMenu.vue` usa el mismo mecanismo con `ref="raiz"` para `raiz.value.contains(evento.target)`: saber si el click cayó adentro del menú. Sin el nodo real, `contains` no existe.

---

## Componentes integrados de Vue

Vue trae componentes que no se importan: `<component>`, `<KeepAlive>`, `<Transition>`, `<TransitionGroup>` y `<Teleport>`.

### component :is

**Qué hace.** Renderiza el componente (o el elemento) que diga `:is`. El valor puede cambiar en el tiempo. Sirve para un ícono o una página que no se conocen al escribir el template.

**Bloque.** `src/App.vue` pinta la página de la ruta. `src/pages/AdminLayout.vue` pinta el ícono de cada sección.

```vue
<RouterView v-slot="{ Component }">
    <KeepAlive :include="vistasConBorrador">
        <component :is="Component" />
    </KeepAlive>
</RouterView>
```

```vue
<component :is="seccion.icono" class="shrink-0 text-icon" :size="20" />
```

`seccion.icono` es un componente de Lucide (`Package`, `BookOpen`, `Users`), no un string.

**Desglose.**

1. `RouterView` llama al slot con el componente de la ruta actual. `Component` cambia al navegar.
2. `<component :is="Component" />` lo monta. No se puede escribir `<Component />` variable en el template sin este componente.
3. En el admin, `:is="seccion.icono"` evita un `v-if` por cada ícono. `:size="20"` es una prop del ícono, igual que si se escribiera `<Package :size="20" />`.
4. Si `:is` es `null`, no se renderiza nada.

### KeepAlive

**Qué hace.** Guarda en memoria la instancia de un componente dinámico cuando se lo reemplaza, en vez de destruirla. El estado (refs, formulario, paso del wizard) sobrevive. `include` es una lista blanca de `name`.

**Bloque.** `src/App.vue`.

```js
const vistasConBorrador = ['RegistroView', 'DonarView', 'MedicamentoDetalleView'];
```

```vue
<KeepAlive :include="vistasConBorrador">
    <component :is="Component" />
</KeepAlive>
```

`RegistroView` y `DonarView` declaran ese nombre con `defineOptions`.

**Desglose.**

1. Solo se cachean esas tres. El resto de las páginas se destruye al salir: no se acumula memoria de todo el sitio.
2. El `name` tiene que ser exacto. Si `DonarView.vue` no tuviera `defineOptions({ name: 'DonarView' })`, `include` no la reconocería y el formulario se perdería al ir al catálogo y volver.
3. Al reactivar, corre `onActivated`, no un segundo `onMounted`.
4. El hijo directo de `KeepAlive` tiene que ser un solo componente dinámico. Por eso está envuelto el `<component>`, no el `RouterView` entero.

### Transition y TransitionGroup

**Qué hace.** `<Transition>` anima un elemento que entra o sale (`v-if` / `v-show`). `<TransitionGroup>` hace lo mismo con una lista: cada hijo con key puede entrar, salir o moverse. Las clases CSS salen del `name`: `modal-enter-active`, `modal-leave-active`, y para el grupo también `*-move`.

**Bloque.** `src/components/ui/BaseModal.vue` y `src/pages/ChatView.vue`.

```vue
<Transition name="modal" @after-leave="alTerminarSalida">
    <div v-if="visible" @click="alClicFondo">
        ...
    </div>
</Transition>
```

```vue
<TransitionGroup v-else name="chat-mensaje" tag="ol" class="flex flex-col gap-3">
    <li v-for="mensaje in mensajes" :key="mensaje.id">
        {{ mensaje.mensaje }}
    </li>
</TransitionGroup>
```

**Desglose.**

1. `name="modal"` busca en el CSS `.modal-enter-active` y `.modal-leave-active`. El `<style scoped>` de `BaseModal.vue` define la opacidad y la escala.
2. `@after-leave` corre cuando la animación de salida terminó. El modal espera ese momento para cerrar el `<dialog>` nativo. Cerrarlo antes corta la animación.
3. `v-if="visible"` es el gatillo. `<Transition>` no anima si el nodo no aparece o desaparece.
4. `tag="ol"` es el elemento real que `TransitionGroup` renderiza. Sin tag, el grupo no envuelve y la lista perdería la semántica de `<ol>`.
5. `:key="mensaje.id"` es obligatoria para que el grupo sepa qué ítem entró, salió o se movió. Sin key no hay animación por ítem.

### Teleport

**Qué hace.** Renderiza el HTML en otro nodo del DOM, por defecto lejos de donde está escrito el componente. La lógica sigue siendo del componente: props, emits y slots no cambian. Se usa para que un modal no quede recortado por un `overflow` o un `transform` de un padre.

**Bloque.** `src/components/ui/ModalExito.vue`.

```vue
<Teleport to="body">
    <dialog
        ref="nodoDialogo"
        role="alertdialog"
        :aria-labelledby="idTitulo"
    >
        ...
    </dialog>
</Teleport>
```

**Desglose.**

1. `to="body"` mueve el `<dialog>` al final de `<body>`. En el código fuente sigue estando dentro de `ModalExito`, debajo de `App`.
2. `ref="nodoDialogo"` sigue funcionando. El teleport no cambia la instancia: el script de `ModalExito` sigue siendo el dueño del nodo.
3. Un `z-index` alto no siempre alcanza si un padre crea un contexto de apilamiento. Sacar el nodo a `body` evita ese recorte.
4. Los eventos no se “teletransportan” hacia los padres visuales nuevos. El click sigue perteneciendo al componente que escribió el template.

---

## Composables del proyecto

Un composable es una función `useAlgo()` que arma estado reactivo y funciones, y devuelve lo que la página necesita. La página no llama a Supabase. El composable no arma SQL: llama a `src/services/`.

### useAuth

**Qué hace.** Es el singleton de sesión y perfil. Lo usan el guard, la navbar y las páginas. Expone las acciones de cuenta (`registrarse`, `iniciarSesion`, `cerrarSesion`) y las esperas (`esperarSesionInicial`, `esperarPerfil`) que el router necesita antes de decidir.

**Bloque.** `src/composables/useAuth.js`.

```js
const sesion = ref(null);
const perfil = ref(null);
const errorPerfil = ref('');

export default function useAuth() {
    const cargando = ref(false);
    const error = ref('');
    return { sesion, perfil, errorPerfil, cargando, error, esperarSesionInicial, esperarPerfil };
}
```

**Desglose.**

1. `sesion` y `perfil` están afuera: una sola caja para toda la app.
2. `cargando` y `error` están adentro. Cada página que llama a `useAuth` tiene su propio flag de envío. El error de login no se mezcla con el error de registro.
3. `esperarSesionInicial` resuelve la promesa creada con `new Promise` cuando llega `INITIAL_SESSION`.
4. `esperarPerfil` resuelve ya si no hay sesión, si el perfil cargado es de ese usuario, o si hubo error. Si no, devuelve `perfilListo` para que el guard no decida con `perfil === null` a mitad de la carga.
5. `iniciarAuth` tiene un flag `authIniciado` para no suscribir `onAuthStateChange` dos veces.

### useToast

**Qué hace.** Cola de avisos flotantes, también singleton. `success`, `error`, `warning` e `info` empujan un toast; un `setTimeout` lo saca. Como mucho se ven tres.

**Bloque.** `src/composables/useToast.js`.

```js
const toasts = ref([]);

function success(message, options) {
    return mostrar('success', message, options);
}

export default function useToast() {
    return { toasts, success, error, warning, info, dismiss };
}
```

Uso típico, desde `useNotificaciones`: `toast.info(notificacion.mensaje, { title: titulosNotificacion[notificacion.tipo] })`.

**Desglose.**

1. `toasts` vive afuera. `ToastViewport` (montado una vez en `App.vue`) y cualquier página leen el mismo array.
2. `mostrar` genera un id (`toast-1`, `toast-2`), corta la cola en `MAXIMO_VISIBLES` (3) y programa el cierre con la duración del tipo: 4 s para success/info, 6 s para warning/error.
3. `options.title` y `options.duration` son opcionales. El título lo usa la notificación; el login llama `mostrarAviso`, que termina en `success` o `warning` con `duration: 3000`.
4. Pausar con hover guarda el tiempo restante. Si el timer siguiera corriendo debajo del mouse, el aviso desaparecería mientras se lee.

### useNotificaciones

**Qué hace.** Lista las notificaciones del usuario, las escucha en vivo y las comparte entre la campanita, la página y el chat. También dispara el toast y, si el tipo cambia el perfil, pide recargarlo.

**Bloque.** `src/composables/useNotificaciones.js`.

```js
const notificaciones = ref([]);
const noLeidas = computed(() => notificaciones.value.filter((notificacion) => !notificacion.leida).length);

function agregarNotificacion(notificacion) {
    if (notificaciones.value.some((item) => item.id === notificacion.id)) {
        return;
    }
    notificaciones.value.unshift(notificacion);
    if (estaEnElChat(notificacion.solicitud_id)) {
        marcarLeida(notificacion.id);
        return;
    }
    toast.info(notificacion.mensaje, { title: titulosNotificacion[notificacion.tipo] });
}
```

**Desglose.**

1. `notificaciones` es de módulo. `App.vue` llama a `iniciar(id)` cuando aparece un usuario y a `detener()` cuando `usuarioId` pasa a `null`.
2. `noLeidas` no es un contador guardado: se calcula filtrando `leida`. Marcar una como leída en el array alcanza para que la campanita baje.
3. `unshift` la pone primera, que es el orden de la lista (más nueva arriba).
4. El `some` por `id` evita el duplicado si el INSERT de Realtime llega y la fila ya estaba en la carga inicial.
5. `estaEnElChat` lee `router.currentRoute`. Si la persona ya está en ese chat, el mensaje se marca leído y no se muestra un toast encima de la conversación.

### useModalExito

**Qué hace.** Guarda título, detalle y el booleano `abierto` del modal de éxito. No se inyecta el composable entero: App crea el estado, publica solo `mostrar`, y el `<ModalExito>` de App está atado a esos refs.

**Bloque.** `src/composables/useModalExito.js` y el provide de `src/App.vue`.

```js
function mostrar(tituloNuevo, detalleNuevo) {
    titulo.value = tituloNuevo;
    detalle.value = detalleNuevo || '';
    abierto.value = true;
}
```

```js
provide(CLAVE_MODAL_EXITO, { mostrar });
```

**Desglose.**

1. `mostrar` escribe los tres refs y abre. El componente reacciona porque `v-model:open` apunta a `abierto`.
2. `detalleNuevo || ''` permite llamarlo con un solo argumento. El párrafo del detalle tiene `v-if="detalle !== ''"`.
3. Las páginas hacen `inject` y llaman `mostrarModalExito('Donación enviada')`. No importan el composable: si lo llamaran de nuevo, tendrían otro `abierto` que App no está mirando.
4. `cerrar` pone `abierto` en `false`. La animación de salida la maneja `ModalExito`, no el composable.

### useMedicamentos, useSolicitudes, useDonaciones, useVademecum, usePerfil, useMensajes

**Qué hace.** Cada uno es el estado de una pantalla de dominio: lista, flags `cargando` y `error`, y funciones que llaman a un servicio. El estado nace adentro de la función. La página destruye y vuelve a crear ese estado con la vista, salvo que `KeepAlive` la conserve.

**Bloque.** El patrón está completo en `src/composables/useMedicamentos.js`.

```js
export default function useMedicamentos() {
    const medicamentos = ref([]);
    const cargando = ref(false);
    const error = ref('');

    const medicamentosFiltrados = computed(() => {
        const texto = busqueda.value.trim().toLowerCase();
        return medicamentos.value.filter((item) => {
            const requiereReceta = item.medicamentos_habilitados?.requiere_receta === true;
            const coincideBusqueda = texto === ''
                || coincidePorInicio(item.nombre_comercial, texto)
                || coincidePorInicio(item.principio_activo, texto);
            const coincideFiltro = filtroReceta.value === 'todos'
                || (filtroReceta.value === 'con_receta' && requiereReceta)
                || (filtroReceta.value === 'sin_receta' && !requiereReceta);
            return coincideBusqueda && coincideFiltro;
        });
    });

    async function cargarMedicamentos() {
        cargando.value = true;
        error.value = '';
        const { data, error: errorConsulta } = await listarMedicamentosDisponibles();
        if (errorConsulta) {
            error.value = 'No pudimos cargar los medicamentos. Intentá de nuevo en unos minutos.';
            medicamentos.value = [];
        } else {
            medicamentos.value = data;
        }
        cargando.value = false;
    }

    return { medicamentos, medicamentosFiltrados, cargando, error, cargarMedicamentos };
}
```

**Desglose.**

1. `cargando.value = true` antes del `await` hace que `LoadingContext` muestre el mensaje. Se apaga en los dos caminos, éxito y error.
2. El error de Supabase se loguea y se reemplaza por una frase en español. La página no muestra el objeto `error` crudo.
3. En el fallo, la lista queda en `[]` para no mostrar datos viejos al lado del alerta.
4. `medicamentosFiltrados` es un computed: filtra por texto y por receta, y ordena por `created_at` o por `fecha_vencimiento`. Filtrar en el template, o copiar la lista a otro ref en cada tecla, perdería el cache y duplicaría el estado.

Qué cambia en los otros, con el mismo esqueleto:

1. `useSolicitudes` llama a `listarMisSolicitudes`, `crearSolicitudEnServidor`, `confirmarEntregaEnServidor` y `obtenerCodigoConfirmacion`.
2. `useDonaciones` llama a `listarMisDonaciones`, `publicarDonacionEnServidor` y `eliminarDonacionEnServidor`. Tiene un flag extra, `publicando`, distinto de `cargando`.
3. `useVademecum` solo carga sugerencias con `listarMedicamentosHabilitados` para el formulario de donar.
4. `usePerfil` lee el perfil singleton de `useAuth` y llama a `actualizarPerfil` y `actualizarEmailUsuario`.
5. `useMensajes` arma el chat, se suscribe a Realtime y en `onUnmounted` corta el canal.

### useModeracion, useGestionUsuarios, useGestionVademecum

**Qué hace.** Los tres estados del panel `/admin`. No son singletons. Filtran en un computed y llaman a RPCs o a la tabla del vademécum. La página solo muestra `cargando`, `error` y la lista ya filtrada.

**Bloque.** `src/composables/useModeracion.js` traduce el filtro de la pantalla a estados.

```js
const ESTADOS_POR_FILTRO = {
    en_revision: ['pendiente_revision', 'pendiente_dni_tercero'],
    receta_pendiente: ['pendiente_receta'],
    publicadas: ['disponible', 'pendiente_receta', 'pendiente_dni_tercero', 'reservado', 'entregado'],
    rechazadas: ['rechazado'],
};
```

**Desglose.**

1. `useModeracion` carga con `listarDonacionesParaModerar` y resuelve con `aprobarDonacionEnServidor` y `rechazarDonacionEnServidor`. El filtro “En revisión” incluye `pendiente_dni_tercero`, que no es una columna: lo calcula el servicio.
2. `useGestionUsuarios` lista con `listarUsuarios` y actúa con `cambiarSuspension`, `cambiarRol`, `eliminarCuenta` y `resolverVerificacionDni`. Tiene `procesando` y `errorAccion` aparte del error de la carga.
3. `useGestionVademecum` hace alta, modificación y baja sobre `medicamentos_habilitados` (`crearMedicamentoHabilitado`, `actualizarMedicamentoHabilitado`, `eliminarMedicamentoHabilitado`).
4. La búsqueda de texto usa `coincidePorInicio` en un computed, el mismo criterio que el catálogo. No se vuelve a pedir la tabla en cada tecla.

### useAportes

**Qué hace.** Estado del formulario de aporte en dinero. Calcula el monto (un sugerido o el campo “otro”) y, si es válido, manda al checkout de Mercado Pago. No crea la preferencia de pago en el navegador: llama a la edge function.

**Bloque.** `src/composables/useAportes.js`.

```js
const monto = computed(() => {
    if (opcion.value === OPCION_OTRO_MONTO) {
        return otroMonto.value.trim() === '' ? Number.NaN : Number(otroMonto.value);
    }
    return opcion.value;
});

async function iniciar() {
    const errorMonto = validarMonto(monto.value);
    if (errorMonto !== '') {
        error.value = errorMonto;
        return;
    }
    cargando.value = true;
    const resultado = await iniciarAporte(monto.value);
    if (!resultado.ok) {
        error.value = resultado.error;
        cargando.value = false;
        return;
    }
    window.location.assign(resultado.urlPago);
}
```

**Desglose.**

1. `opcion` es uno de los montos de `MONTOS_SUGERIDOS` o la constante de “otro”. `otroMonto` es el texto del input.
2. `monto` unifica los dos casos. `Number.NaN` fuerza a `validarMonto` a rechazar el campo vacío.
3. `validarMonto` mira los mismos topes que la base y que la edge function (`MONTO_MINIMO`, `MONTO_MAXIMO`). El cliente avisa antes; el servidor vuelve a chequear.
4. Si `iniciarAporte` falla, se apaga `cargando` y se muestra `error`. Si sale bien, `cargando` queda en `true` a propósito: `window.location.assign` va a reemplazar la página y no tiene sentido volver a habilitar el botón.
5. El composable recibe `montoInicial` (por ejemplo, el que venía en la URL) y preselecciona la opción o el campo “otro”.

### useGeoref

**Qué hace.** Pide provincias y localidades a la API de georef. Descarta la respuesta si la persona ya eligió otra provincia o si el componente se desmontó antes de que vuelva el fetch.

**Bloque.** `src/composables/useGeoref.js`.

```js
let pedidoLocalidad = 0;

async function cargarLocalidadesProvincia(provincia) {
    const idPedido = pedidoLocalidad + 1;
    pedidoLocalidad = idPedido;
    cargandoLocalidades.value = true;
    opcionesLocalidad.value = [];

    const resultados = await listarLocalidadesPorProvincia(nombreProvincia);
    if (idPedido !== pedidoLocalidad) {
        return;
    }
    opcionesLocalidad.value = resultados;
    cargandoLocalidades.value = false;
}

onBeforeUnmount(() => {
    pedidoLocalidad += 1;
});
```

**Desglose.**

1. `pedidoLocalidad` no es un `ref`. No se muestra: solo sirve para comparar ids. Cada llamada toma el número siguiente.
2. Antes del `await` se vacía la lista, así no quedan localidades de la provincia anterior mezcladas.
3. Después del `await`, si el id ya no es el último, alguien pidió otra provincia (o el componente se fue). Escribir igual pisaría la lista nueva con la respuesta vieja.
4. `onBeforeUnmount` incrementa el contador para que esa comparación falle. No hace falta abortar el fetch: alcanza con ignorar el resultado.
5. `cargarProvincias` no usa el contador: se pide una vez en `onMounted` de `RegistroView` y no hay una segunda lista que pueda ganarle.

### usePaginacion

**Qué hace.** Corta una lista reactiva en páginas y vuelve a la página 1 cuando cambia el filtro. No pide más filas al servidor: pagina lo que ya está en memoria.

**Bloque.** `src/composables/usePaginacion.js`.

```js
export default function usePaginacion(lista, alCambiarFiltro, porPagina = POR_PAGINA) {
    const pagina = ref(1);

    watch(alCambiarFiltro, () => {
        pagina.value = 1;
    });

    const total = computed(() => lista.value.length);

    const visibles = computed(() => {
        const inicio = (pagina.value - 1) * porPagina;
        return lista.value.slice(inicio, inicio + porPagina);
    });

    return { pagina, total, visibles };
}
```

`POR_PAGINA` es 15.

**Desglose.**

1. `lista` es un computed o un ref del llamador (la lista ya filtrada). `visibles` es un slice, no una copia de trabajo que haya que mantener sincronizada a mano.
2. El watch sobre `alCambiarFiltro` (en el admin, la búsqueda) resetea la página. Sin eso, filtrar desde la página 4 dejaría `visibles` vacío aunque haya resultados en la página 1.
3. Otro watch, si la lista se acorta y `pagina` queda más allá del final, la baja a la última página válida.
4. `BasePaginacion` recibe `v-model:pagina`. Cambiar de página solo escribe `pagina.value`; `visibles` se recalcula solo.

---

## Navegación con vue-router

El router muestra un componente distinto según la URL, sin recargar el documento. La URL es la fuente de verdad: se puede refrescar y compartir.

### Rutas, name y params

**Qué hace.** Cada ruta tiene `path`, a menudo un `name`, y un `component`. El `name` es estable aunque cambie el path. Los segmentos que empiezan con `:` son parámetros y llegan en `route.params`.

**Bloque.** `src/router/router.js`.

```js
{
    path: '/medicamento/:id',
    name: 'medicamento-detalle',
    component: () => import('../pages/MedicamentoDetalleView.vue'),
},
{
    path: '/solicitud/:solicitudId/chat',
    name: 'chat-solicitud',
    component: () => import('../pages/ChatView.vue'),
    meta: { requiereSesion: true },
},
```

Navegar: `router.push({ name: 'medicamento-detalle', params: { id } })`.

**Desglose.**

1. `:id` captura lo que venga después de `/medicamento/`. En la página, `route.params.id` es un string, aunque en la base sea un uuid.
2. `name` deja que el `push` no arme el path a mano. Si el path cambia, los `push` por nombre siguen andando.
3. `solicitudId` se llama distinto de `id` a propósito. En una ruta anidada, dos params con el mismo nombre se pisarían.
4. `meta` no cambia la URL. Es información para el guard y para el layout.

### Lazy loading

**Qué hace.** `() => import(...)` parte el código de esa página en otro archivo. El navegador lo baja cuando alguien entra a la ruta, no en la carga inicial.

**Bloque.** Todas las páginas de `src/router/router.js` se cargan así. El layout de admin también:

```js
component: () => import('../pages/AdminLayout.vue'),
```

**Desglose.**

1. `import()` devuelve una promesa del módulo. El router la espera y usa el componente default.
2. La primera visita a `/admin` paga la descarga. Las siguientes usan la caché del navegador.
3. Un import estático arriba del archivo metería esa página en el bundle principal aunque nadie la visite.
4. El componente igual necesita `name` si va a entrar en `KeepAlive`. El lazy load no le pone nombre.

### meta

**Qué hace.** Un objeto libre, asociado a la ruta, que el guard y los layouts leen. No se ve en la URL.

**Bloque.** `src/router/router.js`.

```js
{ path: '/perfil', name: 'perfil', meta: { requiereSesion: true } },
{ path: '/login', name: 'login', meta: { soloInvitados: true } },
{ path: '/admin', meta: { requiereSesion: true, requiereAdmin: true } },
```

Las hijas de admin agregan `meta: { seccion: 'admin-donaciones' }`. `AdminLayout` marca el ítem activo con `route.meta.seccion`.

**Desglose.**

1. `requiereSesion` no protege sola. Solo es una marca. Quien decide es `router.beforeEach`.
2. `soloInvitados` es al revés: si ya hay sesión, no tiene sentido ver el login o el registro.
3. `requiereAdmin` se suma a `requiereSesion`. El guard primero exige sesión y después mira `perfil.rol`.
4. `seccion` en la hija permite que `/admin/donaciones/:id` siga iluminando “Donaciones”. El detalle no es una sección nueva.

### children

**Qué hace.** Anida rutas debajo de un componente padre. El padre tiene su propio `<RouterView>` para la hija. La URL se concatena con el path del padre.

**Bloque.** `src/router/router.js`.

```js
{
    path: '/admin',
    component: () => import('../pages/AdminLayout.vue'),
    meta: { requiereSesion: true, requiereAdmin: true },
    children: [
        { path: '', redirect: { name: 'admin-donaciones' } },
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
    ],
},
```

**Desglose.**

1. `path: 'donaciones'` no lleva barra inicial: cuelga de `/admin` y la URL queda `/admin/donaciones`.
2. `path: ''` es el índice. Entrar a `/admin` redirige a la lista de donaciones. No hay una página “admin vacía”.
3. `AdminLayout` dibuja el menú y un `<RouterView>` para la hija. La hija no repite el menú.
4. El `meta` del padre lo ve el guard también en la hija. `requiereAdmin` no hace falta copiarlo en cada child.
5. Cada página admin tiene un solo nodo raíz. El layout las envuelve en una `Transition`, y una transición de Vue exige un solo elemento raíz.

### Guard global: router.beforeEach

**Qué hace.** Corre antes de cada navegación. Puede dejar seguir (no devolver nada), redirigir (devolver una ruta) o cancelar. El de Ecofarma espera la sesión y el perfil, y aplica `requiereSesion`, las fotos del DNI, `soloInvitados` y `requiereAdmin`.

**Bloque.** `src/router/router.js`.

```js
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
        if (perfil.value === null || perfil.value.rol !== 'admin') {
            mostrarAviso('Esta sección es solo para administradores.', 'advertencia');
            return { name: 'catalogo' };
        }
    }
});
```

**Desglose.**

1. `await esperarSesionInicial()` es lo primero. Sin eso, en un refresh `sesion` todavía es `null` y el guard mandaría al login a alguien que sí tiene sesión.
2. El `return` del login guarda `to.fullPath` en `redirect`. Después del login, la persona vuelve a la URL que pidió, no siempre al catálogo.
3. `necesitaFotosDni` manda a `/registro`, salvo que ya esté ahí. El `return` pelado deja seguir. Sin esa excepción, el guard redirige a registro estando en registro y se arma un bucle.
4. `soloInvitados` corre después del chequeo del DNI. Una cuenta logueada que debe fotos llega a registro aunque registro sea de invitados. Si el orden fuera al revés, el guard la mandaría al catálogo y nunca subiría las fotos.
5. `requiereAdmin` vuelve a esperar el perfil. Si el rol no es `admin`, avisa con un toast y va al catálogo. No alcanza con ocultar el link: la URL `/admin` se puede escribir a mano.

### useRoute

**Qué hace.** Devuelve la ruta actual, reactiva. Se lee `params`, `query`, `name`, `meta` y `fullPath`. No navega.

**Bloque.** `src/pages/MedicamentoDetalleView.vue` toma el id. `src/pages/AdminLayout.vue` mira la sección.

```js
const route = useRoute();
const id = route.params.id;
```

```js
function esActiva(nombre) {
    return route.meta.seccion === nombre;
}
```

**Desglose.**

1. `route.params.id` cambia si se navega de un medicamento a otro sin destruir el componente. Por eso un `watch` sobre el param vuelve a pedir el dato. Leer el id una sola vez en el setup se queda con el primero.
2. `route.query` es el objeto del `?`. Los valores llegan como string, o como array si el parámetro se repite.
3. `useRoute()` hay que llamarlo dentro de un componente (o de un composable usado ahí). En un `.js` suelto no hay instancia activa.

### useRouter

**Qué hace.** Devuelve el router. Desde el script se navega con `push`, `replace` o `back`. `push` agrega una entrada al historial; `replace` sustituye la actual.

**Bloque.** `src/pages/LoginView.vue`.

```js
const router = useRouter();
router.push({ name: 'catalogo' });
```

**Desglose.**

1. `push` con un nombre usa la tabla de rutas. No se concatena el path a mano.
2. También acepta un string (`router.push('/catalogo')`) o un path con query.
3. Navegar en el script hace falta después de un `await` (login, publicar, confirmar). Un `<RouterLink>` no puede esperar el resultado de una función.

### RouterLink

**Qué hace.** Un `<a>` que navega por el router. El navegador sigue pudiendo abrirlo en otra pestaña; un `@click` con `push` no.

**Bloque.** `src/pages/AdminLayout.vue`.

```vue
<RouterLink
    v-for="seccion in secciones"
    :key="seccion.nombre"
    :to="{ name: seccion.nombre }"
    :aria-current="esActiva(seccion.nombre) ? 'page' : undefined"
>
    <span>{{ seccion.etiqueta }}</span>
</RouterLink>
```

**Desglose.**

1. `:to` recibe lo mismo que `router.push`. El `:` hace falta porque el valor es un objeto, no un string.
2. `aria-current="page"` le dice al lector de pantalla cuál es la sección actual. `undefined` saca el atributo cuando no está activa.
3. El link del logo en `BaseNavbar.vue` usa `:to="props.logoTo"`, que puede ser un string (`'/'`) o un objeto.

### scrollBehavior

**Qué hace.** Decide la posición del scroll después de cada navegación. Recibe la ruta de destino, la de origen y, si la navegación es un “atrás”, la posición que el navegador había guardado.

**Bloque.** `src/router/router.js`.

```js
scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
        return savedPosition;
    }
    if (to.hash) {
        return { el: to.hash, top: 32 };
    }
    return { top: 0 };
},
```

**Desglose.**

1. `savedPosition` existe al usar el botón atrás. Devolverla restaura el scroll de la lista, en vez de subir arriba y perder el lugar.
2. `to.hash` es el `#ancla`. `{ el: to.hash, top: 32 }` scrollea hasta ese id dejando 32 px de aire. Lo usa el home para bajar a `#aportar`.
3. El `return { top: 0 }` es el caso normal: entrar a un medicamento abre la ficha desde arriba.
4. El orden importa. Si `top: 0` estuviera primero, el atrás nunca restauraría la posición.

### route.query.redirect

**Qué hace.** Recuerda la URL a la que la persona quería entrar antes de que el guard la mandara al login. Después de iniciar sesión, se vuelve ahí, con una comprobación para no aceptar una redirección externa.

**Bloque.** El guard la escribe. `src/pages/LoginView.vue` la lee.

```js
return { name: 'login', query: { redirect: to.fullPath } };
```

```js
const destino = route.query.redirect;
if (typeof destino === 'string' && destino.startsWith('/')) {
    router.push(destino);
} else {
    router.push({ name: 'catalogo' });
}
```

**Desglose.**

1. `to.fullPath` incluye path, query y hash. Volver solo al path perdería, por ejemplo, una búsqueda.
2. `typeof destino === 'string'` descarta el caso en que el query no está o vino repetido (ahí sería un array).
3. `startsWith('/')` exige una ruta interna. Un `redirect=https://otro.sitio` no pasa y cae al catálogo. Sin ese chequeo, el login podría usarse para sacar a la persona a otro dominio.
4. Si no hay redirect (entró a `/login` directo), también va al catálogo.

---

## Accesibilidad en los componentes

**Qué hace.** La semántica la dan primero los elementos nativos (`button`, `form`, `label`, `dialog`, listas). `role` y `aria-*` completan lo que el HTML no dice solo: qué control abre qué panel, cómo se llama un diálogo y qué está decorativo.

**Bloque.** `src/components/ui/ModalExito.vue` y el botón del menú en `src/components/layout/BaseNavbar.vue`.

```vue
<dialog
    role="alertdialog"
    :aria-labelledby="idTitulo"
    :aria-describedby="detalle !== '' ? idDetalle : undefined"
>
    <h2 :id="idTitulo">{{ titulo }}</h2>
</dialog>
```

```vue
<button
    :aria-expanded="menuAbierto"
    aria-controls="navbar-menu-mobile"
    :aria-label="menuAbierto ? 'Cerrar menú' : 'Abrir menú'"
>
```

**Desglose.**

1. `role="alertdialog"` anuncia un aviso que interrumpe, no un diálogo de formulario. El lector de pantalla lee el título al abrir.
2. `aria-labelledby` apunta al `id` del `<h2>`. El nombre del diálogo es el texto del título, no un `aria-label` duplicado.
3. `aria-describedby` solo se pone si hay detalle. `undefined` elimina el atributo; un id vacío apuntaría a nada.
4. `aria-expanded` dice si el panel está abierto. `aria-controls` relaciona el botón con el `id` del menú.
5. `aria-hidden="true"` en los íconos de Lucide los saca del árbol de accesibilidad. El nombre lo da el texto o el `aria-label`, no el svg.
6. `ChatView` usa `<h2 class="sr-only">` cuando la sección no tiene un título visible. `sr-only` la oculta en pantalla y la deja para el lector.

### useId

**Qué hace.** Genera un id único por instancia del componente. Hace falta para atar un `label for`, un `aria-labelledby` o un `aria-controls` sin que dos modales o dos inputs terminen con el mismo id en la página.

**Bloque.** `src/components/ui/BaseModal.vue`.

```js
const idTitulo = useId();
const idDescripcion = useId();
```

```vue
<dialog :aria-labelledby="idEtiqueta">
    <h2 :id="idTitulo">{{ title }}</h2>
</dialog>
```

En `BaseCheckbox.vue` el mismo hook arma el id del input, el del error y el del hint.

**Desglose.**

1. `useId()` se llama en el setup. El valor es estable durante la vida del componente: no cambia en cada render. Si cambiara, el `for` del label dejaría de apuntar al input.
2. Dos `<BaseModal>` abiertos no comparten id. Un id fijo tipo `"titulo-modal"` se repetiría y `aria-labelledby` hablaría del título equivocado.
3. No se usa como key de un `v-for`. No es un id de base de datos; es un id de DOM local a esa instancia.
4. `CampoDni` no lo usa: el `id` lo pasa el padre (`id="registro-dni"`) porque el script busca el input con `getElementById` y el padre necesita conocer ese id.

---

## Avisos (warning)

**Qué hace.** `console.warn` deja un mensaje en la consola del navegador sin lanzar una excepción. La ejecución sigue. Se usa cuando el problema es real pero, en desarrollo, la app todavía puede arrancar.

**Bloque.** `src/lib/env.js`.

```js
function leerEnv(nombre) {
    const valor = import.meta.env[nombre];
    if (typeof valor === 'string' && valor.trim() !== '') {
        return valor.trim();
    }
    if (import.meta.env.PROD) {
        throw new Error(`Falta la variable de entorno ${nombre}`);
    }
    console.warn(`Falta la variable de entorno ${nombre}`);
    return '';
}
```

**Desglose.**

1. `import.meta.env.PROD` es verdadero en el build (`pnpm build`) y falso con `pnpm dev`.
2. En producción, faltar `VITE_SUPABASE_URL` o `VITE_SUPABASE_ANON_KEY` tira un `Error` y la app no sigue con un cliente a medias.
3. En desarrollo, el `warn` avisa en la consola y devuelve `''`. El cliente de Supabase se crea igual y las llamadas fallan después, con un error más fácil de ver mientras se configura el `.env.local`.
4. No es un toast. La persona que usa la app no ve este mensaje: lo ve quien tiene la consola abierta.

---

# Parte II: Supabase

## Cómo está organizado el backend

**Qué hace.** La página llama a un composable. El composable llama a un servicio de `src/services/`. Solo el servicio importa el cliente de Supabase. Las escrituras con reglas de negocio no pasan por un `update` directo: van a una edge function o a un RPC.

**Bloque.** Catálogo, de arriba hacia abajo.

```js
const { cargarMedicamentos } = useMedicamentos();
```

```js
const { data, error: errorConsulta } = await listarMedicamentosDisponibles();
```

```js
return supabase
    .from('medicamentos')
    .select('id, nombre_comercial, principio_activo')
    .eq('estado', 'disponible');
```

**Desglose.**

1. La página no conoce el nombre de la tabla ni el filtro `estado`. Si la consulta cambia, cambia el servicio.
2. El servicio devuelve `{ data, error }`. No lanza. El composable traduce `error` a una frase y guarda `data` en un `ref`.
3. Un `insert` de solicitud no está en este camino. `useSolicitudes` llama a `crearSolicitudEnServidor`, y ese servicio hace `functions.invoke('crear-solicitud')`, porque reservar el medicamento y crear la fila tienen que ocurrir juntos en el servidor.
4. Los RPC de admin (`aprobar_donacion`, `listar_usuarios`) también se llaman desde un servicio, nunca desde la página.

---

## El cliente y sus claves

**Qué hace.** `createClient` abre el cliente del navegador con la URL del proyecto y la clave anónima (publishable). Hay una sola instancia. Esa clave es pública por diseño: la seguridad no está en esconderla, está en RLS, en los grants y en las edge functions.

**Bloque.** `src/services/supabase.js` y `src/lib/env.js`.

```js
import { createClient } from '@supabase/supabase-js';
import { supabaseAnonKey, supabaseUrl } from '../lib/env.js';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

**Desglose.**

1. `supabaseUrl` y `supabaseAnonKey` salen de `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. El prefijo `VITE_` es lo que Vite mete en el bundle. Cualquier variable sin ese prefijo no llega al navegador.
2. La clave `service_role` no está en el frontend. Saltea RLS. Solo la usan las edge functions, leída con `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`.
3. Importar `supabase` desde varios servicios no abre varias conexiones: el módulo se evalúa una vez y todos reciben el mismo cliente.
4. Con la sesión iniciada, el cliente manda solo el JWT en `Authorization`. El código de las páginas no arma ese header.

---

## Autenticación (Auth)

Supabase Auth guarda el usuario en `auth.users` y emite un JWT. El trigger `on_auth_user_created` crea la fila de `public.profiles`. El cliente guarda la sesión y la rehidrata al recargar; por eso el guard espera `INITIAL_SESSION` antes de mirar `sesion`.

### Registro: signUp

**Qué hace.** Crea el usuario con email y contraseña. Los datos de perfil viajan en `options.data` y el trigger los copia a `profiles`. El rol y `is_validado` no se leen de esos metadatos: los elige la base, porque la persona podría mandar `rol: 'admin'` en el body.

**Bloque.** `src/services/auth.js`.

```js
return supabase.auth.signUp({
    email: datos.email.trim(),
    password: datos.password,
    options: {
        data: {
            name: datos.name.trim(),
            dni: datos.dni.trim(),
            telefono: datos.telefono.trim(),
            provincia: datos.provincia.trim(),
            direccion: datos.direccion.trim(),
            localidad: datos.localidad.trim(),
            acepto_ddjj: true,
        },
    },
});
```

**Desglose.**

1. `email` y `password` son campos de Auth, no columnas de `profiles`.
2. `options.data` queda en `raw_user_meta_data`. `handle_new_user` lee de ahí `name`, `dni`, el domicilio y la aceptación de la declaración jurada.
3. El `trim` saca espacios antes de mandar. La validación de formato (DNI de 7 u 8 dígitos, contraseña) ocurre antes, en `validarRegistro`, en el cliente.
4. `signUp` devuelve `{ data, error }`. Un email ya registrado vuelve en `error`; el composable lo traduce a una frase.

### Login: signInWithPassword

**Qué hace.** Cambia la sesión anónima por una sesión de ese usuario. A partir de ahí el cliente adjunta el access token a cada pedido.

**Bloque.** `src/services/auth.js`.

```js
return supabase.auth.signInWithPassword({
    email: email.trim(),
    password: password,
});
```

**Desglose.**

1. No devuelve el perfil. El perfil lo pide `consultarPerfil` cuando `onAuthStateChange` avisa la sesión nueva.
2. Una contraseña incorrecta es un `error` de Auth. No es un 404 de la tabla `profiles`.
3. Después del éxito, `LoginView` lee `route.query.redirect` y navega. El servicio no navega: solo autentica.

### Logout: signOut

**Qué hace.** Borra la sesión local y avisa al servidor. `onAuthStateChange` recibe la sesión en `null` y `useAuth` limpia el perfil.

**Bloque.** `src/services/auth.js`.

```js
return supabase.auth.signOut();
```

**Desglose.**

1. El composable, al ver `nuevaSesion === null`, pone `perfil` en `null` y `errorPerfil` en `''`.
2. El watch de `App.vue` ve `usuarioId === null` y llama a `detenerNotificaciones`. El canal de Realtime no queda escuchando datos del usuario que se fue.
3. `signOut` no borra la cuenta. Borrar la cuenta es la edge function `eliminar-cuenta`, y solo la puede llamar un admin.

### onAuthStateChange

**Qué hace.** Suscribe un callback a los cambios de sesión: carga inicial, login, logout, refresh del token. Es la fuente que llena el `ref` `sesion`. No se llama a `getSession` en cada página.

**Bloque.** `src/services/auth.js` y `src/composables/useAuth.js`.

```js
export function suscribirAuth(callback) {
    return supabase.auth.onAuthStateChange(callback);
}
```

```js
suscribirAuth((evento, nuevaSesion) => {
    actualizarSesion(nuevaSesion);
    if (evento === 'INITIAL_SESSION') {
        resolverSesionInicial();
    }
});
```

**Desglose.**

1. El callback recibe el nombre del evento y la sesión (o `null`). `actualizarSesion` escribe `sesion.value` y, si cambió el usuario, recarga el perfil.
2. `INITIAL_SESSION` es el primero, cuando Auth ya miró el storage. Recién ahí se resuelve `sesionInicial`. Resolver antes dejaría al guard leyendo `null`.
3. `iniciarAuth` se ejecuta una sola vez (`authIniciado`). Dos suscripciones procesarían cada login dos veces.
4. El perfil no se carga dentro del callback de forma directa cuando el id cambia: se hace con `setTimeout(cargarPerfil, 0)` para salir del callback de Auth antes de otra llamada al cliente.

### JWT y bearer token

**Qué hace.** El access token es un JWT. El cliente lo manda como `Authorization: Bearer <token>`. En el navegador eso es automático. En una edge function, con `verify_jwt = false` en `supabase/config.toml`, la función tiene que leer el header y validarlo ella.

**Bloque.** `supabase/functions/crear-solicitud/index.js`.

```js
const authorization = req.headers.get('Authorization') || '';
const token = authorization.replace('Bearer ', '');
if (token === '') {
    return responder({ error: 'Tenés que iniciar sesión para solicitar un medicamento.' }, 401);
}

const { data: datosUsuario, error: errorUsuario } = await supabase.auth.getUser(token);
if (errorUsuario || !datosUsuario.user) {
    return responder({ error: 'Tenés que iniciar sesión para solicitar un medicamento.' }, 401);
}
```

**Desglose.**

1. `replace('Bearer ', '')` se queda con el token pelado. `getUser` no acepta el prefijo.
2. `getUser(token)` pregunta a Auth si el token es vigente y de qué usuario es. No se decodifica el JWT a mano: la firma se verifica en el servidor.
3. El cliente de esa función se creó con `SUPABASE_SERVICE_ROLE_KEY`. Por eso, además del token, la función vuelve a leer `profiles` y exige `is_validado` y `dni_estado = 'aprobado'`. El service role no pasa por RLS: si la función no chequea, cualquiera autenticado escribiría igual.
4. Token vacío y token inválido responden los dos 401. 401 es “no sé quién sos”. 403, más abajo en la misma función, es “sé quién sos y no podés”.

---

## Consultas a la base de datos

`supabase.from('tabla')` arma una consulta. Los filtros se encadenan y no se ejecutan hasta el `await`. El resultado es siempre `{ data, error }`. Si hay `error`, `data` no se usa.

### select

**Qué hace.** Lee columnas. Conviene listarlas: `*` trae columnas que el cliente no debería necesitar y ata la pantalla a cualquier alta nueva.

**Bloque.** `src/services/medicamentos.js`.

```js
return supabase
    .from('medicamentos')
    .select('id, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, cantidad_disponible, fecha_vencimiento, fotos_envase, created_at, estado, medicamentos_habilitados(requiere_receta)')
    .eq('estado', 'disponible')
    .gte('fecha_vencimiento', obtenerFechaDeHoy());
```

**Desglose.**

1. `from('medicamentos')` elige la tabla. El nombre es el de Postgres, en `public`.
2. La lista de columnas es el contrato del catálogo. `lote` y `descripcion` no están: esas van en la ficha, que tiene otro `select`.
3. `.eq` y `.gte` se aplican en el servidor. Filtrar en el navegador después de bajar todas las filas gasta datos y, sin RLS, podría mostrar de más. RLS además esconde lo que no es `disponible`.
4. `obtenerFechaDeHoy()` es la fecha local del navegador en `YYYY-MM-DD`. La policy de RLS compara contra `current_date` de la base. Las dos tienen que hablar en fecha de calendario, no en timestamps.

### select con relaciones

**Qué hace.** Con una foreign key, se piden columnas de la tabla apuntada en el mismo viaje. El resultado anida un objeto (o un array, si la relación es al revés: uno a muchos).

**Bloque.** `src/services/mensajes.js` y el detalle de moderación en `src/services/donaciones.js`.

```js
.select('id, estado, receptor_id, medicamentos(nombre_comercial, user_id)')
```

```js
.select('..., profiles!medicamentos_user_id_fkey(name), solicitudes(id, es_para_tercero)')
```

**Desglose.**

1. `medicamentos(nombre_comercial, user_id)` sigue la FK `solicitudes.medicamento_id`. Cada solicitud trae el nombre y el dueño sin un segundo `from`.
2. Cuando hay más de una FK hacia la misma tabla, el nombre solo es ambiguo. `profiles!medicamentos_user_id_fkey` elige la FK del donante. La del receptor, en la otra consulta, es `profiles!solicitudes_receptor_id_fkey`.
3. `solicitudes(...)` desde `medicamentos` vuelve un array: un medicamento puede tener varias solicitudes. Por eso el servicio lee `solicitudes[0]`.
4. `.eq('solicitudes.estado', 'pendiente_receta')` filtra ese embed. No trae todas las solicitudes históricas del medicamento.

### insert

**Qué hace.** Agrega una fila. Encadenar `.select()` devuelve lo insertado; sin eso, `data` viene vacío. `.single()` exige que vuelva exactamente una fila.

**Bloque.** `src/services/mensajes.js`.

```js
return supabase
    .from('solicitud_mensajes')
    .insert({
        solicitud_id: solicitudId,
        user_id: userId,
        mensaje: mensaje,
    })
    .select('id, solicitud_id, user_id, mensaje, created_at')
    .single();
```

**Desglose.**

1. El objeto usa los nombres de columna. `created_at` no se manda: la columna tiene `default now()`.
2. `.select(...)` después del insert es un `RETURNING`. Hace falta para pintar el mensaje propio sin esperar al evento de Realtime.
3. `.single()` convierte el array de una fila en un objeto. Cero filas (un RLS que rechaza y no devuelve nada) pasa a ser un error.
4. El chat de una solicitud en `pendiente_receta` no llega a este insert: la policy exige estado `pendiente_coordinacion` o `en_camino`.

### update

**Qué hace.** Modifica las filas que sobrevivan a los filtros. Sin `.eq`, el update apunta a todas las filas que RLS deje ver. Con `.select()` se puede saber si alguna fila se tocó de verdad.

**Bloque.** `src/services/perfil.js` y `src/services/notificaciones.js`.

```js
return supabase
    .from('profiles')
    .update({
        name: datos.name,
        dni: datos.dni,
        telefono: datos.telefono,
        provincia: datos.provincia,
        direccion: datos.direccion,
        localidad: datos.localidad,
    })
    .eq('id', userId)
    .select('id, name, dni, telefono, provincia, direccion, localidad, rol, is_validado')
    .single();
```

```js
return supabase.from('notificaciones').update({ leida: true }).eq('id', id);
```

**Desglose.**

1. `.eq('id', userId)` limita la escritura a esa fila. RLS además exige que el id sea el de la sesión, pero el filtro igual se escribe: documenta la intención y no depende solo de la policy.
2. El `update` de perfil manda columnas que el `grant` permite. `rol` e `is_validado` se pueden leer en el `select` posterior; no se pueden escribir desde el cliente.
3. Marcar `leida` no hace `.select()`. A la pantalla le alcanza con actualizar el array local. Si el update falla, el servicio propaga `error`.
4. Un update que no toca filas no siempre es un `error`. Por eso el vademécum mira `filas.length` (ver `delete`).

### delete

**Qué hace.** Borra las filas que pasen los filtros y RLS. Igual que en el update, “cero filas” puede no ser un error de Postgres. `.select('id')` devuelve las borradas y el servicio decide.

**Bloque.** `src/services/vademecum.js`.

```js
const { data: filas, error: errorDelete } = await supabase
    .from('medicamentos_habilitados')
    .delete()
    .eq('id', id)
    .select('id');

if (errorDelete) {
    return { ok: false, error: traducirErrorGuardar(errorDelete) };
}
if (filas.length === 0) {
    return { ok: false, desactualizada: true, error: 'Esta entrada ya no existe o no tenés permisos para modificarla.' };
}
```

**Desglose.**

1. `.eq('id', id)` evita un delete sin filtro. Aunque RLS lo limite a admins, el id deja la operación en una fila.
2. `errorDelete` cubre el fallo de verdad: una FK `on delete restrict` si algún medicamento todavía apunta a esa entrada del vademécum.
3. `filas.length === 0` cubre el caso silencioso: la entrada ya no estaba, o la policy no dejó verla. La UI dice “ya no existe” y no “éxito”.
4. El mismo patrón está en `actualizarMedicamentoHabilitado`.

### eq, in, gte, order

**Qué hace.** Acotan y ordenan. `eq` es igualdad, `in` es un conjunto, `gte` es mayor o igual, `order` define el orden. Se pueden encadenar: se combinan con AND.

**Bloque.** `src/services/medicamentos.js`, `src/services/donaciones.js` y `src/services/mensajes.js`.

```js
.eq('estado', 'disponible')
.gte('fecha_vencimiento', obtenerFechaDeHoy());
```

```js
.in('medicamento_id', idsReservados)
.in('estado', ['pendiente_receta', 'pendiente_coordinacion', 'en_camino']);
```

```js
.order('created_at', { ascending: true });
```

**Desglose.**

1. Dos `.eq` seguidos exigen que se cumplan los dos. En la ficha: ese `id` y además `estado = disponible`.
2. `.in` manda una lista. `idsReservados` son los medicamentos `reservado` de la persona; el segundo `.in` se queda con la solicitud que todavía está activa y no con las canceladas.
3. `.gte` sobre `fecha_vencimiento` esconde vencidos. La comparación es de fechas `YYYY-MM-DD`, no de objetos `Date`.
4. `ascending: true` en el chat deja el mensaje viejo arriba. En notificaciones, `ascending: false` deja la más nueva arriba. El orden default no se asume.

### single

**Qué hace.** Espera exactamente una fila. Cero filas, o más de una, vuelven en `error` y `data` no es la fila. Se usa cuando la ausencia es un fallo.

**Bloque.** `src/services/auth.js`.

```js
return supabase
    .from('profiles')
    .select('id, name, dni, telefono, provincia, direccion, localidad, rol, is_validado, suspendida_hasta, dni_estado, dni_frente_path')
    .eq('id', userId)
    .single();
```

**Desglose.**

1. El id de `profiles` es el id de `auth.users`. Si hay sesión, la fila tiene que existir: la crea el trigger del alta. Cero filas es un problema, no un caso normal.
2. `.single()` desempaqueta el objeto. Sin él, `data` sería un array de un elemento y el resto de la app rompería al leer `data.rol`.
3. Más de una fila también es error. Con `.eq('id', userId)` sobre una primary key, eso no debería pasar.

### maybeSingle

**Qué hace.** Acepta cero o una fila. Cero filas deja `data` en `null` y `error` en `null`. Más de una sigue siendo error. Se usa cuando “no está” es una respuesta válida.

**Bloque.** `src/services/medicamentos.js` y `src/services/mensajes.js`.

```js
.eq('id', id)
.eq('estado', 'disponible')
.gte('fecha_vencimiento', obtenerFechaDeHoy())
.maybeSingle();
```

```js
.eq('id', solicitudId)
.maybeSingle();
```

**Desglose.**

1. Un id que no existe, o que ya no está `disponible`, devuelve `data === null`. `useMedicamentos` lo traduce a “No encontramos ese medicamento o ya no está disponible.”
2. Con `.single()`, ese mismo caso sería un error de PostgREST y se mezclaría con una caída de red.
3. El chat usa `maybeSingle` por la misma razón: la solicitud puede no ser visible para esta persona por RLS. `null` significa “no la ves o no existe”, y la página lo dice sin tratarlo como fallo técnico.

**Contraste de parcial.** `.single()` convierte “cero filas” en error: el perfil de un usuario logueado tiene que estar. `.maybeSingle()` convierte “cero filas” en `data: null` sin error: un medicamento ya reservado no es una excepción. Los dos fallan si vuelven dos o más filas.

### limit

**Qué hace.** Corta la cantidad de filas que vuelve el servidor. No reemplaza al filtro: primero se filtra y se ordena, después se corta.

**Bloque.** `src/services/notificaciones.js`.

```js
return supabase
    .from('notificaciones')
    .select(COLUMNAS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
```

**Desglose.**

1. `.order` antes de `.limit` hace que las 50 sean las más nuevas. Un `limit` sin `order` devuelve 50 filas en un orden no garantizado.
2. `.eq('user_id', userId)` acompaña a RLS. La policy ya restringe a las propias; el filtro deja la consulta explícita.
3. La paginación de las pantallas de admin no usa `.limit`: `usePaginacion` corta en el cliente una lista que ya bajó entera. Acá el tope está en el servidor porque la campanita no necesita el historial completo.

---

## Funciones RPC

Un RPC es una función de Postgres expuesta por PostgREST. El cliente la llama con `supabase.rpc('nombre', { parametros })`. Hace falta cuando la operación no es un CRUD de una tabla: cruza tablas, esconde columnas o solo puede correr con permisos de admin. Las de negocio sensibles están marcadas `security definer`.

```js
const { data, error } = await supabase.rpc('obtener_codigo_confirmacion', {
    p_solicitud_id: solicitudId,
});
```

Los parámetros usan el nombre de la función SQL (`p_solicitud_id`), no el nombre de la variable de JavaScript.

### participantes_solicitud

**Qué hace.** Devuelve id y nombre del donante y del receptor. No devuelve DNI, teléfono ni dirección. La función comprueba que quien llama participa de esa solicitud.

**Bloque.** `src/services/mensajes.js`.

```js
return supabase.rpc('participantes_solicitud', {
    p_solicitud_id: solicitudId,
});
```

**Desglose.**

1. Un `select` directo a `profiles` no sirve: RLS deja ver el perfil propio (y el admin ve todos). El otro participante del chat no es “el propio”.
2. La función devuelve `table (id uuid, name varchar)`. El composable busca el id distinto del usuario actual y se queda con `name` para el título del chat.
3. Si la persona no participa, la función no arma la lista. No alcanza con conocer el uuid de la solicitud.

### obtener_codigo_confirmacion

**Qué hace.** Devuelve el código de 6 dígitos solo al receptor de esa solicitud. El donante no lo lee por este camino: lo tiene que pedir en el momento de la entrega y cargarlo para confirmar.

**Bloque.** `src/services/solicitudes.js`.

```js
return supabase.rpc('obtener_codigo_confirmacion', {
    p_solicitud_id: solicitudId,
});
```

**Desglose.**

1. El código se genera en `crear-solicitud` (`generarCodigoConfirmacion`) y se guarda en la fila. El `select` de solicitudes que ve el cliente no incluye esa columna: el grant no la expone.
2. El RPC la devuelve si `auth.uid()` es el `receptor_id`. El donante, aunque participe del chat, no pasa esa condición.
3. `confirmar-entrega` vuelve a comparar el código que escribe el donante. Mostrar el código y validarlo son dos funciones distintas.

### eliminar_donacion

**Qué hace.** Borra una donación que sigue en `disponible`, y en la misma transacción borra sus solicitudes canceladas y los chats. Devuelve las URLs de las fotos para que el cliente las saque de Storage. Si el estado ya no es `disponible`, devuelve `null`.

**Bloque.** `src/services/donaciones.js`.

```js
const { data: fotos, error: errorEliminar } = await supabase.rpc('eliminar_donacion', {
    p_medicamento_id: medicamentoId,
});

if (fotos === null) {
    return {
        ok: false,
        desactualizada: true,
        error: 'Esta donación ya no se puede eliminar porque dejó de estar disponible.',
    };
}
```

**Desglose.**

1. No es un `.delete()` del cliente. Hay que borrar solicitudes canceladas y mensajes junto con el medicamento, en una transacción. Un delete suelto choca con el `on delete restrict` de `solicitudes.medicamento_id`.
2. `data === null` no es un error de red: la función encontró la fila pero el estado ya no permite borrarla (alguien la reservó). `desactualizada: true` le dice a la UI que refresque.
3. Si `error.code` es el de “sin permiso”, el mensaje habla de cuenta no habilitada. El resto de los errores usa una frase genérica.
4. Después del RPC, el servicio borra las fotos del bucket con las rutas devueltas. La base no borra Storage.

### aprobar_donacion y rechazar_donacion

**Qué hace.** Las usa solo un admin, desde el panel. Aprobar enlaza la donación con una entrada del vademécum, copia principio activo, concentración y forma, y la pasa a `disponible` si estaba en `pendiente_revision` y no está vencida. Rechazar exige un motivo y pasa a `rechazado` desde `pendiente_revision` o desde `disponible`. Las dos devuelven `false` si el estado cambió mientras tanto.

**Bloque.** `src/services/donaciones.js`.

```js
const { data: aprobada, error: errorAprobar } = await supabase.rpc('aprobar_donacion', {
    p_medicamento_id: medicamentoId,
    p_habilitado_id: habilitadoId,
});

if (!aprobada) {
    return { ok: false, desactualizada: true, error: 'Esta donación ya no se puede aprobar: cambió de estado o venció.' };
}
```

```js
const { data: rechazada } = await supabase.rpc('rechazar_donacion', {
    p_medicamento_id: medicamentoId,
    p_motivo: motivo.trim(),
});
```

**Desglose.**

1. `es_admin()` adentro de la función lanza `42501` si quien llama no es admin. `mensajeDeErrorRpc` lleva ese error a la pantalla. RLS no alcanza: el RPC corre como `security definer`.
2. `p_habilitado_id` es la fila del vademécum elegida en el panel. La función copia los campos canónicos. No se confía en el texto libre que escribió el donante.
3. `aprobada === false` significa que el `update` condicional no tocó la fila: otro admin ya la resolvió, o la fecha de vencimiento ya pasó en el calendario de Argentina.
4. `p_motivo` es obligatorio en el rechazo. Va `trim()` antes de mandarlo. La función lo guarda en `motivo_rechazo`.

### listar_usuarios, cambiar_suspension_usuario y cambiar_rol_usuario

**Qué hace.** Administran cuentas. `listar_usuarios` arma la lista del panel y le agrega el email, que vive en `auth.users` y el cliente no puede leer. Las otras dos cambian suspensión y rol. Las tres exigen admin. No se puede operar sobre la cuenta propia, no se puede suspender a un admin y no se puede hacer admin a una cuenta suspendida.

**Bloque.** `src/services/usuarios.js`.

```js
return supabase.rpc('listar_usuarios');
```

```js
await supabase.rpc('cambiar_suspension_usuario', {
    p_usuario_id: usuarioId,
    p_suspendido: suspendido,
});
```

```js
await supabase.rpc('cambiar_rol_usuario', {
    p_usuario_id: usuarioId,
    p_rol: rol,
});
```

**Desglose.**

1. `listar_usuarios` no lleva parámetros. El email sale de `auth.users` dentro de la función, con permisos de definer. Un `select` a `profiles` no tiene esa columna.
2. `p_suspendido: true` suspende (`is_validado = false`). `false` reactiva. Suspender no impide el login: impide las acciones que chequean `is_validado`.
3. `p_rol` es `'admin'` o `'user'`. La función toma un lock de las dos filas (la propia y la destino) antes de comprobar `es_admin()`, para que dos admins no se degraden a la vez.
4. El error de negocio vuelve como `P0001` con un mensaje en español. El de “no sos admin” es `42501`. El servicio no los muestra crudos: pasa por `mensajeDeErrorRpc`.

### enviar_verificacion_dni y resolver_verificacion_dni

**Qué hace.** La primera la llama la persona dueña de la cuenta, después de subir las dos fotos. Pasa el estado a `pendiente` y devuelve las rutas viejas para borrarlas del bucket. La segunda la llama un admin: `p_aprobado` en `true` deja `dni_estado = 'aprobado'`; en `false`, `rechazado`.

**Bloque.** `src/services/verificacionDni.js`.

```js
const { data: anteriores, error } = await supabase.rpc('enviar_verificacion_dni', {
    p_frente: rutaFrente,
    p_dorso: rutaDorso,
});
```

```js
await supabase.rpc('resolver_verificacion_dni', {
    p_usuario_id: usuarioId,
    p_aprobado: aprobado,
});
```

**Desglose.**

1. Las fotos se suben a Storage antes del RPC. Si el RPC falla, el servicio borra las rutas nuevas. Si el RPC anda y había fotos anteriores, `anteriores` trae esas rutas y también se borran.
2. `enviar_verificacion_dni` solo acepta salir de `pendiente` o `rechazado`. Una cuenta ya aprobada no reentra por este RPC.
3. `resolver_verificacion_dni` exige admin y que la fila siga en `pendiente`. No recibe un motivo de rechazo: el proyecto todavía no guarda ese texto.
4. `publicar-medicamento` y `crear-solicitud` responden 403 si `dni_estado` no es `aprobado`. El RPC de resolución es lo que destraba esas acciones.

---

## Base de datos: tablas, triggers y funciones

### Tablas principales

**Qué hace.** El esquema vive en `supabase/migrations/`, en orden de timestamp. Las tablas del dominio son `profiles` (la persona), `medicamentos_habilitados` (el vademécum), `medicamentos` (la donación), `solicitudes` (el pedido), `solicitud_mensajes` (el chat), `notificaciones` y `aportes` (el dinero, aparte de los medicamentos).

**Bloque.** `supabase/migrations/20261002140351_create_medicamentos.sql`.

```sql
create table public.medicamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  medicamento_habilitado_id bigint references public.medicamentos_habilitados (id),
  nombre_comercial varchar not null,
  estado varchar not null default 'disponible'
    check (estado in ('disponible', 'pendiente_revision', 'reservado', 'entregado', 'rechazado')),
  fecha_vencimiento date not null
);
```

**Desglose.**

1. `public` es el esquema que PostgREST expone. `auth.users` está en otro esquema y el cliente no lo consulta directo.
2. Cada fila es una donación, no un producto genérico. El producto genérico es `medicamentos_habilitados`.
3. `estado` no es texto libre: el `check` rechaza cualquier otro valor, venga del cliente o de una función.
4. El alta real de una donación no hace `insert` desde el navegador. `publicar-medicamento` decide si el estado inicial es `disponible` (coincide con el vademécum) o `pendiente_revision`.

### PRIMARY KEY y FOREIGN KEY

**Qué hace.** La primary key identifica la fila y no se repite. La foreign key obliga a que el valor exista en la otra tabla. `on delete` dice qué pasa cuando se borra la fila apuntada.

**Bloque.** `profiles` apunta a Auth. `solicitudes` apunta al medicamento. El vademécum, después de `20261204122253_panel_admin.sql`, no se puede borrar si está en uso.

```sql
id uuid primary key references auth.users (id) on delete cascade
```

```sql
medicamento_id uuid not null references public.medicamentos (id) on delete restrict
```

```sql
foreign key (medicamento_habilitado_id)
  references public.medicamentos_habilitados (id)
  on delete restrict;
```

**Desglose.**

1. `profiles.id` es el mismo uuid que `auth.users.id`. No hay un id propio. Al borrar el usuario de Auth, `on delete cascade` borra el perfil.
2. `on delete restrict` en `solicitudes.medicamento_id` impide borrar un medicamento que todavía tiene pedidos. Por eso `eliminar_donacion` borra antes las solicitudes canceladas, en la misma transacción.
3. `medicamentos.user_id` es `on delete cascade`: si se va el perfil, se van sus donaciones.
4. El `on delete restrict` del vademécum reemplazó al `on delete set null` original. Borrar una entrada en uso tiene que fallar, no dejar la donación sin principio activo canónico.
5. Una FK no da permiso de lectura. Aunque `solicitudes` apunte a `medicamentos`, ver la fila depende de RLS.

### UNIQUE, CHECK, NOT NULL y DEFAULT

**Qué hace.** Restringen la fila en la base, no solo en el formulario. `NOT NULL` prohíbe el vacío, `DEFAULT` completa lo que el insert no manda, `UNIQUE` prohíbe el repetido, `CHECK` exige una condición.

**Bloque.** `supabase/migrations/20261002140343_create_profiles.sql` y la tabla de medicamentos.

```sql
dni varchar unique,
rol varchar not null default 'user' check (rol in ('user', 'admin')),
is_validado boolean not null default true,
```

```sql
cantidad_disponible integer not null check (cantidad_disponible >= 0),
estado varchar not null default 'disponible'
  check (estado in ('disponible', 'pendiente_revision', 'reservado', 'entregado', 'rechazado'))
```

**Desglose.**

1. `dni unique` rechaza dos cuentas con el mismo documento. El error vuelve al cliente como violación de único; el servicio lo traduce.
2. `default 'user'` cubre el alta del trigger. Aunque alguien mande otro rol en los metadatos, el trigger no copia ese campo.
3. El `check` de `estado` es la red última. La edge function igual hace el update condicional, porque el `check` no sabe decir “solo se reserva si estaba disponible”: solo sabe decir si el valor final es uno de la lista.
4. `NOT NULL` sin `DEFAULT` obliga a mandar la columna. `fecha_vencimiento` es ese caso. `created_at` tiene `default now()` y el insert no la manda.

### Índices

**Qué hace.** Aceleran un filtro o un orden. No cambian el resultado ni reemplazan a RLS. Sin índice, Postgres puede recorrer la tabla entera; con índice, entra por las columnas del índice.

**Bloque.** `supabase/migrations/20261002140351_create_medicamentos.sql`.

```sql
create index medicamentos_busqueda_idx
  on public.medicamentos (nombre_comercial, principio_activo, estado);
```

Hay otros del mismo tipo: `solicitudes_medicamento_id_idx`, `notificaciones_user_id_created_at_idx`, `aportes_user_id_created_at_idx`.

**Desglose.**

1. El catálogo filtra por nombre, principio activo y `estado = disponible`. El índice compuesto sigue ese acceso.
2. `notificaciones_user_id_created_at_idx` acompaña al `.eq('user_id').order('created_at')` de la campanita.
3. La primary key y las `unique` ya crean un índice. No se declara otro sobre `id`.
4. Un índice de más vuelve más lentos los insert. En el proyecto se indexan las columnas que las consultas y las FK usan.

### Triggers

**Qué hace.** Una función que Postgres corre sola antes o después de un `INSERT`, `UPDATE` o `DELETE`, una vez por fila (`for each row`). El cliente no la llama. Sirve para efectos que no se pueden olvidar: crear el perfil, poner `updated_at`, insertar una notificación.

**Bloque.** `supabase/migrations/20261002140343_create_profiles.sql`.

```sql
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

```sql
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
```

**Desglose.**

1. `after insert` ve la fila ya escrita. `handle_new_user` lee `new` (la fila de `auth.users`) e inserta `profiles`. Si el trigger falla, el alta de Auth también falla.
2. `before update` puede modificar `new`. `set_updated_at` hace `new.updated_at = now()` y devuelve `new`. El `update` sigue con esa fila.
3. `for each row` corre una vez por fila tocada, no una vez por sentencia.
4. Las notificaciones salen de triggers parecidos (`solicitudes_notificar_nueva`, `medicamentos_notificar_estado`). El cliente no tiene un `insert` en `notificaciones`.

### Funciones de base de datos (plpgsql)

**Qué hace.** Guardan lógica dentro de Postgres. `language sql` alcanza para una consulta. `language plpgsql` permite variables, `if` y varios pasos. `security definer` ejecuta con los permisos del dueño de la función, no con los de quien la llama, y por eso puede leer tablas que RLS le ocultaría. `set search_path = ''` evita que un esquema trucho se cuele en los nombres sin calificar.

**Bloque.** `supabase/migrations/20261005114637_rls_policies.sql`.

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

**Desglose.**

1. `returns boolean` y `exists (...)` devuelven verdadero o falso. No devuelven la fila del admin.
2. `security definer` hace falta porque la policy de `profiles` no deja ver el perfil de otra persona. Si `es_admin` corriera como el usuario, no podría leer `rol`.
3. `stable` le dice al planificador que, dentro de una sentencia, el resultado no cambia. No es `volatile`.
4. `(select auth.uid())` en vez de `auth.uid()` pelado ayuda al optimizador a tratarlo como una constante de la consulta.
5. Quien llama igual tiene que tener `grant execute`. El definer no publica la función solo.

### Máquinas de estado

**Qué hace.** El `check` solo dice qué valores existen. Qué transición es legal lo deciden la edge function o el RPC, con un `update ... where estado = '<el anterior>'`. Si otra petición ganó de mano, el update no toca filas y la función responde conflicto.

`medicamentos.estado`:

```
pendiente_revision → disponible          aprobar_donacion, si no venció
pendiente_revision → rechazado           rechazar_donacion
disponible → rechazado                   rechazar_donacion
disponible → reservado                   crear-solicitud
reservado → entregado                    confirmar-entrega
reservado → disponible                   cancelar-solicitud
```

`publicar-medicamento` crea la fila ya en `disponible` si coincide con el vademécum, o en `pendiente_revision` si el texto es libre.

`solicitudes.estado`:

```
(alta) → pendiente_receta                si requiere receta o es para un tercero
(alta) → pendiente_coordinacion          si no
pendiente_receta → pendiente_coordinacion    aprobar_receta
pendiente_receta → cancelado                rechazar_receta (libera el medicamento)
pendiente_coordinacion → en_camino → completado
pendiente_coordinacion | en_camino → cancelado
```

Mientras la solicitud está en `pendiente_receta`, el medicamento sigue `reservado`, no hay chat ni código visible, y el donante no recibe el aviso de pedido nuevo. En el panel, si ese pedido es para un tercero, `estado_visible` no es una columna: `agregarRecetaPendiente` en `src/services/donaciones.js` lo calcula.

```js
estadoVisible = solicitudReceta.es_para_tercero ? 'pendiente_dni_tercero' : 'pendiente_receta';
```

`pendiente_dni_tercero` entra en el filtro “En revisión” de `useModeracion`. El admin ve “DNI a verificar” y resuelve receta y DNI del tercero juntos.

`profiles.dni_estado`:

```
pendiente → aprobado | rechazado         resolver_verificacion_dni
rechazado → pendiente                    enviar_verificacion_dni, al subir fotos de nuevo
```

Las cuentas que ya existían se migraron a `aprobado`.

`aportes.estado`:

```
iniciado → pendiente | aprobado | rechazado
aprobado → devuelto                      solo con el mismo pago_id
```

`devuelto` es final. `aplicar_pago_aporte` impide que un webhook tardío pise un pago ya aprobado.

**Desglose.**

1. Cada flecha es un `update` condicionado al estado anterior. El `check` no ordena las flechas: si alguien escribe `entregado` directo, el `check` lo deja pasar. Por eso el cliente no tiene `grant` de update sobre `medicamentos.estado`.
2. `estado_visible` se calcula en el servicio para la pantalla de admin. No se persiste y no se puede usar en una policy.
3. Pedir para un tercero (`es_para_tercero`) fuerza `pendiente_receta` aunque el medicamento no lleve receta. El DNI del tercero no se le muestra al donante: esas columnas no están en el `grant` de `authenticated`.

---

## Seguridad por filas (RLS) y permisos

RLS agrega un `WHERE` invisible a cada consulta. Con la policy apagada o inexistente, y RLS habilitado, no se ve ninguna fila. Las policies están en `supabase/migrations/20261005114637_rls_policies.sql` y en las migraciones posteriores. El service role de las edge functions no pasa por RLS.

### using y with check

**Qué hace.** `using` decide qué filas existentes se pueden leer o tocar. `with check` decide si la fila nueva, o la fila ya modificada, tiene permitido quedar así. En un `SELECT` solo importa `using`. En un `INSERT` solo importa `with check`. En un `UPDATE` importan los dos: la fila de antes y la de después.

**Bloque.** El catálogo y el perfil.

```sql
create policy "medicamentos: catálogo público"
  on public.medicamentos for select to anon, authenticated
  using (estado = 'disponible' and fecha_vencimiento >= current_date);
```

```sql
create policy "profiles: editar el propio"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
```

**Desglose.**

1. `for select to anon, authenticated` incluye a quien no tiene sesión. El catálogo se puede mirar sin cuenta. `anon` no entra en las policies de `for update`.
2. `using` del catálogo esconde reservados, vencidos, rechazados y los que esperan revisión. El donante igual ve los suyos por otra policy (`user_id = auth.uid()`). Las policies del mismo comando se combinan con OR.
3. En el update del perfil, `using` impide elegir la fila de otra persona. `with check` impide cambiar el `id` al de otra persona en el mismo update: la fila resultante también tiene que ser la propia.
4. Una policy de `select` no da permiso de `update`. Son comandos distintos.

**Contraste de parcial.** `using` filtra lo que ya está. `with check` valida lo que va a quedar escrito. En el catálogo alcanza `using`, porque nadie inserta por esa policy. En el perfil hacen falta los dos, porque un update lee la fila vieja y escribe la nueva. En Storage, la subida es un `insert`: la policy de “subir en su carpeta” usa `with check`, no `using`.

### auth.uid()

**Qué hace.** Devuelve el uuid del JWT de la petición, o `null` si no hay sesión. Es la identidad con la que se escriben las policies. Dentro de una edge function con service role, `auth.uid()` no es el usuario: la función ya lo sacó del token y filtra por ese id a mano.

**Bloque.**

```sql
using (id = (select auth.uid()) or (select public.es_admin()));
```

**Desglose.**

1. Se compara con la primary key de `profiles`, que es el mismo uuid que Auth.
2. El `(select ...)` permite que Postgres evalúe la función una vez por consulta.
3. `es_admin()` también llama a `auth.uid()` por dentro. Un admin pasa esta policy aunque el id no sea el suyo.
4. En el cliente no se llama a `auth.uid()`. El equivalente es `sesion.value.user.id`, y no es una prueba: el servidor vuelve a mirar el token.

### Helpers security definer

**Qué hace.** Una policy que lee otra tabla protegida por RLS puede disparar otra policy, y esa otra puede volver a la primera: recursión. Un helper `security definer` lee sin pasar por RLS y corta el ciclo. También esconde columnas, como `participantes_solicitud`.

**Bloque.** `es_participante` y la policy del chat.

```sql
create or replace function public.es_participante(p_solicitud_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.solicitudes s
    join public.medicamentos m on m.id = s.medicamento_id
    where s.id = p_solicitud_id
      and (select auth.uid()) in (s.receptor_id, m.user_id)
  );
$$;
```

```sql
create policy "solicitud_mensajes: leen los participantes"
  on public.solicitud_mensajes for select to authenticated
  using (public.es_participante(solicitud_id));
```

**Desglose.**

1. Saber si podés leer un mensaje exige mirar `solicitudes` y `medicamentos`. Esas tablas tienen RLS que a su vez mira solicitudes. Sin el helper, la policy se llama a sí misma.
2. `security definer` lee las dos tablas con los permisos del dueño. La función igual exige que `auth.uid()` sea el receptor o el donante. No abre la tabla a cualquiera.
3. `es_admin` es el otro helper. Las policies de “el admin ve todas” lo usan en vez de un `select` a `profiles` desde la policy.
4. Realtime respeta esta policy. El canal del chat no entrega inserts a quien no sea participante, aunque conozca el nombre del canal.

### Grants

**Qué hace.** El `GRANT` da permiso de usar la tabla, la columna o la función. RLS decide qué filas, el grant decide qué operación y qué columnas. Las dos capas se aplican. Un `REVOKE` saca el permiso que Postgres da por default.

**Bloque.** `supabase/migrations/20261005114637_rls_policies.sql`.

```sql
revoke update on public.profiles from anon, authenticated;
grant update (telefono, direccion, localidad) on public.profiles to authenticated;
```

Migraciones posteriores agregan columnas al mismo grant (`name`, `dni`, `provincia`). `rol` e `is_validado` no están en la lista.

**Desglose.**

1. El `revoke` saca el update de toda la fila. Sin eso, el `grant` por columna se sumaría a un update total que ya existía.
2. El `grant` nombra columnas. Un `.update({ rol: 'admin' })` desde el cliente falla aunque la policy de fila deje tocar “la fila propia”.
3. `notificaciones` tiene `grant update (leida)`. El cliente puede marcar leída y no puede cambiar `mensaje` ni `user_id`. El `insert` de notificaciones no se le otorga: lo hacen los triggers.
4. Ejecutar un RPC necesita `grant execute`. Las funciones de admin lo tienen para `authenticated`, y adentro vuelven a preguntar `es_admin()`.

**Contraste de parcial.** RLS responde “esta fila sí, esta fila no”. El grant responde “esta operación y estas columnas sí”. Una persona puede tener RLS a favor (`id = auth.uid()`) y igual no poder escribir `rol`, porque el grant no incluye esa columna. Al revés, un grant de `select` sobre la tabla no muestra las filas que la policy rechaza.

---

## Storage (archivos)

Los archivos no van en una columna bytea. Van a un bucket, y la tabla guarda la ruta o la URL. Hay tres buckets: `fotos-envases` (público), `recetas-medicas` (privado) y `dni-verificacion` (privado). La subida pasa por `src/services/storage.js`.

### Bucket público (fotos-envases)

**Qué hace.** Guarda las fotos del envase. El bucket es público: quien tenga la URL la abre sin JWT. La escritura no es pública: solo el dueño sube en su carpeta.

**Bloque.** `src/services/storage.js`, usado con el bucket `fotos-envases`.

```js
export async function subirArchivo(ruta, archivo, bucket) {
    return supabase.storage.from(bucket).upload(ruta, archivo);
}
```

La ruta es `{userId}/{uuid}.jpg`. El límite del bucket es 5 MB y los MIME permitidos son jpeg, png y webp.

**Desglose.**

1. `upload` manda el `File` del input. La ruta la arma el servicio antes, con el id del usuario como primera carpeta.
2. Si la policy de Storage no coincide con esa carpeta, `upload` vuelve con `error` aunque el usuario esté logueado.
3. La URL que se guarda en `fotos_envase` sale de `getPublicUrl`, no del path pelado.

### Bucket privado (recetas-medicas)

**Qué hace.** Guarda la foto de la receta. El bucket no es público: la URL estilo “object/public” que a veces queda en `receta_medica_url` no se puede abrir directo. Para verla hace falta una URL firmada.

**Bloque.** La misma `subirArchivo`, con otro bucket. `crear-solicitud` comprueba el prefijo antes de aceptar la solicitud.

```js
const prefijoReceta = supabaseUrl + '/storage/v1/object/public/recetas-medicas/' + usuario.id + '/';

if (requiereReceta) {
    if (recetaUrl === '' || !recetaUrl.startsWith(prefijoReceta)) {
        return responder({ error: 'Este medicamento requiere la foto de una receta médica. Volvé a subirla.' }, 400);
    }
}
```

**Desglose.**

1. El prefijo incluye el id de quien llama. Una URL de la receta de otra persona no pasa, aunque el string esté bien formado.
2. Si el medicamento no requiere receta, una URL no vacía también se rechaza. No se guarda una receta de más.
3. “Requiere receta” es: `medicamento_habilitado_id` nulo (texto libre) o la fila del vademécum con `requiere_receta = true`.
4. El admin no usa la URL pública para mirarla. Pide una firmada.

### Bucket privado (dni-verificacion)

**Qué hace.** Guarda frente y dorso del DNI. La carpeta es el id del usuario. Esas rutas viven en `profiles` (`dni_frente_path`, `dni_dorso_path`). El donante no las ve cuando el DNI es de un tercero: esas columnas ni siquiera están en el grant.

**Bloque.** `enviarVerificacionDni` sube y después registra.

```js
const subida = await subirFotosDni(userId, frente, dorso);
const [rutaFrente, rutaDorso] = subida.rutas;

const { data: anteriores, error } = await supabase.rpc('enviar_verificacion_dni', {
    p_frente: rutaFrente,
    p_dorso: rutaDorso,
});
```

**Desglose.**

1. Primero el archivo, después la fila. Si se escribiera la ruta antes de tener el archivo, el admin abriría un path vacío.
2. Las fotos de un tercero van a `{userId}/terceros/`. El RPC `obtener_dni_tercero` se las muestra solo al admin.
3. Dueño y admin pueden leer el bucket. El resto no tiene policy de select sobre esos objetos.

### getPublicUrl

**Qué hace.** Arma la URL pública a partir del path. No hace un pedido de red y no comprueba que el archivo exista. En un bucket privado, la URL se arma igual y el navegador recibe 400 o 403 al abrirla.

**Bloque.** `src/services/storage.js`.

```js
export function obtenerUrlArchivo(ruta, bucket) {
    const { data } = supabase.storage.from(bucket).getPublicUrl(ruta);
    return data.publicUrl;
}
```

**Desglose.**

1. No es `async`. No hay `error` útil: si la ruta está mal, igual vuelve un string.
2. Se usa para `fotos-envases`, que es público. Esas URLs se guardan en el array `fotos_envase`.
3. `obtenerRutaDeUrl` hace el camino inverso: corta la URL en `/{bucket}/` para volver a tener el path cuando hay que borrar el archivo.

### createSignedUrl

**Qué hace.** Pide al servidor una URL temporaria para leer un objeto privado. Quien la abre no necesita sesión, hasta que vence.

**Bloque.** `src/services/storage.js`.

```js
export async function obtenerUrlFirmada(ruta, bucket, segundos = 300) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(ruta, segundos);
    if (error) {
        console.error(error);
        return '';
    }
    return data.signedUrl;
}
```

**Desglose.**

1. `segundos = 300` es el default: cinco minutos. El admin que deja la ficha abierta tiene que volver a pedir la URL si venció.
2. Si falla, devuelve `''` y no la URL a medias. La pantalla distingue “no hay imagen” de una imagen rota.
3. Firmar exige que la policy de `select` deje ver ese objeto. El service role puede firmar sin esa policy; el cliente, no.
4. No se guarda la URL firmada en la tabla. Se guarda el path y se firma al mostrar.

### remove

**Qué hace.** Borra objetos por path. En Ecofarma es de mejor esfuerzo: si falla, se loguea y no se tapa el error de la operación principal (la donación ya se eliminó, la foto quedó huérfana).

**Bloque.** `src/services/storage.js`.

```js
export async function borrarArchivos(rutas, bucket) {
    const rutasValidas = rutas.filter((ruta) => ruta !== '');
    if (rutasValidas.length === 0) {
        return;
    }
    const { error: errorBorrar } = await supabase.storage.from(bucket).remove(rutasValidas);
    if (errorBorrar) {
        console.error(errorBorrar);
    }
}
```

**Desglose.**

1. `remove` recibe un array. Una sola ruta también va adentro de un array.
2. Las rutas vacías se filtran. Mandar `''` no significa “borrar el bucket”.
3. No devuelve el error al llamador. Quien llama ya tomó la decisión de negocio; este paso limpia.
4. La policy de delete de `fotos-envases` exige que la primera carpeta sea `auth.uid()`. El admin que borra archivos de otra persona lo hace desde una edge function con service role, no con esta policy.

### Políticas de Storage

**Qué hace.** RLS sobre `storage.objects`. `bucket_id` elige el bucket y `storage.foldername(name)` parte el path en carpetas. La primera carpeta tiene que ser el id de quien sube.

**Bloque.** `supabase/migrations/20261015154500_bucket_fotos_envases.sql`.

```sql
create policy "fotos-envases: subir en su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-envases'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
```

**Desglose.**

1. `for insert` usa `with check`: el objeto todavía no existe, no hay `using`.
2. `[1]` es la primera carpeta. En Postgres los arrays de `foldername` empiezan en 1. Tiene que ser igual al uid como texto.
3. La policy de select y la de delete repiten el mismo predicado. Subir no implica poder borrar si falta la policy de delete.
4. `dni-verificacion` agrega una policy de select para `es_admin()`, sin limitar a la carpeta propia. Si no, el admin no podría mirar el documento que tiene que aprobar.
5. Un bucket `public = true` deja leer por URL. Las policies de `select` igual importan para listar y para firmar desde el cliente.

---

## Realtime (chat y notificaciones en vivo)

**Qué hace.** El navegador se suscribe a un canal. Postgres avisa los `INSERT` (y, si se pidiera, updates o deletes) que pasen el filtro y la policy de RLS. La pantalla agrega la fila sin volver a hacer `select`. Hay dos canales: `solicitud:{id}:mensajes` y `usuario:{id}:notificaciones`.

**Bloque.** `src/services/mensajes.js`.

```js
export function suscribirMensajesSolicitud(solicitudId, alInsertar) {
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
            (payload) => {
                alInsertar(payload.new);
            },
        )
        .subscribe();

    return () => supabase.removeChannel(canal);
}
```

`notificaciones.js` repite el patrón con `usuario:${userId}:notificaciones` y `filter: user_id=eq.${userId}`.

**Desglose.**

1. `.channel` abre el nombre. El nombre no autoriza: RLS autoriza. El filtro solo ahorra eventos que igual se descartarían.
2. `event: 'INSERT'` no avisa edits. Marcar una notificación como leída no viaja por este canal; la pantalla la actualiza en local porque ella misma hizo el `update`.
3. `payload.new` es la fila nueva. `alInsertar` en el chat es `agregarMensaje`, que no duplica si el id ya está (el emisor también hizo `.select()` al insertar).
4. La función devuelve el unsubscribe. `useMensajes` lo guarda y lo llama en `onUnmounted`. `removeChannel` saca el canal del cliente; si no, al reabrir el chat quedarían dos suscripciones y cada mensaje se vería dos veces.
5. El chat solo existe cuando la solicitud está en `pendiente_coordinacion` o `en_camino`. En `pendiente_receta` no hay canal que mostrar: el donante todavía no fue notificado.

### Publicación Realtime

**Qué hace.** Postgres solo emite cambios de las tablas que están en la publicación `supabase_realtime`. Crear la tabla no alcanza.

**Bloque.**

```sql
alter publication supabase_realtime add table public.solicitud_mensajes;
alter publication supabase_realtime add table public.notificaciones;
```

**Desglose.**

1. Están en `20261006224509_realtime_solicitud_mensajes.sql` y `20261210224537_notificaciones.sql`.
2. Sin esas líneas, `.subscribe()` conecta y no llega ningún evento. No es un error de RLS: es que la tabla no publica.
3. Agregar la tabla a la publicación no saltea RLS. Un tercero suscrito al canal no recibe el insert.

### Notificaciones generadas por triggers

**Qué hace.** El navegador no inserta notificaciones. Un trigger `security definer`, después del cambio de dominio, inserta la fila. Realtime se la entrega a quien la policy deje leer (`user_id = auth.uid()`).

**Bloque.**

```sql
create trigger solicitudes_notificar_nueva
  after insert on public.solicitudes
  for each row execute function public.notificar_nueva_solicitud();
```

**Desglose.**

1. `after insert` ya tiene el id de la solicitud. La función escribe en `notificaciones` para el donante, salvo que el estado inicial sea `pendiente_receta`: en ese caso el donante no se entera hasta que un admin aprueba.
2. Otros triggers cubren el mensaje nuevo, el cambio de estado del medicamento y los cambios de perfil (bienvenida, DNI, suspensión). Cada `tipo` tiene que existir en el `check` de la columna y en `src/constants/tiposNotificacion.js`.
3. `cancelar-solicitud` escribe `cancelada_por` antes, porque el trigger corre con service role y `auth.uid()` ahí es null: sin esa columna no sabría a quién avisarle.
4. El cliente solo tiene `grant` de update sobre `leida`. Un insert desde el navegador lo rechaza el grant, aunque alguien arme el `from('notificaciones')`.

---

## Edge Functions

Son programas Deno que corren en el servidor de Supabase, no en el navegador. Las de Ecofarma están en `supabase/functions/<nombre>/index.js`. Usan el service role para escribir, y por eso repiten a mano las reglas que RLS no va a aplicar. En `config.toml` tienen `verify_jwt = false`: la función valida el token ella, o valida otra cosa (la firma del webhook).

### Estructura

**Qué hace.** `Deno.serve` recibe el `Request`. La función mira el método, arma un cliente con service role, valida, escribe y responde JSON.

**Bloque.** `supabase/functions/crear-solicitud/index.js`.

```js
Deno.serve(async function (req) {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }
    if (req.method !== 'POST') {
        return responder({ error: 'Acción no permitida.' }, 405);
    }
    const supabase = createClient(
        Deno.env.get('SUPABASE_URL'),
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );
});
```

**Desglose.**

1. `OPTIONS` responde antes de autenticar. Es el preflight del navegador; no trae la operación de verdad.
2. Todo lo que no sea `POST` vuelve 405. `GET` no crea solicitudes.
3. `createClient` con service role es un cliente nuevo por request. No es el cliente del navegador.
4. `responder` serializa `{ error }` o `{ id }` y pone el status. El frontend lo lee con `src/lib/erroresFuncion.js`.

### CORS y preflight

**Qué hace.** El navegador, antes de un `POST` con `Authorization` y `Content-Type: application/json`, manda un `OPTIONS`. Si la respuesta no trae los headers CORS, el `POST` real ni se hace. La función tiene que responder ese `OPTIONS` y repetir los headers en la respuesta real.

**Bloque.** `supabase/functions/crear-solicitud/index.js`.

```js
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
```

**Desglose.**

1. `Allow-Origin: *` acepta el origen del dev server y el de producción. Estas funciones no usan cookies de sesión del navegador: el token va en un header, así que el `*` no abre una sesión por cookie.
2. `Allow-Headers` tiene que nombrar `authorization`, `apikey` y `content-type`. Si falta uno, el preflight falla y en la pestaña de red se ve el `OPTIONS` en rojo, no el `POST`.
3. `responder` copia esos headers en el 201 y en el 409. Un error sin CORS se ve en el navegador como fallo de red, no como el mensaje en español.

### Autenticación manual

**Qué hace.** Con `verify_jwt = false`, Supabase no rechaza un token vencido antes de entrar a la función. El código llama a `auth.getUser(token)` y después lee el perfil.

**Bloque.** El tramo de `crear-solicitud` que sigue al token.

```js
const { data: perfil, error: errorPerfil } = await supabase
    .from('profiles')
    .select('is_validado, dni_estado, dni')
    .eq('id', usuario.id)
    .single();

if (!perfil.is_validado) {
    return responder({ error: 'Tu cuenta está suspendida, no podés solicitar medicamentos.' }, 403);
}
if (perfil.dni_estado !== 'aprobado') {
    return responder({ error: 'Todavía no verificamos tu DNI. ...' }, 403);
}
```

**Desglose.**

1. 401 si no hay usuario. 403 si hay usuario pero no puede hacer esta acción.
2. `is_validado` en `false` es la suspensión. El login sigue andando; esta función no.
3. `dni_estado` se chequea acá y también en `publicar-medicamento`. Son las dos acciones que el DNI destraba.
4. El webhook de Mercado Pago no usa este esquema: no hay usuario. Ver la sección de HMAC.

### Secretos

**Qué hace.** `Deno.env.get` lee variables del entorno de la función. No llevan prefijo `VITE_`: ese prefijo las metería en el JavaScript público. En local salen de `supabase/functions/.env`. En el proyecto hosteado se cargan en el dashboard.

**Bloque.** `supabase/functions/crear-aporte/index.js` y `supabase/functions/_shared/mercadopago.js`.

```js
if ((Deno.env.get('MP_ACCESS_TOKEN') ?? '') === '') {
    console.error('Faltan MP_ACCESS_TOKEN o SITIO_URL (con https) en las variables de la función.');
}
```

```js
const token = Deno.env.get('MP_ACCESS_TOKEN') ?? '';
```

**Desglose.**

1. `?? ''` convierte `undefined` en string vacío para comparar una sola vez.
2. `MP_ACCESS_TOKEN` habla con la API de Mercado Pago. `MP_WEBHOOK_SECRET` valida la firma. `SITIO_URL` arma las URLs de vuelta. Ninguna se importa en `src/`.
3. `SUPABASE_SERVICE_ROLE_KEY` también es un secreto de la función. El anon key no podría hacer el update condicional salteando RLS, ni borrar usuarios.
4. Si falta el token, la función falla al armar el checkout. No inventa una URL de pago.

### Código compartido (_shared)

**Qué hace.** Lo que usan varias funciones (CORS de Mercado Pago, la firma, aplicar el pago) vive en `supabase/functions/_shared/` y se importa con una ruta relativa. No es un paquete npm.

**Bloque.** `supabase/functions/webhook-mercadopago/index.js`.

```js
import { aplicarPagoAlAporte, firmaValida, obtenerPago, responder } from '../_shared/mercadopago.js';
```

**Desglose.**

1. `../_shared/` sale de la carpeta de la función y entra a `_shared`. Cada función sigue teniendo su `index.js` con el `Deno.serve`.
2. `responder` está duplicado en las funciones de solicitudes y centralizado en el archivo de Mercado Pago. Las de solicitudes no importan ese archivo: no necesitan el SDK de pagos.
3. Cambiar la validación de la firma en `_shared` afecta al webhook y a quien más la importe. No hay que copiar el HMAC en cada función.

### Borrar un usuario: auth.admin

**Qué hace.** `auth.admin.deleteUser` existe solo con service role. `eliminar-cuenta` lo llama después de comprobar que quien pide es un admin no suspendido, que no se está borrando a sí mismo y que el destino no es otro admin. Antes corre el RPC `preparar_eliminacion_cuenta`, que suelta los medicamentos reservados y devuelve paths de Storage.

**Bloque.** `supabase/functions/eliminar-cuenta/index.js`.

```js
const { data: rutas, error: errorPreparar } = await supabase.rpc('preparar_eliminacion_cuenta', {
    p_usuario_id: usuarioId,
});

const { error: errorBorrar } = await supabase.auth.admin.deleteUser(usuarioId);
```

**Desglose.**

1. El RPC es `security definer` e idempotente. Si `deleteUser` falla, se puede reintentar la función entera.
2. `deleteUser` dispara el `on delete cascade` del perfil y, en cadena, lo que cuelgue del perfil. Por eso la preparación tiene que correr antes: hay reservas que hay que soltar, no solo borrar.
3. Después del delete, la función borra archivos de los tres buckets con las rutas que devolvió el RPC. Si ese borrado falla, la cuenta ya no existe: se loguea y no se revive al usuario.
4. El cliente la invoca con `functions.invoke('eliminar-cuenta')` desde `src/services/usuarios.js`. No hay un botón de “borrarme” para la persona común.

### Aportes con Mercado Pago

**Qué hace.** `crear-aporte` crea la fila en `iniciado` y devuelve la URL de Checkout Pro. `verificar-aporte` corre cuando la persona vuelve al sitio y le pregunta a Mercado Pago el estado real. `webhook-mercadopago` recibe el aviso del servidor de Mercado Pago. Ninguna de las tres cree el `status` que venga en la URL de retorno.

**Bloque.** `src/services/aportes.js` y el salto del composable.

```js
const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('crear-aporte', {
    body: { monto },
});
```

```js
window.location.assign(resultado.urlPago);
```

**Desglose.**

1. `crear-aporte` acepta anónimos. Aportar no exige cuenta. El monto se vuelve a validar en la función, con los mismos topes que `src/constants/aportes.js` y que el `check` de la tabla.
2. `url_pago` es la única pieza que el navegador necesita. El id de pago de Mercado Pago no se confía al cliente.
3. Al volver, `verificar-aporte` llama a la API de Mercado Pago con el access token. La query `?status=approved` de la URL de retorno no mueve la fila a `aprobado`.
4. El cambio de estado lo hace el RPC `aplicar_pago_aporte`, solo desde service role. El cliente no tiene update sobre `aportes`.

### Webhooks y firma HMAC

**Qué hace.** Mercado Pago llama a la función sin JWT de usuario. La autenticidad es el header `x-signature`: un HMAC-SHA256 del manifest con `MP_WEBHOOK_SECRET`. Si la firma no cierra, se responde 401 y no se toca la base.

**Bloque.** `supabase/functions/webhook-mercadopago/index.js`.

```js
const firmado = await firmaValida(req, idDeLaUrl, Deno.env.get('MP_WEBHOOK_SECRET') ?? '');
if (!firmado) {
    return responder({ error: 'Firma no válida.' }, 401);
}
```

**Desglose.**

1. `firmaValida` lee `x-signature` (`ts` y `v1`) y `x-request-id`, arma el manifest y compara en tiempo constante. Comparar con `===` un hex largo filtra información por el tiempo de respuesta.
2. Secreto vacío o header vacío devuelven `false`. No hay un modo “en desarrollo no verifico”.
3. Después de la firma, la función igual pide el pago a la API (`obtenerPago`). El body del webhook no es la fuente del monto ni del estado.
4. Responde 200 en los casos que no tiene sentido reintentar (pago de prueba que no existe) y 500 solo si el fallo es transitorio, para que Mercado Pago vuelva a intentar.

### Códigos HTTP

**Qué hace.** El status le dice al cliente qué pasó, además del `{ error }` en español. `erroresFuncion.js` se queda con el mensaje del body.

**Bloque.** Los que usa `crear-solicitud`.

```js
return responder({ error: 'Ese medicamento ya fue solicitado por otra persona.' }, 409);
```

```js
return responder({ id: nuevaSolicitud.id }, 201);
```

**Desglose.**

1. `200` es un ok sin crear recurso (el webhook que ignora un aviso). `201` es “creé la solicitud”.
2. `400` es el body imposible: medicamento propio, receta que no corresponde, fecha vencida.
3. `401` es sin identidad. `403` es identidad sin permiso (suspendido, DNI no aprobado, no admin).
4. `404` es “no está esa fila”. `405` es el método equivocado. `409` es conflicto de estado: otro request ganó la reserva. `500` es un fallo inesperado, con una frase genérica; el detalle va a `console.error`, no al cliente.

### Concurrencia optimista

**Qué hace.** Dos personas pueden pedir el mismo medicamento a la vez. El update solo afecta la fila si el estado sigue siendo el esperado. La que llega segunda ve cero filas y recibe 409. No hay un `select` previo que “reserve” de verdad: entre el select y el update, la otra petición puede colarse. La condición va en el mismo `update`.

**Bloque.** `supabase/functions/crear-solicitud/index.js`.

```js
const { data: reservado, error: errorReserva } = await supabase
    .from('medicamentos')
    .update({ estado: 'reservado' })
    .eq('id', medicamentoId)
    .eq('estado', 'disponible')
    .select('id')
    .maybeSingle();

if (reservado === null) {
    return responder({ error: 'Ese medicamento ya fue solicitado por otra persona.' }, 409);
}
```

**Desglose.**

1. Los dos `.eq` son AND. El id elige la donación; `estado = disponible` es la condición optimista.
2. `.select('id').maybeSingle()` distingue “no se actualizó” (`null`) de un error de Postgres (`errorReserva`, que responde 500).
3. `.single()` acá sería un falso 500 cuando la fila no cambió, porque cero filas es un error de `.single()`.
4. El mismo patrón está en `confirmar-entrega` y `cancelar-solicitud`: el `where` lleva el estado anterior (`en_camino`, `reservado`, etc.).

### Compensación manual

**Qué hace.** No hay una transacción que envuelva el update del medicamento y el insert de la solicitud a través de dos llamadas del cliente HTTP. Si el insert falla después de haber reservado, la función deshace la reserva a mano. Si ese deshacer también falla, queda registrado en el log: el medicamento seguiría `reservado` sin solicitud.

**Bloque.** `supabase/functions/crear-solicitud/index.js`.

```js
if (errorInsert) {
    console.error(errorInsert);
    const { error: errorRevertir } = await supabase
        .from('medicamentos')
        .update({ estado: 'disponible' })
        .eq('id', medicamentoId)
        .eq('estado', 'reservado');
    if (errorRevertir) {
        console.error(errorRevertir);
    }
    return responder({ error: MENSAJE_ERROR_GENERAL }, 500);
}
```

**Desglose.**

1. El primer paso (reservar) ya se commiteó. Por eso existe el segundo update, y no un `rollback` de SQL.
2. El `.eq('estado', 'reservado')` evita librar un medicamento que, en el medio, otra operación hubiera movido.
3. `cancelar-solicitud` hace el camino inverso y también compensa: si libera el medicamento y después no puede marcar la solicitud como cancelada, vuelve a poner `reservado`.
4. La compensación no le miente al cliente. Aunque el revert haya andado, la respuesta sigue siendo 500: la solicitud no se creó.

### Invocar desde el cliente

**Qué hace.** `functions.invoke` hace el `POST`, adjunta la sesión si hay, y parsea el JSON. El servicio traduce el error al `{ ok, error }` que el composable entiende.

**Bloque.** `src/services/solicitudes.js`.

```js
const { data: respuesta, error: errorFuncion } = await supabase.functions.invoke('crear-solicitud', {
    body: { medicamento_id, receta_medica_url },
});
```

**Desglose.**

1. El nombre es el de la carpeta (`crear-solicitud`), no una URL armada a mano.
2. `body` es el JSON. La función lo lee con `req.json()`. Los nombres de las propiedades tienen que coincidir con lo que la función desestructura.
3. Si la función responde 4xx o 5xx, `errorFuncion` viene lleno y `data` no se usa. `leerMensajeDeError` saca el `error` en español del body.
4. Un 201 con `{ id }` queda en `respuesta`. El composable sigue desde ese id (navegar al chat, o mostrar el pendiente de receta).

---

## Configuración y entorno local

**Qué hace.** El CLI de Supabase aplica migraciones, sirve funciones y las despliega. En este proyecto el CLI está como devDependency y `supabase/config.toml` fija los puertos locales (API 54321, base 54322, Studio 54323). El dueño del repo no usa Docker, así que el stack local no se levanta en esta máquina: las migraciones y el deploy se corren contra el proyecto hosteado.

**Bloque.** Comandos del CLI, para el proyecto hosteado cuando haga falta una migración o una función:

```bash
pnpm exec supabase start
pnpm exec supabase db reset
pnpm exec supabase functions serve
pnpm exec supabase functions deploy <nombre>
```

**Desglose.**

1. `supabase start` levanta API, base, Auth, Storage y el runtime de funciones en local. Exige Docker. Sin Docker, este comando no es el camino de verificación de la app.
2. `db reset` vuelve a aplicar `supabase/migrations/` y después `supabase/seed.sql`. El seed tiene contraseñas de desarrollo y no se corre contra producción.
3. `functions serve` lee `supabase/functions/.env`. Ahí van `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` y `SITIO_URL`, sin prefijo `VITE_`.
4. `functions deploy <nombre>` publica una función. El frontend desplegado sigue usando `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` de su entorno, copiados desde `.env.example` a `.env.local`.
5. SMTP, Site URL, Redirect URLs y la plantilla de recuperación de contraseña no están en el repo: se configuran en el dashboard de Auth. Sin SMTP propio, el mail de recuperación solo le llega a los miembros del equipo del proyecto.
