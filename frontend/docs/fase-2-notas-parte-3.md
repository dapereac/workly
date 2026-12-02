# Fase 2, parte 3 — Apuntes: las 5 páginas que completan el panel de estudiante

Con esto, el panel de estudiante completo queda en 6 archivos .html + `shared.css` + `shared.js`. Este documento cubre lo nuevo; lo de `:root`, flexbox, grid, dropdowns, etc. ya está en los dos apuntes anteriores y no se repite acá.

## El "premio" de haber compartido shared.css y shared.js

Fíjate el tamaño de cada página nueva comparado con `inicio.html`: son bastante más cortas, porque el sidebar, el topbar, los dropdowns y el buscador **ya existen** — cada página solo trae su contenido propio. Este es exactamente el beneficio de haber invertido tiempo en separar los archivos compartidos antes de seguir.

## Conceptos nuevos

### 1. Pastillas de filtro reutilizables

```html
<div class="filter-pills">
  <button class="filter-pill active" data-filter="todos">Todas (8)</button>
  <button class="filter-pill" data-filter="proceso">En proceso (3)</button>
</div>
...
<div class="posting-card" data-filter-group="proceso">...</div>
```

La función `setupFilterPills()` (en `shared.js`) no sabe nada de "postulaciones" ni de "retos" — solo sabe: "cuando hagan clic en un botón `.filter-pill`, fíjate su `data-filter`, y muestra solo los elementos cuyo `data-filter-group` coincida". Por eso la misma función sirve tanto para filtrar por **estado** (Mis postulaciones) como por **categoría** (Explorar retos), sin escribir el código dos veces.

### 2. Insignias de estado (`status-badge`)

```css
.status-badge.blue { background: var(--color-primary-light); color: var(--color-primary); }
```

Igual que hicimos con `.stat-icon.blue/.green/.amber/.purple`, acá el color no es decorativo: es información. Un vistazo rápido y ya sabes si una postulación está pendiente (gris), en proceso (azul), en entrevista (ámbar) o con oferta (verde) — sin tener que leer el texto.

### 3. Barra de progreso lineal vs. el anillo circular

```html
<div class="progress-bar-track"><div class="progress-bar-fill" style="width:40%;"></div></div>
```

Mucho más simple que el anillo SVG de "Perfil completado": un contenedor (`track`) con `overflow:hidden` y un `border-radius`, y adentro un div (`fill`) al que le cambiamos el `width` en línea. Cuando conectemos datos reales, ese `width:40%` va a venir de la base de datos en vez de estar escrito a mano.

### 4. La tarjeta de certificado (fondo oscuro con capas)

```css
.certificate-card { background: linear-gradient(135deg, #14161f, #262a3d); position: relative; }
.certificate-card::after { position: absolute; inset: 0; background: radial-gradient(...); }
```

`::after` crea un elemento "fantasma" (no existe en el HTML, lo genera el CSS) que ponemos *encima* del fondo pero *detrás* del texto, para lograr ese brillo azul difuminado en la esquina. Por eso el texto y los botones llevan `position: relative` — así quedan por encima de ese `::after`, en vez de tapados por él.

### 5. Organizar un formulario de perfil sin formulario real

```html
<div class="field-row">
  <div><div class="field-label">GitHub</div><div class="field-value">github.com/juanperez-dev</div></div>
</div>
```

`.field-row` / `.field-label` / `.field-value` imitan el estilo de un campo de formulario (como LinkedIn o Computrabajo), pero por ahora son solo texto — no hay ningún `<input>` real todavía. Cuando conectemos Supabase, cada `.field-value` se va a convertir en un campo editable de verdad.

### 6. Un checklist con dos estados

```css
.checklist-item.done i { color: var(--color-green); }
.checklist-item.pending i { color: var(--color-text-muted); }
```

Nada nuevo técnicamente (es la misma idea de clases con distinto color que venimos usando), pero vale la pena notar el patrón: el 75% de "Perfil completado" ahora tiene una explicación concreta al lado — 6 de 8 casillas marcadas — en vez de ser un número que sale de la nada.

---

## Cosas para practicar

1. En `postulaciones.html`, agreguen una postulación número 9 con estado "pendiente" y actualicen el contador de la pastilla "Pendientes" de (2) a (3).
2. En `perfil.html`, marquen "Hoja de vida" como completada (cámbienle la clase de `pending` a `done`) y after piensen: ¿qué tendría que pasar para que el 75% suba automáticamente a 87.5%? (Esa cuenta ya la hacemos cuando esto viva en una base de datos real).
3. Prueben el buscador del topbar estando parados en "Explorar retos" — va a filtrar los retos igual que filtraba las publicaciones en Inicio, porque ambas páginas usan el mismo atributo `data-searchable`.

---

## Qué sigue

Con el panel de estudiante funcionalmente completo (con datos de ejemplo), el plan original decía: landing page + login, y luego el panel de Organización. Dime cómo quieres seguir.
