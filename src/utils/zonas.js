// Zonas del cuerpo: normalización de texto y configuración del maniquí 3D.
//
// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • "Espalda" y "espalda" son textos DISTINTOS para JavaScript ('Espalda' === 'espalda' es false).
//   MySQL, en cambio, compara sin distinguir mayúsculas. Para que el sistema se comporte igual en
//   todas partes, antes de comparar o guardar una zona se NORMALIZA: sin tildes, en minúsculas y
//   sin espacios sobrantes. Así "Espalda", "espalda" y " ESPALDA " son la misma zona.
// • Este archivo no usa three.js: son funciones puras, fáciles de probar con Vitest.
// ───────────────────────────────────────────────────────────────────────────
import { ZONAS_CUERPO, LADOS_CUERPO } from '../data/estudio.js';
import { normalizarTexto } from './formato.js';

/** Compara dos zonas sin importar mayúsculas, tildes ni espacios. */
export function mismaZona(a, b) {
  return normalizarTexto(a) === normalizarTexto(b);
}

/** "espalda ALTA" -> "Espalda alta": primera letra en mayúscula y el resto en minúscula. */
export function capitalizarZona(texto) {
  const limpio = String(texto || '').trim().replace(/\s+/g, ' ');
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1).toLowerCase();
}

/** Deja una lista de zonas escrita a mano ("espalda,  MUSLO") con formato uniforme: "Espalda, Muslo". */
export function normalizarListaZonas(texto) {
  const vistas = new Set();
  return String(texto || '')
    .split(',')
    .map(capitalizarZona)
    .filter((zona) => {
      if (!zona) return false;
      const clave = normalizarTexto(zona);
      if (vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    })
    .join(', ');
}

/**
 * Busca en la lista oficial de zonas (ZONAS_CUERPO) la que corresponde a un texto libre.
 * "espalda" -> "Espalda alta"; "Brazo" -> "Brazo (bíceps o tríceps)"; "Rodilla" -> "Rodilla".
 * Devuelve '' si no hay coincidencia.
 */
export function zonaOficial(texto) {
  const buscado = normalizarTexto(texto);
  if (!buscado) return '';
  const exacta = ZONAS_CUERPO.find((z) => normalizarTexto(z) === buscado);
  if (exacta) return exacta;
  return ZONAS_CUERPO.find((z) => normalizarTexto(z).startsWith(buscado)) || '';
}

/** Primera zona oficial que aparezca en una lista recomendada ("Espalda, muslo, costillas"). */
export function primeraZonaOficial(lista) {
  const partes = String(lista || '').split(',');
  for (const parte of partes) {
    const zona = zonaOficial(parte);
    if (zona) return zona;
  }
  return '';
}

// ── Preferencia de zona (se comparte entre el visor 3D y el formulario de pago) ──────────
const CLAVE_ZONA = 'fi-zona-elegida';

export function guardarZonaElegida(zona, lado = '') {
  try {
    sessionStorage.setItem(CLAVE_ZONA, JSON.stringify({ zona, lado }));
  } catch { /* sin almacenamiento: no pasa nada */ }
}

export function leerZonaElegida() {
  try {
    const dato = JSON.parse(sessionStorage.getItem(CLAVE_ZONA) || 'null');
    const zona = zonaOficial(dato?.zona);
    if (!zona) return null;
    return { zona, lado: LADOS_CUERPO.includes(dato?.lado) ? dato.lado : '' };
  } catch {
    return null;
  }
}

// ── Maniquí 3D ───────────────────────────────────────────────────────────────────────────
// Unidades en metros: el maniquí mide 1,75 m, tiene los pies en y = 0 y mira hacia +z. Su lado
// IZQUIERDO queda en +x (el derecho es el espejo). Cada zona se define con un RAYO: desde dónde
// sale (origen), hacia dónde va (dir) y hacia dónde queda "arriba" el tatuaje (arriba). El punto
// donde el rayo toca la piel es donde se coloca el tatuaje (ver utils/cuerpo3d.js).
// Las zonas dobles (brazos, piernas...) se escriben para el lado izquierdo; el derecho se espeja.

const ZONAS_3D = {
  'Antebrazo': { origen: [0.41, 1.14, 2], dir: [0, 0, -1], arriba: [-0.6, 0.6, -0.5], maxCm: 12, lateral: true },
  'Brazo (bíceps o tríceps)': { origen: [0.285, 1.28, 2], dir: [0, 0, -1], arriba: [-0.4, 0.85, -0.3], maxCm: 12, lateral: true },
  'Hombro': { origen: [1, 1.42, -0.115], dir: [-1, 0, 0], arriba: [0, 1, 0], maxCm: 10, lateral: true },
  'Muñeca': { origen: [0.475, 1.08, 2], dir: [0, 0, -1], arriba: [-0.6, 0.6, -0.5], maxCm: 6, lateral: true },
  'Mano': { origen: [0.54, 1.0, 2], dir: [0, 0, -1], arriba: [-0.4, 0.9, -0.1], maxCm: 6, lateral: true },
  'Dedos': { origen: [0.555, 0.95, 2], dir: [0, 0, -1], arriba: [-0.4, 0.9, -0.1], maxCm: 4, lateral: true },
  'Clavícula': { origen: [0.08, 1.45, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 12, lateral: true, admiteCentro: true },
  'Pecho': { origen: [0.08, 1.33, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 16, lateral: true, admiteCentro: true },
  'Costillas': { origen: [0.22, 1.2, -0.115], dir: [-1, 0, 0], arriba: [0, 1, 0], maxCm: 16, lateral: true },
  'Abdomen': { origen: [0, 1.12, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 16, lateral: false },
  'Espalda alta': { origen: [0, 1.35, -2], dir: [0, 0, 1], arriba: [0, 1, 0], maxCm: 20, lateral: false },
  'Espalda baja': { origen: [0, 1.15, -2], dir: [0, 0, 1], arriba: [0, 1, 0], maxCm: 20, lateral: false },
  'Nuca': { origen: [0, 1.57, -2], dir: [0, 0, 1], arriba: [0, 1, 0], maxCm: 6, lateral: false },
  'Detrás de la oreja': { origen: [1, 1.66, -0.1], dir: [-1, 0, 0], arriba: [0, 1, 0], maxCm: 4, lateral: true },
  'Cadera': { origen: [0.35, 0.98, -0.115], dir: [-1, 0, 0], arriba: [0, 1, 0], maxCm: 14, lateral: true },
  'Muslo': { origen: [0.1, 0.75, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 16, lateral: true },
  'Rodilla': { origen: [0.14, 0.5, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 8, lateral: true },
  'Pantorrilla': { origen: [0.2, 0.3, -2], dir: [0, 0, 1], arriba: [0, 1, 0], maxCm: 12, lateral: true },
  'Tobillo': { origen: [0.22, 0.1, 2], dir: [0, 0, -1], arriba: [0, 1, 0], maxCm: 6, lateral: true },
  'Pie': { origen: [0.23, 0.4, 0.6], dir: [0, -0.45, -0.89], arriba: [0, 0, 1], maxCm: 8, lateral: true },
};

/** Convierte el lado elegido ('Izquierdo' | 'Derecho' | 'Centro' | '') en +1, -1 o 0. */
export function signoDeLado(lado) {
  if (lado === 'Izquierdo') return 1;
  if (lado === 'Derecho') return -1;
  return 0;
}

/**
 * Configuración 3D de una zona (acepta texto libre: "espalda" funciona igual que "Espalda alta").
 * Devuelve { zona, origen, dir, arriba, maxCm, lateral, admiteCentro } o null si no existe.
 */
export function configuracionZona(zona) {
  const oficial = zonaOficial(zona);
  const config = oficial ? ZONAS_3D[oficial] : null;
  return config ? { zona: oficial, admiteCentro: false, ...config } : null;
}

/** Lados que se pueden elegir en una zona: las zonas centrales no tienen lado. */
export function ladosDisponibles(zona) {
  const config = configuracionZona(zona);
  if (!config || !config.lateral) return [];
  return LADOS_CUERPO.filter((l) => l !== 'Centro' || config.admiteCentro);
}

/**
 * Tamaño del tatuaje en el maniquí: el ancho elegido (cm) y el alto proporcional, sin pasar
 * del máximo que cabe en la zona. Devuelve metros.
 */
export function medidasTatuaje({ anchoCm, altoCm, zona }) {
  const config = configuracionZona(zona);
  const maximo = config?.maxCm ?? 20;
  const ancho = Math.max(1, Number(anchoCm) || 1);
  const alto = Math.max(1, Number(altoCm) || ancho);
  const factor = Math.min(1, maximo / Math.max(ancho, alto));
  return { anchoM: (ancho * factor) / 100, altoM: (alto * factor) / 100, reducido: factor < 1, maximo };
}
