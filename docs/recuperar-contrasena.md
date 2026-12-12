# Guía de estudio: recuperación de contraseña en Ecofarma

Esta guía explica, pieza por pieza, cómo funciona el "¿Olvidaste tu contraseña?" de Ecofarma. Cada bloque de código va seguido de un desglose de lo que hace cada parte.

La función tiene tres capas:

1. **Supabase Auth:** genera el enlace seguro, lo manda por mail y valida el cambio. No hay tablas ni migraciones nuevas.
2. **Servicio y composable:** hablan con Supabase, validan los datos y traducen los errores al español.
3. **Frontend (Vue):** dos pantallas nuevas (`/olvide-contrasena` y `/restablecer-contrasena`) y un link en el login.

---

## 1. Conceptos previos

### 1.1. Qué es SMTP

**SMTP** (*Simple Mail Transfer Protocol*) es el protocolo con el que un programa entrega un mail a un servidor que lo despacha. Supabase genera el mensaje, pero no es un servicio de correo: necesita un "cartero" SMTP que lo envíe. En Ecofarma ese cartero es una cuenta de Gmail dedicada.

Sin SMTP propio, Supabase usa un servicio interno que **solo entrega a miembros del equipo del proyecto**. Cualquier otro destinatario falla con el código `email_address_not_authorized`. Por eso la configuración manual es obligatoria en producción.

### 1.2. Flujo de recuperación

```
/login ──> /olvide-contrasena ──> mail con enlace ──> /restablecer-contrasena ──> /catalogo
 (link)     (pide el email)        (lo manda Supabase)   (elige contraseña nueva)   (ya con sesión)
```

1. La persona escribe su email.
2. Supabase manda un mail con un enlace de un solo uso.
3. Al abrir el enlace, Supabase crea una **sesión de recuperación**: la persona queda autenticada, pero con el único fin de cambiar su contraseña.
4. La persona elige la contraseña nueva y la app la guarda con `updateUser`.

### 1.3. Hash de la URL

Todo lo que va después de `#` en una dirección es el **hash**. El navegador no lo envía al servidor, pero el JavaScript de la página sí puede leerlo. Supabase usa el hash para devolver datos a la app:

```
https://tu-app.vercel.app/restablecer-contrasena#access_token=eyJ...&type=recovery
```

Cuando el enlace falló (venció o ya se usó), el hash trae el motivo:

```
#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired
```

Como el hash puede contener un `access_token` (una credencial), conviene sacarlo de la barra de direcciones apenas se procesa.

### 1.4. `redirectTo`

Es la dirección a la que Supabase manda a la persona al hacer clic en el mail. Supabase **solo la respeta si está en la lista "Redirect URLs"** del dashboard; si no está, redirige al "Site URL" (la home) y la persona nunca llega a la pantalla de contraseña nueva.

### 1.5. Anti-enumeración

Si la pantalla dijera "ese email no existe", cualquiera podría descubrir quién tiene cuenta en Ecofarma. Supabase responde **sin error** tanto si el email existe como si no, y la app muestra siempre el mismo mensaje: "Si hay una cuenta con ese email...".

---

## 2. Capa de servicio: `src/services/auth.js`

Esta es la única capa que habla con Supabase. Las funciones devuelven `{ data, error }` y no lanzan excepciones.

### 2.1. Pedir el mail

```js
export async function solicitarRecuperacionContrasena(email) {
    return supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/restablecer-contrasena`,
    });
}
```

Desglose:

- **`supabase.auth.resetPasswordForEmail`**: método de Supabase que genera el enlace y dispara el mail con la plantilla "Reset Password".
- **`email.trim()`**: saca espacios sobrantes que el navegador a veces agrega al autocompletar.
- **`window.location.origin`**: el dominio desde el que se pidió el mail (`https://tu-app.vercel.app` en producción, `http://localhost:5173` en desarrollo). Así el mismo código sirve en los dos entornos y no hay una URL escrita a mano.
- **Template literal**: se arma el texto con `` `${...}` `` y no con `+`, según las convenciones del proyecto.

### 2.2. Guardar la contraseña nueva

```js
export async function actualizarContrasena(password) {
    return supabase.auth.updateUser({ password });
}
```

`updateUser` modifica al usuario **de la sesión activa**. Por eso solo funciona si el enlace del mail creó la sesión de recuperación; sin sesión, Supabase responde con un error.

### 2.3. Validar la contraseña nueva

```js
export function validarNuevaContrasena(password, confirmacion) {
    if (password === '' || confirmacion === '') {
        return 'Completá los dos campos para cambiar tu contraseña.';
    }

    if (password.length < 6) {
        return 'La contraseña debe tener al menos 6 caracteres.';
    }

    if (password !== confirmacion) {
        return 'Las contraseñas no coinciden.';
    }

    return '';
}
```

Desglose:

- Es una función **pura**: recibe texto y devuelve texto, sin tocar Supabase ni Vue. Por eso es fácil de probar y de reutilizar.
- Devuelve el **mensaje de error** o un string vacío `''` si todo está bien. Es el mismo contrato que `validarRegistro`.
- El mínimo de 6 caracteres coincide con el del registro y con el mínimo de Supabase.
- Se validan los datos antes de llamar a Supabase para no gastar una petición (ni un intento del límite de velocidad) en un error evitable.

### 2.4. Traducir los errores

```js
if (errorAuth.code === 'over_email_send_rate_limit') {
    return 'Se enviaron demasiados mails. Esperá unos minutos y volvé a probar.';
}
if (errorAuth.code === 'same_password') {
    return 'La contraseña nueva tiene que ser distinta a la anterior.';
}
if (errorAuth.code === 'session_not_found' || errorAuth.code === 'session_expired') {
    return 'El enlace venció. Pedí uno nuevo para cambiar tu contraseña.';
}
```

Supabase devuelve códigos en inglés (`same_password`, etc.). `traducirError` los convierte en mensajes en español rioplatense. Los códigos nuevos son:

| Código | Cuándo ocurre |
| --- | --- |
| `over_email_send_rate_limit` | Se superó el máximo de mails por hora configurado en Supabase |
| `same_password` | La contraseña nueva es igual a la actual |
| `session_not_found` / `session_expired` | La sesión de recuperación ya no existe o venció |

### 2.5. Un cambio en el registro: `unexpected_failure`

Antes `traducirError` convertía `unexpected_failure` en "Verificá que el DNI no esté registrado". Ese mensaje solo tiene sentido al **registrarse** (el trigger de la base rechaza un DNI repetido). Pero un fallo del servidor de mail también puede devolver `unexpected_failure`, y la persona vería un mensaje sobre el DNI al pedir la recuperación. Por eso ese caso se movió a `registrarse` en el composable:

```js
if (errorRegistro.code === 'unexpected_failure') {
    console.error(errorRegistro);
    error.value = 'No pudimos crear la cuenta. Verificá que el DNI no esté registrado.';
    return false;
}
```

El comportamiento del registro no cambia; solo se limitó al lugar donde el mensaje es correcto.

---

## 3. Composable: `src/composables/useAuth.js`

Envuelve el servicio con estado reactivo (`cargando`, `error`) y devuelve `true` o `false` según haya funcionado. Las páginas solo reaccionan a ese booleano.

### 3.1. `solicitarRecuperacion`

```js
async function solicitarRecuperacion(email) {
    error.value = '';

    if (email.trim() === '') {
        error.value = 'Ingresá tu email para recibir el enlace.';
        return false;
    }

    cargando.value = true;

    const { error: errorEnvio } = await solicitarRecuperacionContrasena(email);

    cargando.value = false;

    if (errorEnvio) {
        error.value = traducirError(errorEnvio, 'No pudimos enviar el mail. Intentá de nuevo en unos minutos.');
        return false;
    }

    return true;
}
```

Desglose:

1. **`error.value = ''`**: limpia el error del intento anterior.
2. **Validación local**: si el email está vacío, no se llama a Supabase.
3. **`cargando`**: se activa durante la petición para deshabilitar el botón y mostrar "Enviando...".
4. **`const { error: errorEnvio }`**: se renombra para no pisar la variable `error` del composable.
5. **Éxito**: devuelve `true`, tanto si el email existe como si no (ver 1.5).
6. **Fallo real** (red caída, límite de mails, SMTP roto): se muestra. Es deliberado: si el SMTP está mal configurado, la persona tiene que ver un error y no un falso "te lo enviamos".

### 3.2. `cambiarContrasena`

```js
async function cambiarContrasena(password, confirmacion) {
    error.value = '';

    const errorValidacion = validarNuevaContrasena(password, confirmacion);
    if (errorValidacion !== '') {
        error.value = errorValidacion;
        return false;
    }

    cargando.value = true;

    const { error: errorCambio } = await actualizarContrasena(password);

    cargando.value = false;

    if (errorCambio) {
        error.value = traducirError(errorCambio, 'No pudimos cambiar tu contraseña. Intentá de nuevo en unos minutos.');
        return false;
    }

    return true;
}
```

Sigue el mismo patrón que `iniciarSesion`: limpiar, validar, activar la carga, llamar al servicio, desactivar la carga y traducir el error. Repetir el patrón hace que todas las acciones de autenticación se lean igual.

### 3.3. Qué no se toca

`iniciarAuth`, `esperarSesionInicial` y `esperarPerfil` quedan igual. El router depende de que esas promesas siempre se resuelvan, y la recuperación no necesita modificarlas: la sesión del enlace entra por el mismo `onAuthStateChange` que cualquier otro inicio de sesión.

---

## 4. Router: `src/router/router.js`

```js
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
```

Desglose:

- **`soloInvitados` en `/olvide-contrasena`**: si ya hay una sesión iniciada, el guard manda a la persona al catálogo. No tiene sentido pedir recuperación estando logueado.
- **Sin `meta` en `/restablecer-contrasena`**: es la decisión más importante de la función. El enlace del mail **crea una sesión**. Si la ruta fuera `soloInvitados`, el guard vería "hay sesión" y redirigiría a `/catalogo` **antes** de que la persona pueda cambiar la contraseña.
- **`import()` dinámico**: cada página se descarga recién cuando se visita (*lazy loading*), como el resto de las rutas.

Un efecto colateral útil: sin `requiereSesion` ni `soloInvitados`, el guard tampoco ejecuta el chequeo `necesitaFotosDni`, así que alguien con la verificación de DNI pendiente igual puede recuperar su contraseña.

---

## 5. Pantalla 1: `OlvideContrasenaView.vue`

### 5.1. Lógica

```js
const { cargando, error, solicitarRecuperacion } = useAuth();
const { email, enviado, enviar } = useRecuperacionForm(solicitarRecuperacion);

function useRecuperacionForm(solicitarRecuperacion) {
    const email = ref('');
    const enviado = ref(false);

    async function enviar() {
        enviado.value = await solicitarRecuperacion(email.value);
    }

    return { email, enviado, enviar };
}
```

Desglose:

- **`useAuth()`** aporta `cargando`, `error` y la acción. Cada llamada crea estado propio, salvo la sesión, que es compartida.
- **`useRecuperacionForm`** agrupa el estado propio de la página (el email y si ya se envió). Se declara abajo y se llama arriba: las funciones con `function` se *elevan* (*hoisting*), por eso funciona. Es el patrón del proyecto para páginas con varias responsabilidades.
- **`enviado.value = await ...`**: el booleano que devuelve el composable decide qué se muestra. Si falla, `enviado` queda en `false` y el formulario sigue visible con el error.

### 5.2. Plantilla

```html
<template v-if="enviado">
    <BaseAlert variant="success" message="Si hay una cuenta con ese email, te enviamos un enlace..." />
    <RouterLink :to="{ name: 'login' }" class="text-primary">Volver a iniciar sesión</RouterLink>
</template>

<template v-else>
    <form class="flex flex-col gap-4" @submit.prevent="enviar">
        <BaseInput id="recuperar-email" v-model="email" type="email" autocomplete="email" required />
        <BaseAlert v-if="error !== ''" variant="error" :message="error" />
        <BaseButton type="submit" variant="primary" class="w-full" :loading="cargando">
            {{ cargando ? 'Enviando...' : 'Enviar enlace' }}
        </BaseButton>
    </form>
</template>
```

Desglose:

- **`v-if` / `v-else`**: muestra una de las dos vistas. Al enviar, el formulario desaparece y queda el aviso de éxito.
- **`@submit.prevent`**: evita que el navegador recargue la página al enviar el formulario.
- **`type="email"` + `required`**: el navegador valida el formato antes de ejecutar `enviar`.
- **`autocomplete="email"`**: ayuda al gestor de contraseñas y al autocompletado.
- **`:loading="cargando"`**: el botón muestra un spinner y no se puede pulsar dos veces.
- El mensaje de éxito sugiere revisar **spam**, porque el SMTP gratuito de Gmail puede caer ahí.

---

## 6. Pantalla 2: `RestablecerContrasenaView.vue`

### 6.1. Detectar si el enlace sirve

```js
function useEnlaceRecuperacion(route, router, sesion) {
    const hashRecibido = route.hash;
    const enlaceInvalido = ref(hashRecibido.includes('error=') || sesion.value === null);

    if (hashRecibido !== '') {
        router.replace({ name: 'restablecer-contrasena' });
    }

    return { enlaceInvalido };
}
```

Desglose:

- **`route.hash`**: el hash de la URL (ver 1.3), leído **una sola vez** y guardado en `hashRecibido`.
- **`hashRecibido.includes('error=')`**: Supabase marca los enlaces vencidos o ya usados con `error=...` en el hash.
- **`sesion.value === null`**: si no hay sesión, tampoco se puede cambiar la contraseña (por ejemplo, alguien que escribió la dirección a mano).
- Se miran **las dos condiciones** porque una persona con sesión abierta puede abrir un enlace vencido: tendría sesión, pero el enlace igual falló.
- **`router.replace`**: reemplaza la dirección actual por una sin hash, sin agregar una entrada al historial. Así el `access_token` no queda visible en la barra ni se copia por accidente. Se guarda el hash antes de reemplazar porque después `route.hash` queda vacío.
- No hace falta esperar la sesión: el guard del router ya ejecutó `await esperarSesionInicial()`, que espera a que Supabase termine de procesar el enlace.

### 6.2. Guardar la contraseña

```js
function useNuevaContrasenaForm(router, cambiarContrasena, mostrarAviso) {
    const password = ref('');
    const confirmacion = ref('');

    async function guardar() {
        const cambio = await cambiarContrasena(password.value, confirmacion.value);
        if (!cambio) {
            return;
        }

        mostrarAviso('Cambiaste tu contraseña.', 'exito');
        router.push({ name: 'catalogo' });
    }

    return { password, confirmacion, guardar };
}
```

Desglose:

- **`if (!cambio) return;`**: si falló, el error ya está en la pantalla y no se hace nada más. Es una *cláusula de guarda*: se corta temprano en lugar de anidar el camino feliz.
- **`mostrarAviso`**: muestra un toast de éxito (es el mismo que usa el login).
- **`router.push`**: lleva al catálogo. La persona ya tiene sesión desde que abrió el enlace, así que no hace falta volver a loguearse.

### 6.3. Plantilla: dos estados

```html
<template v-if="enlaceInvalido">
    <BaseH1>El enlace no es válido</BaseH1>
    <BaseAlert variant="warning" message="El enlace venció o ya se usó..." />
    <RouterLink :to="{ name: 'olvide-contrasena' }" class="text-primary">Pedir un enlace nuevo</RouterLink>
</template>

<template v-else>
    <form @submit.prevent="guardar"> ... </form>
</template>
```

- Enlace inválido: se explica qué pasó y se ofrece el camino para pedir otro. No se muestra el formulario.
- Enlace válido: aparecen los dos campos de contraseña.

```html
<BaseInput id="restablecer-password" v-model="password" type="password"
           autocomplete="new-password" minlength="6" required />
```

- **`autocomplete="new-password"`**: le indica al navegador que es una contraseña **nueva**: ofrece generar una y no rellena la anterior.
- **`minlength="6"`**: validación nativa del navegador, que `BaseInput` traduce al español con `mensajeDeValidez`.
- La validación del servicio (2.3) sigue siendo necesaria: la del navegador se puede saltear.

---

## 7. El link en el login: `LoginView.vue`

```html
<RouterLink :to="{ name: 'olvide-contrasena' }" class="self-end text-primary">
    ¿Olvidaste tu contraseña?
</RouterLink>
```

- **`RouterLink`**: navega sin recargar la página.
- **`:to="{ name: ... }"`**: se usa el nombre de la ruta y no la dirección escrita; si la dirección cambia, el link sigue funcionando.
- **`self-end`**: el formulario es una columna flex; `self-end` alinea solo este elemento a la derecha, debajo del campo de contraseña.

---

## 8. Plantilla del mail: `supabase/templates/recovery.html`

```html
<h2>Cambiá tu contraseña</h2>
<p>Recibimos un pedido para cambiar la contraseña de tu cuenta de Ecofarma.</p>
<p><a href="{{ .ConfirmationURL }}">Elegir una contraseña nueva</a></p>
<p>Si no fuiste vos, ignorá este mail: tu contraseña no cambia.</p>
```

- **`{{ .ConfirmationURL }}`**: variable que Supabase reemplaza por el enlace único. Si falta, el mail no sirve.
- Es corto, con **un solo enlace** y sin publicidad: los filtros de spam desconfían de los mails de autenticación con mucho contenido.
- La última línea protege a quien no pidió el cambio: si ignora el mail, no pasa nada.
- Este archivo **no se aplica solo**. Como el proyecto no usa el stack local, el contenido se copia a mano en el dashboard (ver sección 9).

---

## 9. Configuración manual en producción

Nada de esto vive en el repositorio: se hace en el dashboard de Supabase.

### 9.1. Cuenta de Gmail como cartero

1. Crear una cuenta de Gmail solo para el proyecto.
2. Activar la **verificación en dos pasos**.
3. Generar una **contraseña de aplicación** (16 letras). Es la clave que usa Supabase; no es la contraseña normal de la cuenta y se puede revocar sin cambiar la principal.

### 9.2. SMTP en Supabase

`Authentication → Emails → SMTP Settings`:

| Campo | Valor |
| --- | --- |
| Host | `smtp.gmail.com` |
| Puerto | `465` |
| Usuario | la cuenta de Gmail |
| Contraseña | la contraseña de aplicación |
| Remitente | la misma cuenta de Gmail |
| Nombre | `Ecofarma` |

La contraseña de aplicación se carga **solo ahí**: nunca en el repositorio, en Vercel ni en un chat.

### 9.3. URLs permitidas

`Authentication → URL Configuration`:

- **Site URL**: la dirección de producción en Vercel.
- **Redirect URLs**: `https://TU-DOMINIO/restablecer-contrasena` y, si probás en tu máquina, `http://localhost:5173/restablecer-contrasena`.

Sin esto, el enlace del mail lleva a la home (ver 1.4).

### 9.4. Plantilla

`Authentication → Emails → Templates → Reset Password`: pegar el asunto ("Cambiá tu contraseña de Ecofarma") y el HTML de la sección 8.

### 9.5. Límite de mails

`Authentication → Rate Limits`: al activar el SMTP propio, Supabase pone 30 mails por hora. Alcanza para un MVP; Gmail permite unos 500 por día.

### 9.6. Si algo falla

| Síntoma | Causa probable |
| --- | --- |
| El mail no llega | SMTP mal cargado, o la contraseña de aplicación revocada. Ver `Logs → Auth` en el dashboard |
| Llega a spam | Normal con Gmail sin dominio propio; la pantalla ya avisa que se revise spam |
| El enlace abre la home | Falta la dirección en "Redirect URLs" |
| "El enlace no es válido" | El enlace ya se usó o pasó el tiempo de vida (1 hora por defecto) |
| Error de límite de mails | Se superó el máximo por hora |

---

## 10. Decisiones de seguridad

1. **Respuesta idéntica exista o no el email**: evita enumerar usuarios.
2. **Enlace de un solo uso con vencimiento**: lo garantiza Supabase; la app solo muestra el resultado.
3. **El token sale de la barra de direcciones** (`router.replace`) apenas se procesa.
4. **La clave del SMTP vive solo en el dashboard**: el frontend solo usa la `anon key`, que es pública por diseño.
5. **Las cuentas suspendidas también pueden recuperar la contraseña**: la suspensión (`is_validado = false`) bloquea acciones, no el login, y esto es coherente con eso.
6. **Cambio de contraseña con sesión de recuperación**: solo quien tuvo acceso al mail puede obtenerla.

---

## 11. Preguntas de repaso

1. ¿Por qué `/restablecer-contrasena` no lleva `meta: { soloInvitados: true }`?
2. ¿Qué pasaría si "Redirect URLs" no incluyera la dirección de la página?
3. ¿Por qué el mensaje de éxito es igual para un email que no existe?
4. ¿Por qué se guarda `route.hash` en una constante antes de llamar a `router.replace`?
5. ¿Por qué el chequeo de enlace inválido mira el hash **y** la sesión?
6. ¿Qué diferencia hay entre la validación `minlength="6"` y `validarNuevaContrasena`?
7. ¿Por qué el error `unexpected_failure` se movió del servicio al composable de registro?
8. ¿Qué limitaciones tiene usar Gmail como SMTP en producción?
