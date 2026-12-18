/**
 * Simulación de una pasarela de pago.
 *
 * El proyecto no tiene backend ni procesa pagos reales (así lo define el ERS). Este servicio
 * imita la respuesta de una pasarela: tarda un momento y responde aprobado o rechazado.
 *
 * Se exporta como OBJETO (y no como función suelta) a propósito: así en las pruebas con
 * Vitest se puede reemplazar su método por un mock (vi.fn()) y simular
 * un pago aprobado o rechazado sin esperar ni depender de nada externo.
 */
export const pagosService = {
  /**
   * @param {{ total: number, resultado?: 'aprobado'|'rechazado' }} datos
   * @returns {Promise<{ aprobado: boolean, referencia?: string, motivo?: string }>}
   */
  procesar({ total = 0, resultado = 'aprobado' } = {}) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const comun = { monto: Number(total) || 0, fecha: new Date().toISOString() };
        if (resultado === 'rechazado') {
          resolve({ ...comun, aprobado: false, motivo: 'La tarjeta fue rechazada por el emisor (simulación).' });
        } else {
          resolve({ ...comun, aprobado: true, referencia: 'PAY-' + Date.now() });
        }
      }, 700);
    });
  },
};

// ── Verificación del pago ─────────────────────────────────────────────────
// • Un pago solo se considera APROBADO si la pasarela respondió aprobado === true (un valor
//   ausente, "true" como texto o cualquier otra cosa cuenta como no aprobado).
// • El comprobante (estado, referencia, monto y fecha) se guarda aparte para mostrarlo en la
//   página de resultado. La fuente de verdad del estado sigue siendo la orden.
const CLAVE_COMPROBANTES = 'fi-comprobantes-pago';

/** ¿La pasarela aprobó realmente el pago? */
export function pagoVerificado(respuesta) {
  return respuesta?.aprobado === true;
}

function leerTodos() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_COMPROBANTES) || '{}') || {};
  } catch {
    return {};
  }
}

/** Guarda el comprobante de un intento de pago de la orden (el último intento reemplaza al anterior). */
export function guardarComprobantePago(ordenId, respuesta, total = 0) {
  try {
    const todos = leerTodos();
    todos[String(ordenId)] = {
      aprobado: pagoVerificado(respuesta),
      referencia: respuesta?.referencia ?? '',
      motivo: respuesta?.motivo ?? '',
      monto: Number(respuesta?.monto ?? total) || 0,
      fecha: respuesta?.fecha ?? new Date().toISOString(),
    };
    localStorage.setItem(CLAVE_COMPROBANTES, JSON.stringify(todos));
  } catch { /* sin almacenamiento: el comprobante es solo informativo */ }
}

/** Comprobante del último intento de pago de una orden, o null si no hay. */
export function leerComprobantePago(ordenId) {
  return leerTodos()[String(ordenId)] ?? null;
}
