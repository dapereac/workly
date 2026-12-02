# Fase 2 — Apuntes: HTML y CSS del Panel de Estudiante

Este documento acompaña a `panel-estudiante.html`. La idea es que lo uses para repasar sin tener que volver a scrollear todo el chat.

## ¿Qué construimos?

El "esqueleto" visual del panel de estudiante: sidebar, topbar, saludo, las 4 tarjetas de estadísticas y una tarjeta del panel derecho ("Tu resumen profesional"). Todavía en HTML y CSS puro, sin React ni datos reales — eso viene después.

---

## Conceptos nuevos

### 1. Variables CSS — `:root { --nombre: valor; }`

```css
:root {
  --color-primary: #2f5fe0;
}
...
.btn-primary { background: var(--color-primary); }
```

Son como "cajitas con nombre" para guardar un valor y reutilizarlo. Si mañana quieren cambiar el azul de toda la plataforma, lo cambian en **un solo lugar** y se actualiza en cada botón, ícono y enlace que lo use. Sin esto, tendrían que buscar y reemplazar el color a mano en 30 lugares distintos.

### 2. `box-sizing: border-box`

```css
* { box-sizing: border-box; }
```

Por defecto, el navegador suma el `padding` y el `border` AL ancho que definiste (así que un div de `width: 200px` con `padding: 20px` termina midiendo 240px). Con `border-box`, el padding y el borde quedan **incluidos** dentro de esos 200px. Es un ajuste que casi todo proyecto profesional aplica desde el inicio, porque si no, los tamaños se vuelven impredecibles apenas agregas espaciado interno.

### 3. Flexbox — `display: flex`

Lo usamos en tres lugares distintos:
- `.app` → para poner el sidebar y el resto de la pantalla uno al lado del otro.
- `.topbar` → para alinear la barra de búsqueda a la izquierda y los íconos a la derecha (`justify-content: space-between`).
- `.welcome`, `.card-header` → para alinear texto de un lado y un botón/enlace del otro.

Flexbox sirve para acomodar elementos **en una sola dirección** (fila o columna). Es la herramienta que más vas a usar en CSS.

### 4. CSS Grid — `display: grid`

```css
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
```

Grid es mejor que flexbox cuando querés **columnas de ancho igual y repetidas**. `repeat(4, 1fr)` significa "4 columnas, cada una ocupa una fracción igual del espacio disponible". Por eso las 4 tarjetas de estadísticas quedan del mismo ancho automáticamente, sin calcular porcentajes a mano.

### 5. Pseudo-clases — `:hover` y `:nth-child()`

```css
.nav-item:hover { background: var(--color-bg); }
.stat-card:nth-child(2) { animation-delay: 0.08s; }
```

`:hover` aplica un estilo solo mientras el mouse está encima. `:nth-child(2)` selecciona "el segundo hijo" de un contenedor — lo usamos para que cada tarjeta de estadística empiece su animación un poquito después que la anterior (efecto cascada).

### 6. Animaciones — `@keyframes`

```css
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
.stat-card { animation: fadeInUp 0.45s ease both; }
```

`@keyframes` define un punto de partida (`from`) y uno de llegada (`to`) para una propiedad. Acá hacemos que las tarjetas empiecen invisibles y un poco más abajo, y terminen visibles en su posición normal. Es un detalle chico, pero es justo el tipo de cosa que hace que algo se sienta cuidado y no una plantilla genérica.

### 7. JavaScript — seleccionar elementos y escuchar clics

```js
const navItems = document.querySelectorAll('.nav-item:not(.logout)');

navItems.forEach((item) => {
  item.addEventListener('click', (event) => {
    event.preventDefault();
    navItems.forEach((i) => i.classList.remove('active'));
    item.classList.add('active');
  });
});
```

- `document.querySelectorAll(...)` busca **todos** los elementos que cumplan ese selector (como los de CSS) y devuelve una lista.
- `addEventListener('click', ...)` le dice a un elemento "cuando te hagan clic, ejecuta esta función".
- `classList.add/remove(...)` agrega o quita una clase CSS desde JavaScript — así es como JS "activa" o "desactiva" estilos que ya definiste en CSS.

Esto es apenas una probada. En la Fase de React vas a ver esta misma idea (algo cambia → la interfaz se actualiza) pero manejada de una forma mucho más ordenada, con **estado** en vez de tocar clases directamente.

---

## Para practicar (opcional, pero ayuda a que se quede)

1. Cambien `--color-primary` por otro azul o color y vean cómo se actualiza todo a la vez.
2. Agreguen un séptimo `nav-item` cualquiera y noten cómo el `:hover` y el `.active` ya funcionan solos, sin escribir CSS nuevo.
3. Cambien `0.45s` por `2s` en la animación para ver el efecto en cámara lenta y entender mejor qué está pasando.

---

## Qué sigue

En el próximo paso completamos lo que falta de este mismo panel:
- La lista **"Nuevas publicaciones para ti"** (las 4 tarjetas de vacantes/retos).
- Las tarjetas restantes del panel derecho: **Perfil completado**, **Próximas actividades**, **Empresas que te pueden interesar**.

Después de eso: landing page + login, y recién ahí convertimos todo esto en componentes de React.
