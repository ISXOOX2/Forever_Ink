// Cuerpo 3D: carga de la malla humana y cálculo de dónde se apoya el tatuaje.
//
// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • El maniquí es una malla de cuerpo humano (MakeHuman, licencia CC0) guardada en un archivo
//   binario compacto: public/modelos/cuerpo.bin (cantidad de vértices y triángulos, luego las
//   posiciones y los índices). Se carga con fetch y se convierte en una BufferGeometry de three.js.
// • Para cada zona del cuerpo se lanza un RAYO desde afuera hacia el cuerpo (Raycaster). El punto
//   donde el rayo toca la piel y la dirección de la superficie en ese punto (la normal) dicen
//   dónde y cómo se proyecta el tatuaje (decal). Así funciona con cualquier malla.
// ───────────────────────────────────────────────────────────────────────────
import {
  BufferAttribute, BufferGeometry, DoubleSide, Euler, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3,
} from 'three';
import { configuracionZona, signoDeLado } from './zonas.js';

/** Convierte el contenido de cuerpo.bin en una geometría con normales suaves. */
export function geometriaDesdeBinario(buffer) {
  const cabecera = new Uint32Array(buffer, 0, 2);
  const [vertices, triangulos] = cabecera;
  const posiciones = new Float32Array(buffer, 8, vertices * 3);
  const indices = new Uint16Array(buffer, 8 + vertices * 12, triangulos * 3);
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(posiciones, 3));
  geometria.setIndex(new BufferAttribute(indices, 1));
  geometria.computeVertexNormals();
  geometria.computeBoundingBox();
  return geometria;
}

export async function cargarCuerpo(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error('No se pudo cargar el maniquí.');
  return geometriaDesdeBinario(await respuesta.arrayBuffer());
}

/**
 * Busca dónde cae el tatuaje de una zona sobre la geometría.
 * Devuelve { punto: [x,y,z], normal: [x,y,z], rotacion: [x,y,z] } o null si el rayo no toca el cuerpo.
 */
export function colocarTatuaje(geometria, zona, lado = '') {
  const config = configuracionZona(zona);
  if (!config) return null;
  // Las zonas dobles se definen para el lado izquierdo (+x); el derecho es su espejo.
  let s = signoDeLado(lado);
  if (config.lateral && s === 0 && !config.admiteCentro) s = -1;
  const espejo = (v) => new Vector3(config.lateral ? v[0] * s : v[0], v[1], v[2]);
  const origen = espejo(config.origen);
  const direccion = espejo(config.dir).normalize();
  const malla = new Mesh(geometria, new MeshBasicMaterial({ side: DoubleSide }));
  const rayo = new Raycaster(origen, direccion);
  const toque = rayo.intersectObject(malla)[0];
  if (!toque) return null;

  const normal = toque.face.normal.clone().normalize();
  const arriba = espejo(config.arriba);
  if (Math.abs(normal.dot(arriba.clone().normalize())) > 0.95) arriba.set(0, 0, 1);
  // La proyección del decal mira en +z local: se orienta ese eje hacia la normal de la piel.
  const m = new Matrix4().lookAt(normal, new Vector3(0, 0, 0), arriba.normalize());
  const rotacion = new Euler().setFromRotationMatrix(m);
  return {
    punto: toque.point.toArray(),
    normal: normal.toArray(),
    rotacion: [rotacion.x, rotacion.y, rotacion.z],
  };
}
