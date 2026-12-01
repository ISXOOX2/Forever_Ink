// Prueba con el cuerpo 3D real: cada zona debe tocar la piel del maniquí.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ZONAS_CUERPO } from '../src/data/estudio.js';
import { colocarTatuaje, geometriaDesdeBinario } from '../src/utils/cuerpo3d.js';

const archivo = readFileSync('public/modelos/cuerpo.bin');
const geometria = geometriaDesdeBinario(archivo.buffer.slice(archivo.byteOffset, archivo.byteOffset + archivo.byteLength));

describe('Cuerpo 3D', () => {
  it('la malla mide 1,75 m y tiene los pies en el suelo', () => {
    const { min, max } = geometria.boundingBox;
    expect(min.y).toBeCloseTo(0, 2);
    expect(max.y).toBeCloseTo(1.75, 2);
  });

  it('todas las zonas, en ambos lados, tocan la piel', () => {
    ZONAS_CUERPO.forEach((zona) => {
      ['Izquierdo', 'Derecho'].forEach((lado) => {
        expect(colocarTatuaje(geometria, zona, lado), `${zona} ${lado}`).not.toBeNull();
      });
    });
  });

  it('el lado derecho es el espejo del izquierdo', () => {
    const izq = colocarTatuaje(geometria, 'Antebrazo', 'Izquierdo');
    const der = colocarTatuaje(geometria, 'Antebrazo', 'Derecho');
    expect(izq.punto[0]).toBeGreaterThan(0.2);
    expect(der.punto[0]).toBeLessThan(-0.2);
  });

  it('las zonas centrales quedan en el centro del cuerpo', () => {
    const espalda = colocarTatuaje(geometria, 'Espalda alta');
    expect(Math.abs(espalda.punto[0])).toBeLessThan(0.02);
    expect(espalda.normal[2]).toBeLessThan(-0.5); // mira hacia atrás
    const pechoCentro = colocarTatuaje(geometria, 'Pecho', 'Centro');
    expect(Math.abs(pechoCentro.punto[0])).toBeLessThan(0.02);
  });
});
