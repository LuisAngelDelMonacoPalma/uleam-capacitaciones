# ULEAM Capacitaciones (React)

Prototipo de plataforma de capacitaciones en línea de la Universidad Laica Eloy Alfaro de Manabí, con tres roles: **estudiante**, **instructor** y **administrador**.

## Tecnologías
React 19 · Vite · React Router (HashRouter, funciona en hosting estático) · Tailwind CSS · Font Awesome e Inter instalados por npm (sin CDN) · Vitest.

## Comandos
```bash
npm install
npm run dev       # desarrollo en http://localhost:5173
npm run build     # genera la carpeta dist/ lista para publicar
npm run preview   # sirve dist/ localmente
npm test          # pruebas unitarias de validaciones
```

## Estructura (src/)
- `pages/student`, `pages/instructor`, `pages/admin`, `pages/shared`: pantallas por rol y comunes (login, aula, editor de cursos).
- `components/`: Header, Footer, Modal, Field, perfil, notificaciones, etc.
- `context/`: estado global (`AppContext`) y avisos (`ToastContext`).
- `validation/`: reglas y esquemas de validación centralizados (+ pruebas). `hooks/useForm.js` los aplica a los formularios.
- `services/storage.js`: lectura y escritura en localStorage.
- `data/seed.js`: datos de ejemplo. `utils/`: progreso, portada, fechas, rutas.

## Datos
Se guardan en localStorage (`uleam_users`, `uleam_courses`, `uleam_enrollments`, `uleam_notifications`). Para reiniciar los datos, borre esas claves desde las herramientas del navegador.

## Servicio web
El campo *País de residencia* del perfil carga su lista desde la API pública del Banco Mundial (`api.worldbank.org`, sin clave) (`src/services/countries.js`). Si el servicio no responde, usa la última lista guardada en el navegador o una lista local reducida, y el perfil indica cuál se está usando.

## Validaciones
Todos los campos se validan en JavaScript (obligatorio sin solo espacios, longitud máxima, formato, teléfono de 10 dígitos, correo, fecha de nacimiento no futura, contraseña). El correo institucional y la cédula son de solo lectura y además se descartan al guardar.

## Limitaciones del prototipo
- La contraseña no se verifica ni se guarda; el acceso rápido y el simulador de rol son de demostración.
- El código de recuperación es fijo (`123456`) y el certificado solo muestra un aviso.
- "Certificados emitidos" del administrador suma 42 históricos de ejemplo.
- Aún no usa base de datos real.
