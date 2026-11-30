// Fecha de hoy en hora local, formato YYYY-MM-DD.
// (toISOString usa UTC y puede adelantar o atrasar el día según la hora.)
export function getTodayISO(now = new Date()) {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}
