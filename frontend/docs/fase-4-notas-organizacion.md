# Fase 4 — Apuntes: el panel de Organización

Con esto, `shared.css`, `shared.js` y `shared-data.js` ya no son solo "del estudiante" — son el motor de **toda** la plataforma. Esta fase fue más sobre arquitectura que sobre CSS nuevo.

## 1. Una sola "base" con dos identidades

Antes, `shared.js` tenía UN sidebar y UN topbar. Ahora tiene dos pares:

```js
const SIDEBAR_HTML_ESTUDIANTE = `...`;
const SIDEBAR_HTML_ORGANIZACION = `...`;
```

Y en `renderShell()`:

```js
const userType = document.body.dataset.userType || 'estudiante';
const sidebarHtml = userType === 'organizacion' ? SIDEBAR_HTML_ORGANIZACION : SIDEBAR_HTML_ESTUDIANTE;
```

Cada página `.html` de organización trae `<body data-page="org-inicio" data-user-type="organizacion">`. Las páginas de estudiante no necesitaron cambiar — como no traen `data-user-type`, caen solas en `|| 'estudiante'` (el valor por defecto). Esto es exactamente lo que en React se resolvería con una prop `userType` en un componente `<Layout>` compartido — la misma idea, escrita a mano.

## 2. Event delegation: por qué cambiamos `setupDropdowns()`

Antes, la función buscaba 3 botones por su `id` (`btn-notifications`, `btn-mail`, `btn-user-menu`) y les ponía un listener a cada uno, una sola vez, cuando la página cargaba. Eso se rompe en "Mis retos": ahí cada tarjeta trae SU PROPIO botón de menú (`···`), y esas tarjetas **no existen todavía** cuando la página carga — las crea `shared-data.js` un instante después.

La solución:

```js
document.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-dropdown-toggle]');
  if (toggle) { /* abrir el panel que le corresponda */ }
});
```

En vez de escuchar cada botón, escuchamos **un solo clic en toda la página**, y cada vez preguntamos "¿este clic vino de algún botón con `data-dropdown-toggle`?". Como el listener vive en `document` (que sí existe desde el principio) y no en el botón, esto funciona sin importar cuándo se creó el botón — incluso si se crea dentro de 10 minutos con JavaScript. Esta técnica se llama **event delegation** y es muy común en interfaces con listas dinámicas.

## 3. Los mismos datos, vistos desde el otro lado

`RETOS_DATA` ya existía (lo usa "Explorar retos" del estudiante). Para "Mis retos" de la organización, no creamos una tabla nueva — filtramos la misma:

```js
RETOS_DATA.filter((r) => r.organizacion === 'Tech Solutions').map(renderRetoManageCard)
```

Es el mismo reto ("Análisis de datos de ventas"), pero el estudiante lo ve con un botón "Postularme" (`renderRetoCard`) y la organización lo ve con la cantidad de postulaciones y un menú para editarlo (`renderRetoManageCard`). Cuando esto viva en Supabase, va a ser literalmente la misma fila de la tabla `retos` — lo único que cambia es qué botones dibuja cada función según quién esté mirando.

## 4. Vista previa en vivo en "Publicar reto"

```js
document.getElementById('f-titulo').addEventListener('input', (e) => {
  document.getElementById('preview-titulo').textContent = e.target.value || 'Título del reto';
});
```

Por cada campo del formulario, escuchamos el evento `input` (se dispara con cada tecla) y actualizamos el texto de la tarjeta de la derecha. No es magia: es la misma idea de "un dato cambia → algo en la pantalla se actualiza" que venimos usando desde el buscador — solo que acá el "dato" es lo que el usuario está escribiendo en este momento, no un array fijo.

## 5. Grupos de selección única (categoría, modalidad, dificultad)

```js
function setupChoiceGroup(groupId, onSelect) {
  const group = document.getElementById(groupId);
  group.querySelectorAll('.choice-card').forEach((card) => {
    card.addEventListener('click', () => {
      group.querySelectorAll('.choice-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      onSelect(card);
    });
  });
}
```

La misma función sirve para los 3 grupos (categoría, modalidad, dificultad) porque no sabe nada de "qué son" las opciones — solo sabe "dentro de este grupo, que quede seleccionada solo una". Le pasamos una función `onSelect` distinta para cada grupo, que es la que sabe qué hacer con la opción elegida (actualizar el ícono, el texto, etc.).

## 6. Formatear números como plata: `toLocaleString`

```js
Number(e.target.value).toLocaleString('es-CO') // 300000 -> "300.000"
```

`toLocaleString('es-CO')` le pone los puntos de miles como se acostumbra en Colombia, sin que nosotros tengamos que escribir la lógica para insertarlos a mano.

---

## Para practicar

1. Crea una página `postulaciones.html` con un noveno estudiante inventado en `ORG_POSTULACIONES_DATA` (agrégalo en `shared-data.js`) y confirma que aparece solo, sin tocar el HTML.
2. En "Publicar reto", cambia la categoría a "Datos" y fíjate cómo cambian a la vez el ícono Y el color del ícono en la vista previa — ambos vienen del mismo botón (`data-icono` y `data-color-icono`).
3. Entra a `login.html`, elige "Soy organización", crea una cuenta (falsa) y confirma que te lleva a `inicio.html` en vez de al panel de estudiante.

## Qué sigue

Con los dos paneles completos (estudiante y organización), lo que falta del plan original es: conectar Supabase de verdad (para que el login funcione y ambos paneles muestren datos reales en vez de los arrays de `shared-data.js`), y el servicio en Python para los certificados.
