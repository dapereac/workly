# Fase 2, parte 4 — Apuntes: de tarjetas hardcodeadas a datos + render

Esta es, probablemente, la lección más importante de todo el HTML/CSS/JS que hemos hecho hasta ahora. Todo lo anterior era sobre cómo se ve una tarjeta; esto es sobre **de dónde sale** el contenido de esa tarjeta.

## El problema que resolvimos

Antes: cada página tenía las tarjetas escritas a mano, una por una, directamente en el HTML. Si querías agregar un reto nuevo, tenías que copiar un bloque entero de HTML y pegarlo. Si Tech Solutions cambiaba el precio de un reto, había que buscarlo a mano en el archivo y editarlo.

Ahora: cada página trae un contenedor **vacío** (`<div id="retos-grid"></div>`), y es `shared-data.js` el que:
1. Guarda los datos en un array (`RETOS_DATA`)
2. Sabe convertir un dato en una tarjeta (`renderRetoCard(reto)`)
3. Rellena el contenedor con `array.map(funcion).join('')`

## El código clave, explicado

```js
const retosGrid = document.getElementById('retos-grid');
if (retosGrid) retosGrid.innerHTML = RETOS_DATA.map(renderRetoCard).join('');
```

- `RETOS_DATA.map(renderRetoCard)` — por cada objeto en el array, ejecuta `renderRetoCard(ese objeto)` y junta todos los resultados en un array nuevo. Si `RETOS_DATA` tiene 8 retos, esto devuelve un array de 8 strings de HTML.
- `.join('')` — pega esos 8 strings en uno solo, sin nada en el medio.
- `retosGrid.innerHTML = ...` — mete ese HTML gigante dentro del contenedor vacío.

Si mañana `RETOS_DATA` tiene 50 elementos en vez de 8, este código no cambia ni una letra — simplemente van a aparecer 50 tarjetas.

## Por qué el orden de los `<script>` importa

```html
<script src="shared-data.js"></script>
<script src="shared.js"></script>
```

`shared.js` usa `RETOS_DATA` y `renderRetoCard` dentro de `renderDynamicSections()`. Si `shared.js` se cargara ANTES que `shared-data.js`, esas variables todavía no existirían y el navegador tiraría un error ("RETOS_DATA is not defined"). JavaScript lee los archivos en el orden en que aparecen los `<script>`, uno detrás del otro.

## La conexión con Supabase (tu pregunta)

Hoy, `RETOS_DATA` es un array que escribimos nosotros a mano, al principio de `shared-data.js`. El día que conectemos Supabase, esa parte se va a ver más o menos así:

```js
// HOY:
const RETOS_DATA = [ {...}, {...}, {...} ]; // escrito a mano

// DESPUÉS, con Supabase:
const { data: RETOS_DATA } = await supabase.from('retos').select('*');
```

Fíjate que **todo lo que viene después** (`renderRetoCard`, `renderDynamicSections`, el buscador, los filtros) no tiene ni idea de si `RETOS_DATA` vino de un array escrito a mano o de una base de datos real — y esa es exactamente la gracia del patrón. Cuando una organización publique un reto nuevo desde su panel, ese reto va a quedar guardado en la tabla `retos` de Supabase, y la próxima vez que un estudiante entre a "Explorar retos", la consulta va a traer ese reto nuevo junto con los demás, y `renderRetoCard` lo va a dibujar exactamente igual que a los otros — sin que nosotros toquemos una sola línea de las páginas .html.

Lo mismo aplica para cuando un estudiante se postule: eso va a insertar una fila nueva en la tabla `postulaciones`, y `postulaciones.html` la va a mostrar automáticamente la próxima vez que cargue.

## La conexión con React (lo que viene después)

Este patrón — datos + una función que los convierte en interfaz — es literalmente el corazón de React. Lo que hoy escribimos como:

```js
RETOS_DATA.map(renderRetoCard).join('')
```

en React se ve casi idéntico:

```jsx
{retos.map((reto) => <RetoCard key={reto.id} reto={reto} />)}
```

Ya sabes leer esa línea: por cada `reto` en el array `retos`, dibuja un componente `<RetoCard>` pasándole ese dato. React se encarga de la parte de `innerHTML` por nosotros, y además vuelve a dibujar solo lo que cambió (no toda la lista) — pero la IDEA de fondo, la que acabamos de construir a mano, es la misma.

---

## Para practicar

1. Agrega un noveno objeto a `RETOS_DATA` en `shared-data.js` (invéntate un reto) y recarga "Explorar retos" — no toques el HTML para nada.
2. En `POSTULACIONES_DATA`, cambia el `estado` de una postulación de `"pendiente"` a `"oferta"` y mira cómo cambia sola la insignia de color y en qué filtro aparece.
3. Pregúntate: ¿qué otras partes de las páginas todavía están hardcodeadas y podrían pasar por este mismo patrón? (Pista: los números en las pastillas de filtro, tipo "Pendientes (2)", todavía están escritos a mano.)
