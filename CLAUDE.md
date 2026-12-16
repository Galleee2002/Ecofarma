# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Ecofarma MVP: a web app where people donate unused, unexpired medicines (with photos of the packaging) and other people request them. Admins validate donations and manage the vademécum (list of enabled medicines). Requests that need a prescription require an uploaded recipe photo. Users get in-app notifications, and anyone (with or without an account) can make a voluntary money contribution ("aporte") through Mercado Pago, unrelated to the medicine donations. UI copy, identifiers, comments and error messages are in Spanish (Rioplatense voseo: "Intentá", "Tenés", "Completá") — keep that style when adding user-facing text.

## Commands

Package manager is pnpm (`packageManager` in package.json). `.npmrc` sets `ignore-scripts=true`.

```bash
pnpm install
pnpm dev        # Vite dev server
pnpm build      # vite build
pnpm preview    # serve the production build
```

There is no test runner and no linter configured in package.json. Don't invent test/lint commands; verify changes with `pnpm build` and by exercising the affected view in `pnpm dev`.

**The owner does not use Docker, so the local Supabase stack is never available.** Don't run any `pnpm exec supabase ...` command and don't plan verification around `supabase start`. When a change needs one (migrations, functions deploy), write the exact commands in the chat for the owner to run against the hosted project. Auth settings that live in the Supabase dashboard (SMTP, redirect URLs, email templates) are also configured by the owner by hand: list the steps in the chat.

Reference for the local Supabase CLI (CLI is a devDependency; `supabase/config.toml` sets the local ports: API 54321, DB 54322, Studio 54323):

```bash
pnpm exec supabase start        # boots the local stack (needs Docker)
pnpm exec supabase db reset     # re-applies supabase/migrations and supabase/seed.sql
pnpm exec supabase functions serve   # runs the edge functions locally
pnpm exec supabase functions deploy <nombre-funcion>
```

`seed.sql` contains public dev passwords and must not be run against production.

Environment: copy `.env.example` to `.env.local` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (anon/publishable key only — never service_role in the frontend). `src/lib/env.js` throws in production if these are missing and only warns in dev. The aportes functions need their own secrets (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `SITIO_URL`): copy `supabase/functions/.env.example` to `supabase/functions/.env`, and never give them the `VITE_` prefix.

## Architecture

**Frontend (Vue 3 + Vite + Tailwind v4 + vue-router 5, JavaScript only, no TypeScript).** `@` aliases `src/`.

- `src/router/router.js` holds all routes and the global guard. Routes with `meta.requiereSesion` redirect to `/login`; `soloInvitados` routes (login/registro) redirect logged-in users to `/catalogo`; `requiereAdmin` (the `/admin` subtree) requires `profiles.rol === 'admin'`. Admin child routes carry `meta.seccion` so `AdminLayout` marks the right menu entry (the donation detail `/admin/donaciones/:id` belongs to `admin-donaciones`); each admin page must have a single root element because of the out-in `Transition`. The guard awaits `useAuth().esperarSesionInicial()` and `esperarPerfil()`, so any change to auth state must keep those promises resolving.
- `src/App.vue` keeps some pages alive via `KeepAlive` (`vistasConBorrador`: RegistroView, DonarView, MedicamentoDetalleView) so form drafts survive navigation. It matches component names (file name or `defineOptions`). `SolicitarMedicamentoView` holds the request form but is not in the list.

**Layering inside `src/`.** Data flows in one direction:

1. `src/services/*.js` — the only layer that talks to Supabase (queries, `functions.invoke`) or external APIs (`georef.js`). Functions return `{ ok, error }` or `{ data, error }` rather than throwing. Also holds the domain validators (`validarSolicitud`, `validarDonacion`, …) and their Spanish error messages. `services/supabase.js` is the single client instance; all Storage access goes through `services/storage.js` (`subirArchivo`, `obtenerUrlArchivo`, `obtenerUrlFirmada`, `borrarArchivos`). Realtime subscribe functions return their own unsubscribe function. Exported service functions have JSDoc (`@param`, `@returns`).
2. `src/composables/use*.js` — reactive state wrapping the services (loading/error/success flags, pagination, toasts). State is created per call, except `useAuth.js`, `useToast.js` and `useNotificaciones.js`, which keep it at module scope as app-wide singletons. A page with several responsibilities can also group its state in local `useX()` functions at the bottom of its `<script setup>` (`useFotosDonacion` in DonarView, `usePasosRegistro` in RegistroView, `useIdentidadCabecera` in HeaderInicio), called at the top of the script.
3. `src/pages/` and `src/components/` — pages and presentation. Generic UI primitives are in `src/components/ui/`; feature components live in `layout/`, `medicamentos/`, `aportes/`.

`src/lib/` holds pure helpers with no Supabase access (env, dates, text filters, file extensions, function and RPC error parsing). Shared donation status labels live in `src/constants/estadosDonacion.js`.

When adding a feature that calls the backend, follow this split rather than querying Supabase from a component or composable.

**Frontend conventions** (taken from the course teacher's reference project in `clase-docente/`, which is gitignored: read it for style, never edit or import it).

- Composables and the router use `export default`; relative imports include the `.js` extension.
- Page titles use `<BaseH1>` (adds `text-primary` via the `.h1` class in `@layer components`; pass other classes through `class`).
- Loading states use `<LoadingContext :loading mensaje>`, which shows the text while loading and renders its slot afterwards.
- Cross-component dependencies use `provide`/`inject` with `Symbol` keys from `src/constants/symbols.js`, providing functions rather than state. The success modal works this way: `App.vue` owns `useModalExito()` and pages inject `CLAVE_MODAL_EXITO`.
- Callbacks and computed values use arrow functions; named top-level functions keep `function name()`. Build strings with template literals, not `+`.
- Fixed Tailwind class sets go in `src/style.css` under `@layer components` (`.h1`, `.boton-volver-circular`, `.enlace-chat`), with `@apply`. Conditional classes are written in the template with `:class` (object or ternary), not with functions that return strings.
- Message lists are `<ol>`/`<li>`. Sections without a visible heading get a visually hidden `<h2 class="sr-only">` (ChatView).
- Realtime channel names follow `entidad:id:tema` (the chat uses `solicitud:{id}:mensajes`, notifications use `usuario:{id}:notificaciones`).

**Backend is entirely Supabase.** There is no custom server besides the edge functions.

- `supabase/migrations/` is the schema source of truth, applied in timestamp order. RLS policies are in `20261005114637_rls_policies.sql`, grants in `20261005115304_table_grants.sql`. Add new migrations with the CLI rather than editing old ones.
- `supabase/functions/` (Deno, `npm:@supabase/supabase-js@2`, all with `verify_jwt = false` in `config.toml`) hold the write paths that need business rules or the service role. The user-action functions are `crear-solicitud`, `confirmar-entrega`, `cancelar-solicitud` and `publicar-medicamento`; `eliminar-cuenta` and the aportes functions authenticate differently (see below). Each user-action function authenticates the caller by the forwarded `Authorization` bearer token via `auth.getUser(token)` and checks `profiles.is_validado`, then performs writes with the service-role client (so RLS does not protect those writes; the function's own checks do). Errors are returned as `{ error: "<mensaje en español>" }` with an HTTP status, and the frontend reads them via `src/lib/erroresFuncion.js`. Keep that contract when adding a function.
- Admin panel (`/admin`): written through `security definer` RPCs from `20261204122253_panel_admin.sql`, not edge functions. `aprobar_donacion`, `rechazar_donacion`, `listar_usuarios` (adds the email from `auth.users`), `cambiar_suspension_usuario` and `cambiar_rol_usuario` raise `42501` unless `es_admin()`; business-rule failures use `P0001` with a Spanish message that `src/lib/erroresRpc.js` passes to the UI. The two account RPCs lock the caller and target rows (`for update`, ordered by id) before checking `es_admin()`, refuse changing your own account, suspending an admin, and making a suspended account admin. Vademécum writes (`medicamentos_habilitados`) are plain table inserts/updates/deletes allowed by RLS only to `es_admin()`, with a unique index on lowercase trimmed principio activo + concentración + forma, and `medicamentos.medicamento_habilitado_id` is `on delete restrict` so an entry in use cannot be deleted. Suspending an account sets `is_validado = false`: it blocks actions but not login and does not hide its donations.
- Account deletion: the `eliminar-cuenta` edge function (caller must be a non-suspended admin; refuses your own account and other admins). It calls the service-role-only, idempotent `preparar_eliminacion_cuenta` RPC (releases medicines the user had reserved, deletes requests on the user's medicines, returns Storage paths), then `auth.admin.deleteUser`, then deletes the files from all three buckets on a best-effort basis.
- DNI verification: `profiles.dni_estado` (`pendiente` default, `aprobado`, `rechazado`) with `dni_frente_path`/`dni_dorso_path` pointing into the private bucket `dni-verificacion` (folder = user id; admins can read all). Registration has a 4th step (`RegistroView`) that uploads both photos through `src/services/verificacionDni.js` and the `enviar_verificacion_dni` RPC (allowed from `pendiente`/`rechazado`, returns the previous paths to delete). The router guard sends logged-in users that `necesitaFotosDni` (rejected, or pending without photos) back to `/registro`. Admins resolve it in `/admin/usuarios` with `resolver_verificacion_dni` (no rejection reason yet). `publicar-medicamento` and `crear-solicitud` answer 403 unless `dni_estado = 'aprobado'`; existing accounts were migrated as `aprobado`.
- Notifications: rows in `notificaciones` are inserted only by `security definer` triggers (on `solicitudes`, `solicitud_mensajes`, `medicamentos` and `profiles`), never by the client, which can only read its own rows and update `leida`. `cancelar-solicitud` sets `solicitudes.cancelada_por` so the trigger knows whom to notify (`auth.uid()` is null under the service role). A new `tipo` needs the `check` constraint updated by migration and its entries in `src/constants/tiposNotificacion.js`. `App.vue` starts and stops the subscription through `useNotificaciones`.
- Aportes (Mercado Pago Checkout Pro, test environment): `crear-aporte` accepts anonymous callers and returns the checkout URL; `verificar-aporte` works without a session and re-checks the payment against the Mercado Pago API (never trust the return URL's params); `webhook-mercadopago` authenticates with the `x-signature` HMAC. Shared code is in `supabase/functions/_shared/mercadopago.js`. All state changes go through the service-role-only `aplicar_pago_aporte` RPC, and the client can only read its own `aportes` rows. Amount limits are duplicated in `src/constants/aportes.js`, `_shared/mercadopago.js` and the table's `check`.
- Password recovery: `/login` → `/olvide-contrasena` (`soloInvitados`, calls `auth.resetPasswordForEmail` with `redirectTo = origin + /restablecer-contrasena`) → mail → `/restablecer-contrasena` → `auth.updateUser({ password })`. The recovery link creates a session, so `/restablecer-contrasena` deliberately has no `meta` (with `soloInvitados` the guard would send the user to `/catalogo` before they can set the password). The page reads the URL hash once (`error=` means an expired link), then clears it with `router.replace`. The email is sent by Supabase Auth through custom SMTP (Gmail app password) configured in the dashboard, not in this repo: Site URL, Redirect URLs and the Reset Password template (`supabase/templates/recovery.html`, pasted by hand) live there too. Without custom SMTP, Supabase only delivers to organization team members. See `docs/recuperar-contrasena.md`.
- Storage buckets: `dni-verificacion` (private, see DNI verification), `fotos-envases` (public) and `recetas-medicas` (private, so the public-style URL saved in `receta_medica_url` cannot be opened directly; showing a recipe needs a signed URL). Recipe paths are prefixed with the user id; `crear-solicitud` validates that the submitted `receta_medica_url` starts with the caller's prefix, so keep that check if you change upload paths. Admins can read all recipes (signed URL from `obtenerUrlReceta`).
- The realtime chat (`ChatView.vue`, `solicitud_mensajes`) relies on Postgres Changes, and RLS on `solicitud_mensajes` is what limits delivery to the donor and receptor of the request.

**Domain state machines** (enforced by DB `check` constraints and by the edge functions — keep them in sync):

- `medicamentos.estado`: `publicar-medicamento` sets `disponible` if the donation matches a vademécum entry, otherwise `pendiente_revision` (an admin resolves it from the panel: `aprobar_donacion` links a vademécum entry, copies its principio activo/concentración/forma and sets `disponible` only from `pendiente_revision` and a non-expired date in the Argentina calendar; `rechazar_donacion` sets `rechazado` with a required `motivo_rechazo` from `pendiente_revision` or `disponible`; both return `false` if the state changed meanwhile). `crear-solicitud` reserves with a conditional update `where estado = 'disponible'` → `reservado`; `confirmar-entrega` moves it to `entregado`, and `cancelar-solicitud` returns it to `disponible`. Each transition is a conditional update on the previous value, with a compensating rollback if the paired update fails. The donor can delete a donation only while it is `disponible`, through the `eliminar_donacion` RPC, which also deletes its `cancelado` requests (and their chats) in one transaction.
- `solicitudes.estado`: starts at `pendiente_receta` when the medicine requires a prescription, otherwise at `pendiente_coordinacion` (a recipe is then refused). An admin resolves `pendiente_receta` from `/admin/donaciones/:id` (`ValidacionReceta`): `aprobar_receta` moves it to `pendiente_coordinacion`; `rechazar_receta` cancels it with a required `motivo_rechazo` and frees the medicine. Meanwhile `medicamentos.estado` stays `reservado`, there is no chat or code, the donor is not notified, and the UI shows "Pendiente" through `estado_visible`, computed in `services/donaciones.js`. Then `pendiente_coordinacion` → `en_camino` → `completado` (via `confirmar-entrega`), or `cancelado` (via `cancelar-solicitud`, from the active states). A 6-digit `codigo_confirmacion` is generated server-side and only exposed to the receptor through the `obtener_codigo_confirmacion` RPC; `confirmar-entrega` checks it.
- `aportes.estado`: `iniciado` → `pendiente` / `aprobado` / `rechazado`. An `aprobado` aporte can only move to `devuelto` (and only for the same `pago_id`), and `devuelto` is final; `aplicar_pago_aporte` enforces this so a late webhook can't overwrite an approved payment.
- A medicine "requires prescription" when `medicamento_habilitado_id` is null (free-text donation) or its vademécum entry has `requiere_receta = true`. The same rule is duplicated in `MedicamentoDetalleView`, `AdminDonacionDetalleView`, `SolicitarMedicamentoView` and `crear-solicitud`.

**Date handling.** Expiry dates are compared as `YYYY-MM-DD` strings against today's date from `obtenerFechaDeHoy()`. The two sides differ: edge functions use the `America/Argentina/Buenos_Aires` calendar day, while `src/lib/fechas.js` uses the browser's local date (and the public catalog RLS policy uses the database's `current_date`). Don't compare expiry with `Date` timestamps.
