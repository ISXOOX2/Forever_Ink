// Pruebas de las funciones puras nuevas: zonas del cuerpo (3D), texto enriquecido seguro y verificación del pago.
import { describe, expect, it } from 'vitest';
import { ZONAS_CUERPO } from '../src/data/estudio.js';
import {
  capitalizarZona, configuracionZona, ladosDisponibles, medidasTatuaje, mismaZona,
  normalizarListaZonas, primeraZonaOficial, vistaDeCamara, zonaOficial,
} from '../src/utils/zonas.js';
import { limpiarHtml, textoPlano } from '../src/utils/htmlSeguro.js';
import { guardarComprobantePago, leerComprobantePago, pagoVerificado } from '../src/services/pagosService.js';

describe('Zonas: "Espalda" y "espalda" son la misma zona', () => {
  it('compara sin importar mayúsculas, tildes ni espacios', () => {
    expect(mismaZona('Espalda', 'espalda')).toBe(true);
    expect(mismaZona(' ESPALDA ALTA ', 'espalda alta')).toBe(true);
    expect(mismaZona('Clavícula', 'clavicula')).toBe(true);
    expect(mismaZona('Espalda alta', 'Espalda baja')).toBe(false);
  });

  it('uniforma una lista escrita a mano y elimina repetidas', () => {
    expect(capitalizarZona('espalda ALTA')).toBe('Espalda alta');
    expect(normalizarListaZonas('espalda,  MUSLO, Espalda')).toBe('Espalda, Muslo');
  });

  it('relaciona un texto libre con la zona oficial', () => {
    expect(zonaOficial('espalda')).toBe('Espalda alta');
    expect(zonaOficial('brazo')).toBe('Brazo (bíceps o tríceps)');
    expect(zonaOficial('nada')).toBe('');
    expect(primeraZonaOficial('Columna, espalda baja, muslo')).toBe('Espalda baja');
  });
});

describe('Maniquí 3D: configuración de zonas', () => {
  it('todas las zonas del estudio tienen configuración 3D y cámara', () => {
    ZONAS_CUERPO.forEach((zona) => {
      const config = configuracionZona(zona, 'Izquierdo');
      expect(config, zona).not.toBeNull();
      expect(config.pos).toHaveLength(3);
      expect(vistaDeCamara(zona, 'Izquierdo').camara).toHaveLength(3);
    });
  });

  it('el lado cambia la pieza del cuerpo (izquierdo o derecho)', () => {
    expect(configuracionZona('Antebrazo', 'Izquierdo').parte).toBe('antebrazoI');
    expect(configuracionZona('Antebrazo', 'Derecho').parte).toBe('antebrazoD');
    expect(configuracionZona('espalda alta').parte).toBe('torso');
  });

  it('las zonas centrales no tienen lado', () => {
    expect(ladosDisponibles('Espalda alta')).toEqual([]);
    expect(ladosDisponibles('Antebrazo')).toEqual(['Izquierdo', 'Derecho']);
    expect(ladosDisponibles('Pecho')).toContain('Centro');
  });

  it('reduce el tatuaje si no cabe en la zona', () => {
    const grande = medidasTatuaje({ anchoCm: 20, altoCm: 20, zona: 'Muñeca' });
    expect(grande.reducido).toBe(true);
    expect(grande.anchoM).toBeCloseTo(0.06);
    const chico = medidasTatuaje({ anchoCm: 5, altoCm: 8, zona: 'Espalda alta' });
    expect(chico.reducido).toBe(false);
    expect(chico.altoM).toBeCloseTo(0.08);
  });
});

describe('Texto enriquecido: limpieza contra XSS', () => {
  it('conserva el formato permitido', () => {
    expect(limpiarHtml('<p>Hola <strong>mundo</strong></p>')).toBe('<p>Hola <strong>mundo</strong></p>');
    expect(limpiarHtml('<ul><li>uno</li></ul>')).toBe('<ul><li>uno</li></ul>');
  });

  it('elimina scripts, atributos de eventos y enlaces peligrosos', () => {
    const sucio = '<p onclick="x()">Hola<script>alert(1)</script><img src=x onerror="alert(2)"></p>';
    const limpio = limpiarHtml(sucio);
    expect(limpio).not.toMatch(/script|onclick|onerror|<img/i);
    expect(limpio).toContain('Hola');
    expect(limpiarHtml('<a href="javascript:alert(1)">clic</a>')).not.toMatch(/javascript/i);
    expect(limpiarHtml('<a href="https://foreverink.cl">sitio</a>')).toContain('rel="noopener noreferrer"');
  });

  it('el texto plano antiguo se convierte en párrafo y se escapa', () => {
    expect(limpiarHtml('Línea <b>sin etiquetas')).not.toContain('<script');
    expect(limpiarHtml('Solo texto')).toBe('<p>Solo texto</p>');
    expect(textoPlano('<p>Hola <strong>mundo</strong></p><ul><li>a</li></ul>')).toBe('Hola mundo a');
  });
});

describe('Verificación del pago', () => {
  it('solo es aprobado si la pasarela dice aprobado === true', () => {
    expect(pagoVerificado({ aprobado: true })).toBe(true);
    expect(pagoVerificado({ aprobado: 'true' })).toBe(false);
    expect(pagoVerificado({ aprobado: false })).toBe(false);
    expect(pagoVerificado(undefined)).toBe(false);
  });

  it('guarda y lee el comprobante de una orden', () => {
    guardarComprobantePago(77, { aprobado: true, referencia: 'PAY-1', monto: 15000 });
    expect(leerComprobantePago(77)).toMatchObject({ aprobado: true, referencia: 'PAY-1', monto: 15000 });
    guardarComprobantePago(77, { aprobado: false, motivo: 'Tarjeta rechazada' }, 15000);
    expect(leerComprobantePago(77)).toMatchObject({ aprobado: false, motivo: 'Tarjeta rechazada', monto: 15000 });
    expect(leerComprobantePago(999)).toBeNull();
  });
});
