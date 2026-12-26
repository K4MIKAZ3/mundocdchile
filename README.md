# Mundo CD Chile — E-commerce Catálogo con Carrito a WhatsApp + Admin Supabase

Tienda web enfocada en **CDs coleccionables de música** en Chile, con carrito persistente en `localStorage`, cálculo automático en pesos chilenos (**CLP**), checkout directo a **WhatsApp** y panel de administración (`/admin`) conectado a **Supabase Auth, Database y Storage**.

## Estructura del proyecto
```text
mundo-cd-chile/
├── index.html          # Tienda pública con SEO para Chile, catálogo y carrito a WhatsApp
├── admin/index.html    # Panel de gestión en /admin, protegido con login de Supabase
├── admin.html          # Redirección de /admin.html hacia /admin
├── css/
│   └── styles.css      # Estilos compartidos (Branding Style Mundo CD Chile)
├── js/
│   ├── config.js       # Aquí pegas tu SUPABASE_URL y SUPABASE_ANON_KEY
│   ├── supabase.js     # Cliente Supabase, helpers de CLP y descuentos
│   ├── app.js          # Lógica de la tienda pública, filtros y carrito WhatsApp
│   └── admin.js        # Login admin, CRUD de CDs, subida de imágenes, WhatsApp e Instagram
├── supabase/
│   └── schema.sql      # SQL completo (tablas, RLS, función is_admin() y bucket Storage)
├── BRANDING.md         # Guía de identidad visual y paleta de color
└── README.md           # Esta guía
```

## Puesta en marcha en 4 pasos
1. **Crear proyecto en Supabase** (supabase.com) y ejecutar `supabase/schema.sql` en el **SQL Editor**.
2. **Crear tu usuario administrador:**
   - Ve a **Authentication → Users → Add user** y crea tu cuenta con correo y contraseña.
   - Ejecuta en SQL Editor:
     ```sql
     insert into public.admin_users (email) values ('tu_correo_autorizado');
     ```
3. **Parche en Supabase ya creado:** ejecuta también `supabase/fix_live.sql` si tu proyecto ya existía (columna `instagram_username`, bucket y políticas).

4. **Configurar tus claves públicas:**
   - Abre `js/config.js` y pega la **Project URL** y la clave **publishable** (`sb_publishable_...`) o la **anon public** legacy.
   - Nunca uses la `service_role` ni una clave `sb_secret_...` en el frontend.
5. **Desplegar (Vercel / Netlify / GitHub Pages):**
   - Sube esta carpeta completa a tu repositorio y conéctala a Vercel o Netlify.
   - Tienda pública: `https://tu-dominio.cl/`
   - Panel de gestión: `https://tu-dominio.cl/admin` (no hay botón público; entra solo por esa URL).

## Nota sobre SEO en Chile
`index.html` ya incluye:
* `lang="es-CL"` y metadatos `geo.region="CL"`
* Open Graph listo para compartir en WhatsApp e Instagram
* Datos estructurados `JSON-LD` (`MusicStore`) con moneda `CLP`
