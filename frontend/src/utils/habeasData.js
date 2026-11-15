/**
 * Utilidades para el cumplimiento de la Ley 1581 de 2012 (Habeas Data)
 * Protege los datos sensibles de los clientes en vistas públicas.
 */

/**
 * Enmascara un número telefónico mostrando los primeros 3 dígitos y el resto en asteriscos.
 * Ejemplo: 3001234567 -> 300*******
 * @param {string} phone 
 * @returns {string}
 */
export function maskPhoneNumber(phone) {
  if (!phone) return '***';
  const clean = phone.replace(/\D/g, '');
  if (clean.length <= 3) return clean.padEnd(10, '*');
  const visible = clean.slice(0, 3);
  const hiddenCount = Math.max(clean.length - 3, 7);
  return `${visible}${'*'.repeat(hiddenCount)}`;
}

/**
 * Sanitiza el número de teléfono para su uso en enlaces de WhatsApp colombianos (+57).
 * @param {string} phone 
 * @returns {string}
 */
export function formatColombianPhoneForWA(phone) {
  if (!phone) return '';
  const clean = phone.replace(/\D/g, '');
  if (clean.startsWith('57')) {
    return clean;
  }
  return `57${clean}`;
}
