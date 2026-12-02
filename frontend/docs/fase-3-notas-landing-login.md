# Fase 3 — Apuntes: landing page y login/registro

Con esto salimos por primera vez del "dashboard" y entramos a las páginas públicas: `index.html` (landing) y `login.html`. Usan su propio `landing.css` — no comparten `shared.css` porque no tienen sidebar ni topbar, son un tipo de página distinto.

## Conceptos nuevos

### 1. `clamp()` para tipografía responsiva

```css
.hero h1 { font-size: clamp(38px, 5vw, 60px); }
```

`clamp(mínimo, preferido, máximo)`: el tamaño de letra nunca baja de 38px ni sube de 60px, pero en el medio se ajusta solo según el ancho de la pantalla (`5vw` = 5% del ancho de la ventana). Es una sola línea que reemplaza tener que escribir varias reglas `@media` solo para el tamaño del texto.

### 2. Transformar en 3D: `perspective` + `rotateY/X/Z`

```css
.hero-visual { perspective: 1400px; }
.cert-floating { transform: rotateY(-16deg) rotateX(6deg) rotateZ(2deg); }
```

`perspective` en el contenedor "activa" el 3D para sus hijos (sin esto, `rotateY`/`rotateX` no se ven, solo `rotateZ` — que es una rotación plana, como girar un reloj). Con `perspective`, `rotateY` inclina el certificado como si lo giraras sobre un eje vertical, y `rotateX` sobre uno horizontal — juntos dan esa sensación de "objeto flotando en el espacio".

### 3. `IntersectionObserver`: animar cuando algo entra en pantalla

```js
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.15 });

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
```

Sin esto, la única forma de saber si un elemento "ya se ve" en la pantalla sería calculando posiciones a mano cada vez que el usuario hace scroll — lento y complicado. `IntersectionObserver` hace ese trabajo por nosotros: le decimos qué elementos vigilar, y nos avisa (`entry.isIntersecting`) apenas alguno entra en la vista. `threshold: 0.15` significa "avísame cuando al menos el 15% del elemento sea visible".

### 4. Pestañas (tabs), la tercera vez que usamos el mismo patrón

Ya viste esta idea en las pastillas de filtro y en los dropdowns: **el CSS define dos estados** (`.tab-btn` / `.tab-btn.active`), y **JavaScript solo decide cuál clase va en cuál elemento**. Tanto en "Cómo funciona" (estudiante/organización) como en el login (iniciar sesión/crear cuenta) es exactamente la misma idea, solo que aplicada a contenido distinto. Si entendiste una, entendiste las tres.

### 5. Leer el "hash" de la URL

```js
if (window.location.hash === '#registro') switchAuthTab('registro');
```

Cuando en `index.html` un botón dice `href="login.html#registro"`, el navegador abre `login.html` y dispara el evento de carga con `window.location.hash` igual a `"#registro"`. Revisamos eso al cargar la página para decidir con qué pestaña abrir — así "Soy estudiante" en la landing lleva directo al formulario de registro, no solo a la página de login en general.

### 6. Validar sin backend: comparar dos campos

```js
function checkPasswordsMatch() {
  const match = pass1.value === pass2.value;
  hint.textContent = match ? '' : 'Las contraseñas no coinciden';
}
```

No toda validación necesita un servidor. Que dos contraseñas escritas coincidan es una comparación que el navegador puede hacer solo, en el momento. Lo que SÍ vamos a necesitar Supabase para validar más adelante: que el correo no esté ya registrado, que la contraseña sea correcta al iniciar sesión, etc. — eso requiere consultar una base de datos real.

### 7. Responsive con `@media`

```css
@media (max-width: 900px) {
  .hero-inner { grid-template-columns: 1fr; }
}
```

Le dice al navegador "estas reglas solo aplican si la pantalla mide 900px o menos". Ahí convertimos el grid de 2 columnas del hero en 1 columna (el certificado pasa a estar debajo del texto, no al lado), y ocultamos los links del menú para dejar espacio.

---

## Qué falta para que esto sea "real"

Ahora mismo, `form-login` y `form-registro` solo muestran una alerta al enviarse — ningún dato se guarda en ningún lado todavía. Eso es exactamente lo que resolvemos en la próxima fase: conectar Supabase Auth, para que "Crear cuenta" cree de verdad un usuario, y "Iniciar sesión" lo valide de verdad y lo mande a `inicio.html` o al futuro panel de organización según el tipo de cuenta que eligió.

## Para practicar

1. Cambia el `threshold` del `IntersectionObserver` de `0.15` a `0.8` y mira cómo cambia CUÁNDO aparece la animación al hacer scroll.
2. En el hero, cambia `rotateY(-16deg)` por `rotateY(0deg)` para ver la diferencia entre un certificado "plano" y uno "flotando".
3. Entra a `login.html#registro` directamente (escribiéndolo en la barra de direcciones) y confirma que abre en la pestaña de crear cuenta sola.
