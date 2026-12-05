# ULEAM Capacitaciones (React + Supabase)

Plataforma de capacitaciones en línea de la Universidad Laica Eloy Alfaro de Manabí, con tres roles reales: **estudiante**, **instructor** y **administrador**.

## Tecnologías
React 19 · Vite · React Router (`HashRouter`) · Tailwind CSS · Supabase (Auth, PostgreSQL y Storage, plan gratuito) · Font Awesome e Inter instalados por npm · Vitest.

## Configuración inicial
1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Crea un archivo `.env` a partir de `.env.example` con tus credenciales de Supabase:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
   ```
3. Configura la base de datos, políticas RLS, buckets de almacenamiento y tu primer administrador siguiendo [SUPABASE_SETUP.md](./SUPABASE_SETUP.md).

## Comandos
```bash
npm run dev       # desarrollo en http://localhost:5173
npm run build     # genera la carpeta dist/ lista para publicar
npm run preview   # sirve dist/ localmente
npm test          # pruebas unitarias de validaciones y archivos
```

## Estructura (`src/`)
- `pages/student`, `pages/instructor`, `pages/admin`, `pages/shared`: pantallas por rol y comunes (login, aula, editor de cursos).
- `components/`: Header, Footer, Modal, Field, perfil, creación de usuarios, notificaciones, etc.
- `context/`: estado global conectado a Supabase (`AppContext`) y avisos (`ToastContext`).
- `services/`: cliente de Supabase (`supabase.js`), consultas/mutaciones (`supabaseDb.js`), subida de archivos (`supabaseStorage.js`) y servicio de países (`countries.js`).
- `validation/`: reglas, esquemas de formularios y validación de videos/archivos/enlaces (`files.js`).
- `supabase/schema.sql`: script completo de tablas, triggers, RLS y buckets de Storage.
