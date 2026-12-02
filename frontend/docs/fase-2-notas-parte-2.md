# Fase 2, parte 2 — Apuntes: archivos compartidos, dropdowns y buscador

Este documento acompaña a `shared.css`, `shared.js` y `inicio.html`. Complementa el primer documento de apuntes (variables, flexbox, grid).

## ¿Qué cambió?

Pasamos de **un solo archivo** a una estructura de **3 archivos que trabajan juntos**:

```
shared.css            ← estilos comunes a todas las páginas
shared.js              ← sidebar, topbar, dropdowns, buscador
inicio.html ← el contenido único de "Inicio"
```

Cada página nueva que hagamos (`postulaciones.html`, etc.) va a enlazar `shared.css` y `shared.js` igual que `inicio.html`, y así hereda automáticamente el sidebar, el topbar y todo su comportamiento.

⚠️ **Importante:** para que esto funcione bien, los 3 archivos tienen que estar **en la misma carpeta** cuando los abras. Si algo se ve sin estilos o el menú no aparece, es casi seguro que falta alguno de los 3 archivos al lado de los otros.

---

## Conceptos nuevos

### 1. Enlazar archivos externos

```html
<link rel="stylesheet" href="shared.css">
...
<script src="shared.js"></script>
```

`<link>` trae un archivo **.css**. `<script src="">` trae un archivo **.js**. Es la misma idea que usamos para traer Font Awesome o la tipografía desde internet, solo que acá el archivo está al lado, en nuestra propia carpeta.

### 2. Insertar HTML desde JavaScript — `innerHTML`

```js
document.getElementById('sidebar-slot').innerHTML = SIDEBAR_HTML;
```

`SIDEBAR_HTML` es un texto largo con el HTML del sidebar (fíjate que en `shared.js` está escrito entre comillas invertidas `` ` `` — eso se llama *template string*, y permite escribir texto en varias líneas). `innerHTML` toma ese texto y lo "inyecta" dentro del elemento con `id="sidebar-slot"`.

Esta es la versión manual de lo que un **componente de React** hace de forma mucho más prolija. Cuando lleguemos a esa parte, este mismo `SIDEBAR_HTML` se va a convertir en un componente `<Sidebar />`.

### 3. Atributos `data-*`

```html
<body data-page="inicio">
<a class="nav-item" data-page="postulaciones">...</a>
<div class="posting-card" data-searchable="Asistente Marketing DigiGrowth Remoto">
```

`data-*` te deja inventar tus propios atributos para guardar información en el HTML, que después lees desde JavaScript con `elemento.dataset.nombre`. Los usamos para dos cosas:
- `data-page`: le dice a `shared.js` en qué página estamos, para pintar el ítem correcto del menú como activo.
- `data-searchable`: guarda el texto por el que se puede filtrar cada tarjeta en el buscador.

### 4. Mostrar y ocultar con clases (los menús desplegables)

```css
.dropdown-panel { opacity: 0; visibility: hidden; }
.dropdown-panel.open { opacity: 1; visibility: visible; }
```
```js
panel.classList.add('open');    // lo muestra
panel.classList.remove('open'); // lo oculta
```

No usamos `display: none` / `display: block` a la antigua porque con `opacity` + `visibility` + `transition` conseguimos que aparezca con un pequeño desvanecido, en vez de aparecer de golpe. El truco siempre es el mismo: el CSS define los dos estados (abierto/cerrado), y JavaScript solo agrega o quita la clase que decide cuál se ve.

### 5. `stopPropagation()` vs `preventDefault()`

Se confunden fácil, pero hacen cosas distintas:
- **`preventDefault()`**: cancela lo que el navegador iba a hacer por defecto (por ejemplo, que un link `href="#"` intente navegar).
- **`stopPropagation()`**: evita que el clic seiga "burbujeando" hacia arriba, a otros elementos que también estén escuchando clics.

Los usamos juntos en los dropdowns: si no hiciéramos `stopPropagation()` al hacer clic en la campana, ese mismo clic seguiría subiendo hasta el `document`, y el listener que cierra los dropdowns lo cerraría al instante — nunca lo verías abierto.

### 6. Un anillo de progreso con SVG

```html
<circle r="30" stroke-dasharray="188.5" stroke-dashoffset="47.1" transform="rotate(-90 36 36)"/>
```

`stroke-dasharray` corta el borde del círculo en un patrón de "guiones" — le pusimos el mismo número que mide la circunferencia completa (2 × π × radio ≈ 188.5), así el primer "guión" es el círculo entero. `stroke-dashoffset` desplaza ese guión, dejando visible solo un pedazo: para mostrar 75%, lo desplazamos el 25% restante (188.5 × 0.25 ≈ 47.1). El `rotate(-90)` es solo para que empiece arriba en vez de a la derecha.

### 7. Buscador con filtro simple

```js
document.querySelectorAll('[data-searchable]').forEach((item) => {
  const text = item.dataset.searchable.toLowerCase();
  item.style.display = text.includes(query) ? '' : 'none';
});
```

Cada vez que escribís algo en el buscador, esta función revisa TODAS las tarjetas marcadas con `data-searchable`, y oculta las que no contengan el texto buscado. Es 100% del lado del navegador (no toca ninguna base de datos todavía) — cuando conectemos Supabase, la idea de fondo es la misma, solo que la lista vendrá de una consulta real en vez de estar escrita a mano en el HTML.

---

## Para practicar

1. Agreguen una notificación más al array de `TOPBAR_HTML` en `shared.js` y vean cómo aparece en las 3 páginas... bueno, en la única que existe por ahora, pero en las próximas también.
2. Cambien `stroke-dashoffset` a `0` (100%) o a `188.5` (0%) para confirmar que entendieron cómo funciona el anillo.
3. Busquen "remoto" en el buscador de Inicio y confirmen que solo quedan visibles las publicaciones remotas.

---

## Qué sigue

Ahora sí construimos, una por una, las 5 páginas que faltan del panel de estudiante: **Mis postulaciones**, **Explorar retos**, **Mis proyectos**, **Mis certificados** y **Mi perfil** — todas reusando `shared.css` y `shared.js`, así que cada una va a ser más rápida de armar que la anterior.
