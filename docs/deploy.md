# Despliegue a producción

| Pieza | Dónde | Plan |
|---|---|---|
| Base de datos (PostgreSQL) | Supabase | Gratis |
| Backend (NestJS) | Render, definido en `render.yaml` | Gratis |
| Frontend (React + Vite) | Netlify, definido en `netlify.toml` | Gratis |
| Pagos | Mercado Pago Checkout Pro | Credenciales de prueba |

Ningún secreto va al repositorio: se cargan en el panel de cada plataforma.

## Límites de los planes gratuitos

- **Render** duerme el backend después de 15 minutos sin tráfico y tarda alrededor de un minuto en despertar. El frontend lo avisa ("El servidor se está despertando..."). Mercado Pago reintenta los webhooks que fallan, así que un pago no se pierde si el backend estaba dormido. El plan gratis no tiene shell ni pre-deploy: las migraciones se aplican al arrancar y el seed se corre desde tu máquina.
- **Supabase** pausa el proyecto después de una semana sin actividad. El workflow `Keepalive` consulta `/health` todos los días, que hace una consulta real a la base. No hay backups automáticos.

## 0. Elegir los nombres

Cada plataforma necesita la URL de la otra, así que conviene definir los nombres antes:

- Backend: `https://beautybar-api.onrender.com`. Si el nombre está tomado, Render agrega un sufijo y la URL real se ve en el panel.
- Frontend: `https://<nombre>.netlify.app`, por ejemplo `beautybar-tienda`. En Netlify se puede elegir y cambiar el nombre.

## 1. Supabase

1. Crear un proyecto nuevo:
   - **Región:** East US (North Virginia), la misma que el backend en Render.
   - **Contraseña de la base:** generarla y guardarla en un gestor de contraseñas.
2. En **Connect**, copiar dos connection strings y reemplazar `[YOUR-PASSWORD]` en cada una:
   - **Transaction pooler** (puerto 6543): agregarle `?pgbouncer=true&connection_limit=1`. Es la `DATABASE_URL`, la que usa la app.
   - **Session pooler** (puerto 5432): es la `DIRECT_URL`, la que usan las migraciones y el seed.

   No usar la "Direct connection": solo funciona con IPv6 y Render no la alcanza.
3. Crear las tablas y cargar el catálogo **desde tu máquina**, en `backend/`. Los comandos piden los valores sin mostrarlos ni guardarlos en el historial:

   ```bash
   read -rs "DIRECT_URL?DIRECT_URL (session pooler): " && echo
   read -r "ADMIN_EMAIL?Email del admin: "
   read -rs "ADMIN_PASSWORD?Contraseña del admin: " && echo
   export DIRECT_URL ADMIN_EMAIL ADMIN_PASSWORD
   DATABASE_URL="$DIRECT_URL" npx prisma migrate deploy
   DATABASE_URL="$DIRECT_URL" npx prisma db seed
   unset DIRECT_URL ADMIN_EMAIL ADMIN_PASSWORD
   ```

   La sintaxis `read "VAR?texto"` es de zsh, la terminal por defecto de macOS.

## 2. Mercado Pago (modo prueba)

1. En [Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app), crear (o abrir) la aplicación de Checkout Pro.
2. En **Cuentas de prueba**, crear un usuario **vendedor** y un usuario **comprador**.
3. Iniciar sesión con el vendedor de prueba y copiar su **Access Token de producción**: es `MP_ACCESS_TOKEN`. Las credenciales "de producción" de una cuenta de prueba no mueven dinero real.
4. En **Webhooks**, configurar:
   - **URL de producción:** `https://beautybar-api.onrender.com/payments/webhook`
   - **Evento:** "Pagos"
   - Guardar y copiar la **clave secreta**: es `MP_WEBHOOK_SECRET`.

## 3. Render (backend)

1. En Render: **New → Blueprint**, conectar el repositorio y elegir `main`. Render lee `render.yaml`.
2. Completar las variables que pide (las que en `render.yaml` tienen `sync: false`):

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | Transaction pooler de Supabase, con `?pgbouncer=true&connection_limit=1` |
   | `DIRECT_URL` | Session pooler de Supabase |
   | `MP_ACCESS_TOKEN` | Access Token del vendedor de prueba |
   | `MP_WEBHOOK_SECRET` | Clave secreta del webhook |
   | `FRONTEND_URL` | `https://<nombre>.netlify.app`, sin `/` al final |
   | `API_PUBLIC_URL` | `https://beautybar-api.onrender.com` |

   Los secretos de JWT los genera Render.
3. **Apply**. El primer deploy tarda unos minutos. Cuando termina, `https://beautybar-api.onrender.com/health` responde `{"status":"ok"}` y `/docs` muestra Swagger.

**Deploy automático:** `autoDeployTrigger: checksPass` despliega cada push a `main` cuando pasan los checks de CI. Si un check falla, Render no despliega. Si el deploy nuevo no responde en `/health`, Render deja el anterior funcionando.

## 4. Netlify (frontend)

1. **Add new project → Import an existing project**, conectar el repositorio.
2. No hace falta configurar el build: el directorio `frontend`, el comando, la carpeta `dist` y la versión de Node salen de `netlify.toml`.
3. En **Environment variables**, agregar `VITE_API_URL` = `https://beautybar-api.onrender.com`, solo en el contexto **Production**.
4. Deploy. En **Domain management** se puede cambiar el nombre del sitio. Si cambia, actualizar `FRONTEND_URL` en Render.

Netlify despliega cada push a `main` y no vuelve a desplegar si el commit no tocó `frontend/`.

**Deploy previews:** Netlify arma una vista previa por PR. Los previews no tienen `VITE_API_URL` y el backend solo acepta pedidos del sitio de producción, así que sirven para revisar el diseño, no para comprar.

## 5. GitHub

En **Settings → Secrets and variables → Actions → Variables**, crear `API_URL` = `https://beautybar-api.onrender.com`. Sin ella, el workflow `Keepalive` no hace nada. Para probarlo: **Actions → Keepalive → Run workflow**.

## 6. Smoke test

Después de cada deploy importante, en el sitio de Netlify:

- [ ] `/health` del backend responde `{"status":"ok"}`.
- [ ] El inicio y `/productos` cargan productos con imágenes. Si el backend estaba dormido, aparece el aviso y después cargan.
- [ ] Filtrar por categoría, buscar y abrir un detalle funciona.
- [ ] Recargar en una ruta interna (por ejemplo `/productos`) no da 404.
- [ ] Crear una cuenta, cerrar sesión y volver a entrar.
- [ ] Comprar con el **comprador de prueba** de Mercado Pago y una [tarjeta de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/integration-test/test-cards) (titular `APRO`). Al volver, el pedido aparece como pagado en "Mis pedidos". El webhook puede tardar unos segundos.
- [ ] Con el admin del seed: ver el pedido en el panel y cambiar su estado.
- [ ] En la consola del navegador no hay errores de CORS.
