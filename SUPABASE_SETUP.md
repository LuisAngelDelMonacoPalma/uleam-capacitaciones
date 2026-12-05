# Guía de configuración de Supabase (Plan Gratis)

Sigue estos pasos en tu proyecto gratuito de [Supabase](https://supabase.com) para dejar lista la base de datos, la autenticación y el almacenamiento de videos y archivos:

## 1. Crear el proyecto en Supabase
1. Crea un nuevo proyecto en el plan **Free** en Supabase.
2. En **Project Settings > API** (o **Data API** / **API Keys**), copia:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)

## 2. Configurar variables de entorno en React
1. En la raíz del proyecto, copia `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
2. Pega tus valores reales de `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Reinicia `npm run dev` si el servidor ya estaba corriendo.

## 3. Ejecutar el script SQL (`supabase/schema.sql`)
1. Abre **SQL Editor > New query** en tu panel de Supabase.
2. Copia todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y haz clic en **Run**.
3. Esto creará automáticamente:
   - Las tablas `profiles`, `courses`, `enrollments` y `notifications`.
   - El trigger `on_auth_user_created` para crear el perfil al registrar un usuario.
   - Las políticas **Row Level Security (RLS)** para cada rol.
   - Los buckets públicos de Storage `course-videos` (videos MP4/WebM/OGG/MOV hasta 50 MB) y `course-resources` (Word, Excel, PDF, JPG, PNG hasta 50 MB).

## 4. Configurar Supabase Auth para creación inmediata de usuarios por el Administrador
1. Ve a **Authentication > Providers > Email**.
2. Para que las cuentas que cree el Administrador desde el Panel Admin puedan iniciar sesión de inmediato sin esperar confirmación por correo, desactiva **Confirm email** (o mantenlo activo si prefieres que cada usuario confirme su correo antes de entrar).
3. *(Opcional recomendado)* Si quieres evitar registros públicos por fuera del Panel Admin y usar envío directo desde el Dashboard, ten en cuenta que desde el navegador del Administrador el proyecto usa `signUp` con un cliente efímero + RLS `is_admin()` para asignar el rol. Si desactivas **Confirm email**, el Administrador puede crear estudiantes, instructores y administradores listos para usar al instante.

## 5. Crear el primer usuario Administrador
Como la plataforma no permite auto-registro público, crea tu primer Administrador desde el panel de Supabase:
1. Ve a **Authentication > Users > Add user > Create new user**.
2. Ingresa el correo (ej. `admin@uleam.edu.ec`) y una contraseña segura, y marca **Auto Confirm User**.
3. Luego abre **SQL Editor** y ejecuta esta consulta (cambiando el correo si usaste otro):
   ```sql
   update public.profiles
   set role = 'admin',
       name = 'Administrador ULEAM',
       dni = '1300000000',
       phone = '0999999999'
   where email = 'admin@uleam.edu.ec';
   ```
4. Inicia sesión en la plataforma web con ese correo y contraseña. Desde el **Panel Admin > Usuarios > Crear usuario** ya podrás crear estudiantes, instructores y otros administradores normalmente.

## 6. Nota sobre el límite del plan gratis (50 MB)
En el plan gratuito de Supabase Storage el límite máximo por archivo es **50 MB**.
- Para **videos** o **archivos** de hasta 50 MB puedes subirlos directamente en la lección o recurso.
- Para archivos más pesados o formatos externos (carpetas comprimidas, videos largos, etc.), usa la opción **Recurso > Enlace web (Drive, etc.)** y pega el enlace de Google Drive u otro repositorio.
