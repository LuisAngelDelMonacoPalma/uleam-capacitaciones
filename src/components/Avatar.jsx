// Círculo con la inicial del usuario (reemplaza a las imágenes externas del prototipo original)
export default function Avatar({ name = '', className = 'w-8 h-8 text-xs' }) {
  const initial = name.trim().charAt(0).toUpperCase() || 'U';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full bg-uleam-red text-white font-bold shrink-0 ${className}`}
    >
      {initial}
    </span>
  );
}
