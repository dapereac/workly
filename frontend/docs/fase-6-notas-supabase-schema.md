# Fase 6 — Apuntes: diseñando la base de datos en Supabase

Este documento explica las decisiones detrás de `supabase-schema.sql`. Todavía no hay código de la app conectado — eso viene en el próximo paso, una vez tengas tu proyecto creado.

## 1. ¿Por qué una sola tabla `perfiles` y no `estudiantes` + `organizaciones`?

La forma "más correcta" en teoría de bases de datos sería tener tablas separadas. Elegimos una sola tabla con columnas de más (que quedan en `null` cuando no aplican) porque:
- No necesitas hacer un `join` solo para saber el nombre de alguien.
- `auth.users` (la tabla de Supabase Auth) solo puede conectarse 1 a 1 con OTRA tabla — más simple si esa tabla es una sola.
- Para el tamaño de este proyecto, la simplicidad gana. Si Workly creciera mucho, esto es algo que se podría "normalizar" después.

## 2. Llaves foráneas (`references`) — cómo se conectan las tablas

```sql
organizacion_id uuid not null references perfiles(id) on delete cascade
```

`references perfiles(id)` le dice a Postgres: "este valor TIENE que existir como un `id` en la tabla `perfiles`" — así es imposible crear un reto que apunte a una organización que no existe. `on delete cascade` significa: si esa organización se borra, sus retos se borran automáticamente con ella (en vez de quedar huérfanos, apuntando a nada).

## 3. `uuid` en vez de números 1, 2, 3...

Fíjate que ningún `id` es un número autoincremental — todos son `uuid` (algo como `a1b2c3d4-...`). Ventaja: podemos generar un `id` único ANTES de guardar la fila (útil, por ejemplo, si el frontend necesita el id de un reto recién creado sin esperar la respuesta del servidor), y nadie puede "adivinar" cuántas filas tiene una tabla contando ids consecutivos.

## 4. `check`: validar datos en la base, no solo en el formulario

```sql
estado text not null default 'pendiente'
  check (estado in ('pendiente', 'proceso', 'entrevista', 'oferta', 'aceptada', 'rechazada'))
```

Ya validamos en el HTML (`required`, `type="email"`...), pero eso solo protege si alguien usa NUESTRO formulario. `check` protege la base de datos en sí — así, así alguien mande datos raros directamente a la API, Postgres los rechaza igual. Nunca vas a encontrar una postulación con `estado = 'banana'`.

## 5. Row Level Security (RLS): la pieza más importante

Sin RLS, cualquiera con la URL de tu proyecto podría leer o modificar TODA tu base de datos con la clave pública (`anon key`). RLS hace que cada tabla, por defecto, esté completamente cerrada — y vos escribís políticas explícitas para abrir exactamente lo que hace falta:

```sql
create policy "Cada quien edita su propio perfil" on perfiles
  for update using (auth.uid() = id);
```

`auth.uid()` es una función especial de Supabase: devuelve el id del usuario que está haciendo la consulta EN ESE MOMENTO (basado en su sesión). Esta política dice: "se puede hacer `update` en una fila de `perfiles` solo si el id de esa fila es igual al id de quien está preguntando" — o sea, nadie puede editar el perfil de otra persona, ni con la clave pública en la mano.

Este es el motivo por el que la `anon key` (la que va a vivir en nuestro `supabase-client.js`, visible para cualquiera que abra el código de la página) es segura de exponer: por sí sola no da acceso a nada — el acceso real lo deciden las políticas de RLS, no la clave.

## 6. El patrón Auth + Perfil

Supabase Auth (`auth.users`) guarda SOLO lo esencial para iniciar sesión: correo, contraseña (encriptada), y poco más — nosotros no tocamos esa tabla directamente. Todo lo demás (nombre, universidad, habilidades...) vive en `perfiles`, conectada por el mismo `id`. El flujo va a ser:

1. `supabase.auth.signUp({ email, password })` → Supabase crea el usuario y nos devuelve su `id`.
2. Con ese `id`, hacemos `db.from('perfiles').insert({ id: ese_id, nombre: ..., tipo_cuenta: ... })`.

Dos pasos, dos tablas, un mismo `id` uniéndolas.

---

## Qué sigue

Cuando ya tengas tu proyecto creado, el SQL corrido, y tu `SUPABASE_URL` / `SUPABASE_ANON_KEY` pegados en `supabase-client.js`, seguimos con la parte que sí vas a poder ver funcionando: conectar `login.html` para que "Crear cuenta" e "Iniciar sesión" hablen con Supabase de verdad, y reemplazar los arrays de `shared-data.js` por consultas reales a estas tablas.
