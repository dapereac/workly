# Fase 5 — Apuntes: planes, Premium y el candado de pago

## 1. Una "bandera de función" (feature flag)

```js
const ESTUDIANTE_PREMIUM = false;
```

Es una sola variable, pero decide el comportamiento de toda una sección de la app. Esto se llama **feature flag**: un interruptor que prende o apaga una funcionalidad. Hoy lo cambiamos a mano en el código; cuando exista Supabase, esta misma variable va a venir de una columna `premium` (true/false) en la fila del usuario, leída al iniciar sesión.

Pruébalo: cambia `false` por `true` en `shared-data.js`, recarga "Explorar retos", y los candados desaparecen.

## 2. El candado, explicado

```js
const bloqueado = reto.pago && !ESTUDIANTE_PREMIUM;
```

Dos condiciones tienen que cumplirse para bloquear una tarjeta: que el reto **tenga** pago (`reto.pago` no es `null`), y que el estudiante **no** sea Premium. Si el reto es voluntariado, `reto.pago` es `null` — y `null` se comporta como "falso" en un `if`, así que `bloqueado` da `false` sin importar el plan del estudiante. Esa es la razón por la que los retos de voluntariado nunca se bloquean.

```html
<div class="locked-overlay">...</div>
```

El candado no es una tarjeta distinta — es una capa extra (`position: absolute`) que se dibuja ENCIMA de la tarjeta normal, solo cuando `bloqueado` es verdadero. El truco de CSS: `.reto-card` tiene `position: relative`, así el `inset: 0` del candado lo estira exactamente sobre esa tarjeta y ninguna otra.

## 3. Pasar información entre páginas sin backend: `URLSearchParams`

```js
// En login.html, al redirigir:
window.location.href = 'planes.html?activar=reclutador';

// En planes.html, al leerlo:
const params = new URLSearchParams(window.location.search);
if (params.get('activar') === 'reclutador') { /* mostrar el banner */ }
```

No tenemos sesión de usuario todavía, así que no hay "memoria" entre una página y otra — cada `.html` es un documento nuevo. Pero SÍ podemos pasar un dato chiquito a través de la URL: todo lo que va después del `?` son parámetros que la página siguiente puede leer. `URLSearchParams` es la herramienta del navegador para leer esos parámetros sin tener que cortar el string a mano.

Esto es un truco de prototipo — cuando exista Supabase Auth, la forma correcta va a ser: guardar `modo_reclutador: true` en la base de datos al registrarse, y leerlo desde ahí cada vez que esa organización inicie sesión (no desde la URL).

## 4. Tres planes, un mismo patrón de tarjeta

`planes.html` reusa `.card` + una lista de `<li>` con ícono — el mismo patrón que ya usamos en "¿Qué hace único a tu certificado?" de Mis certificados. No hay CSS nuevo grande, solo `.plan-card`, `.plan-price` y `.plan-features` para los detalles específicos de precio y features.

---

## Qué es real y qué no, todavía

Real: el candado bloquea de verdad la interacción con las tarjetas pagas (no puedes hacer clic en "Postularme", queda debajo del overlay). El paso de `?activar=reclutador` funciona de verdad en el navegador.

Simulado: ningún botón de "Activar plan" cobra nada — eso necesita una pasarela de pago real (Wompi, PayU, Stripe son las más comunes en Colombia) conectada desde un backend, no algo que se pueda hacer solo con HTML/CSS/JS en el navegador.

## Para practicar

1. Cambia `ESTUDIANTE_PREMIUM` a `true`, recarga "Explorar retos", y confirma que los 6 retos pagos ya no tienen candado (los 2 de voluntariado se ven igual que antes, con o sin Premium).
2. Entra a `planes.html` directamente (sin el `?activar=reclutador`) y confirma que el banner no aparece — solo aparece si llegaste desde el registro marcando el checkbox.
3. Agrega un tercer reto de voluntariado en `RETOS_DATA` (con `pago: null`) y verifica que nace sin candado, sin que tengas que tocar `renderRetoCard`.
