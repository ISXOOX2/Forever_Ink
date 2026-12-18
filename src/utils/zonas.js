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

const MITAD_PI = Math.PI / 2;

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
// Unidades en metros. El maniquí mira hacia +z; su lado IZQUIERDO queda en +x.
// Cada zona indica sobre qué pieza del maniquí se proyecta el tatuaje (parte), en qué punto de esa
// pieza (pos, en coordenadas de la pieza), hacia dónde mira la proyección (rot) y desde dónde la
// cámara la enfoca (vista). Las piezas con lado (brazos, piernas) se escriben con el sufijo I o D.

/** Posición de cada pieza del maniquí: centro de la pieza en el espacio del maniquí. */
export const PIEZAS = {
  cabeza: [0, 1.66, 0],
  cuello: [0, 1.52, 0],
  torso: [0, 1.19, 0],
  pelvis: [0, 0.8, 0],
  brazoI: [0.255, 1.27, 0], brazoD: [-0.255, 1.27, 0],
  antebrazoI: [0.27, 0.97, 0], antebrazoD: [-0.27, 0.97, 0],
  manoI: [0.275, 0.76, 0], manoD: [-0.275, 0.76, 0],
  musloI: [0.09, 0.5, 0], musloD: [-0.09, 0.5, 0],
  pantorrillaI: [0.09, 0.155, 0], pantorrillaD: [-0.09, 0.155, 0],
  pieI: [0.09, 0.035, 0.05], pieD: [-0.09, 0.035, 0.05],
};

// Radios de las piezas de torso y pelvis (elipse), para calcular la superficie.
const TORSO = { rx: 0.1955, rz: 0.1275 };

/** Profundidad (z) de la superficie del torso a una distancia x del centro. */
function zTorso(x, margen = 0.008) {
  const k = Math.max(0, 1 - (x / TORSO.rx) ** 2);
  return TORSO.rz * Math.sqrt(k) - margen;
}

/** Direcciones de la proyección. El valor es la rotación [x, y, z] del tatuaje. */
const MIRA = {
  frente: [0, 0, 0],
  espalda: [0, Math.PI, 0],
  izquierda: [0, MITAD_PI, 0],
  derecha: [0, -MITAD_PI, 0],
  arriba: [-MITAD_PI, 0, 0],
};

/**
 * Describe una zona. s = +1 (izquierdo), -1 (derecho) o 0 (centro).
 * Devuelve { parte, pos, rot, vista, y, maxCm, lateral }:
 *  - vista: hacia dónde se coloca la cámara ('frente','espalda','izquierda','derecha','arriba')
 *  - y: altura del punto enfocado; maxCm: tamaño máximo razonable para esa zona
 *  - lateral: true si la zona existe a ambos lados (permite elegir izquierdo o derecho)
 */
function definirZona(zona, s) {
  const lado = s === 0 ? -1 : s; // sin lado elegido en una zona doble, se usa el derecho
  const sufijo = lado > 0 ? 'I' : 'D';
  const lateralX = (valor) => lado * valor;
  const ladoMira = lado > 0 ? 'izquierda' : 'derecha';

  switch (zona) {
    case 'Antebrazo':
      return { parte: `antebrazo${sufijo}`, pos: [0, 0.02, 0.03], rot: MIRA.frente, vista: 'frente', y: 0.97, maxCm: 12, lateral: true };
    case 'Brazo (bíceps o tríceps)':
      return { parte: `brazo${sufijo}`, pos: [0, 0, 0.037], rot: MIRA.frente, vista: 'frente', y: 1.27, maxCm: 12, lateral: true };
    case 'Hombro':
      return { parte: `brazo${sufijo}`, pos: [lateralX(0.037), 0.1, 0], rot: MIRA[ladoMira], vista: ladoMira, y: 1.36, maxCm: 10, lateral: true };
    case 'Muñeca':
      return { parte: `antebrazo${sufijo}`, pos: [0, -0.1, 0.03], rot: MIRA.frente, vista: 'frente', y: 0.87, maxCm: 6, lateral: true };
    case 'Mano':
      return { parte: `mano${sufijo}`, pos: [0, 0.0, 0.025], rot: MIRA.frente, vista: 'frente', y: 0.76, maxCm: 6, lateral: true };
    case 'Dedos':
      return { parte: `mano${sufijo}`, pos: [0, -0.05, 0.025], rot: MIRA.frente, vista: 'frente', y: 0.72, maxCm: 4, lateral: true };
    case 'Clavícula':
      return { parte: 'torso', pos: [s * 0.07, 0.24, zTorso(s * 0.07) - 0.03], rot: MIRA.frente, vista: 'frente', y: 1.42, maxCm: 12, lateral: true };
    case 'Pecho':
      return { parte: 'torso', pos: [s * 0.075, 0.12, zTorso(s * 0.075)], rot: MIRA.frente, vista: 'frente', y: 1.31, maxCm: 16, lateral: true };
    case 'Costillas':
      return { parte: 'torso', pos: [lateralX(0.188), 0.04, 0], rot: MIRA[ladoMira], vista: ladoMira, y: 1.2, maxCm: 16, lateral: true };
    case 'Abdomen':
      return { parte: 'torso', pos: [0, -0.1, zTorso(0)], rot: MIRA.frente, vista: 'frente', y: 1.08, maxCm: 16, lateral: false };
    case 'Espalda alta':
      return { parte: 'torso', pos: [0, 0.16, -zTorso(0)], rot: MIRA.espalda, vista: 'espalda', y: 1.33, maxCm: 20, lateral: false };
    case 'Espalda baja':
      return { parte: 'torso', pos: [0, -0.08, -zTorso(0)], rot: MIRA.espalda, vista: 'espalda', y: 1.1, maxCm: 20, lateral: false };
    case 'Nuca':
      return { parte: 'cuello', pos: [0, 0, -0.043], rot: MIRA.espalda, vista: 'espalda', y: 1.52, maxCm: 6, lateral: false };
    case 'Detrás de la oreja':
      return { parte: 'cabeza', pos: [lateralX(0.108), 0, -0.02], rot: MIRA[ladoMira], vista: ladoMira, y: 1.66, maxCm: 4, lateral: true };
    case 'Cadera':
      return { parte: 'pelvis', pos: [lateralX(0.18), 0, 0], rot: MIRA[ladoMira], vista: ladoMira, y: 0.82, maxCm: 14, lateral: true };
    case 'Muslo':
      return { parte: `muslo${sufijo}`, pos: [0, 0.02, 0.07], rot: MIRA.frente, vista: 'frente', y: 0.5, maxCm: 16, lateral: true };
    case 'Rodilla':
      return { parte: `pantorrilla${sufijo}`, pos: [0, 0.1, 0.05], rot: MIRA.frente, vista: 'frente', y: 0.27, maxCm: 8, lateral: true };
    case 'Pantorrilla':
      return { parte: `pantorrilla${sufijo}`, pos: [0, 0.0, -0.05], rot: MIRA.espalda, vista: 'espalda', y: 0.16, maxCm: 12, lateral: true };
    case 'Tobillo':
      return { parte: `pantorrilla${sufijo}`, pos: [0, -0.11, 0.05], rot: MIRA.frente, vista: 'frente', y: 0.06, maxCm: 6, lateral: true };
    case 'Pie':
      return { parte: `pie${sufijo}`, pos: [0, 0.02, 0.02], rot: MIRA.arriba, vista: 'arriba', y: 0.03, maxCm: 8, lateral: true };
    default:
      return null;
  }
}

/** Convierte el lado elegido ('Izquierdo' | 'Derecho' | 'Centro' | '') en +1, -1 o 0. */
export function signoDeLado(lado) {
  if (lado === 'Izquierdo') return 1;
  if (lado === 'Derecho') return -1;
  return 0;
}

/** Configuración 3D de una zona (acepta texto libre: "espalda" funciona igual que "Espalda alta"). */
export function configuracionZona(zona, lado = '') {
  const oficial = zonaOficial(zona);
  if (!oficial) return null;
  const config = definirZona(oficial, signoDeLado(lado));
  return config ? { zona: oficial, ...config, x: PIEZAS[config.parte][0] } : null;
}

/** Lados que se pueden elegir en una zona: las zonas centrales no tienen lado. */
export function ladosDisponibles(zona) {
  const config = configuracionZona(zona, 'Derecho');
  if (!config) return [];
  if (!config.lateral) return [];
  // Pecho y clavícula admiten también el centro; el resto de las zonas dobles, solo izquierdo o derecho.
  const admiteCentro = config.zona === 'Pecho' || config.zona === 'Clavícula';
  return LADOS_CUERPO.filter((l) => l !== 'Centro' || admiteCentro);
}

/**
 * Tamaño del tatuaje en el maniquí: el ancho elegido (cm) y el alto proporcional, sin pasar
 * del máximo que cabe en la zona. Devuelve metros.
 */
export function medidasTatuaje({ anchoCm, altoCm, zona, lado = '' }) {
  const config = configuracionZona(zona, lado);
  const maximo = config?.maxCm ?? 20;
  const ancho = Math.max(1, Number(anchoCm) || 1);
  const alto = Math.max(1, Number(altoCm) || ancho);
  const factor = Math.min(1, maximo / Math.max(ancho, alto));
  return { anchoM: (ancho * factor) / 100, altoM: (alto * factor) / 100, reducido: factor < 1, maximo };
}

/** Punto de la posición de la cámara y del objetivo para enfocar una zona. */
export function vistaDeCamara(zona, lado = '') {
  const config = configuracionZona(zona, lado);
  if (!config) return { objetivo: [0, 0.95, 0], camara: [0, 1.1, 3.2] };
  const distancia = config.maxCm <= 6 ? 0.7 : config.maxCm <= 12 ? 0.95 : 1.3;
  const x = config.x;
  const direcciones = {
    frente: [0, 0.08, 1],
    espalda: [0, 0.08, -1],
    izquierda: [1, 0.08, 0.2],
    derecha: [-1, 0.08, 0.2],
    arriba: [0, 1, 0.7],
  };
  const d = direcciones[config.vista];
  return {
    objetivo: [x, config.y, 0],
    camara: [x + d[0] * distancia, config.y + d[1] * distancia, d[2] * distancia],
  };
}
