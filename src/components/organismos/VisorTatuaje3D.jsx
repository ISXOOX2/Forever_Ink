// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • ORGANISMO: visor 3D "Pruébalo en 3D". Muestra un maniquí con el tatuaje elegido (un diseño del
//   catálogo o la imagen del proyecto del cliente) y deja escoger la zona del cuerpo.
// • La parte pesada (three.js) vive en VisorTatuaje3DEscena y se carga con React.lazy solo cuando
//   el cliente abre el visor: el resto del sitio no descarga nada extra.
// • Si el navegador no tiene WebGL, se muestra la imagen del diseño y la lista de zonas.
// • Las funciones de zonas (utils/zonas.js) son puras y están probadas con Vitest.
// ───────────────────────────────────────────────────────────────────────────
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import Cargando from '../atomos/Cargando.jsx';
import { TAMANO_MAX_CM, TAMANO_MIN_CM, ZONAS_CUERPO } from '../../data/estudio.js';
import {
  ladosDisponibles, medidasTatuaje, primeraZonaOficial, vistaDeCamara, zonaOficial,
} from '../../utils/zonas.js';

const Escena = lazy(() => import('./VisorTatuaje3DEscena.jsx'));

const VISTA_GENERAL = { frente: { objetivo: [0, 0.95, 0], camara: [0, 1.15, 3.2] }, espalda: { objetivo: [0, 0.95, 0], camara: [0, 1.15, -3.2] } };

/** ¿El navegador puede dibujar 3D (WebGL)? */
function hayWebGL() {
  try {
    const lienzo = document.createElement('canvas');
    return Boolean(lienzo.getContext('webgl2') || lienzo.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Props:
 *  - imagen: dirección de la imagen del tatuaje (la de un diseño o la que subió el cliente)
 *  - nombre: nombre del tatuaje, para los textos accesibles
 *  - anchoCm, altoCm: medidas reales del diseño (el alto se ajusta en proporción)
 *  - zonaSugerida: texto libre con zonas recomendadas ("Espalda, muslo"); se usa la primera
 *  - zonaInicial, ladoInicial: zona y lado ya elegidos (por ejemplo en el formulario)
 *  - onZonaChange(zona, lado): avisa cada vez que el cliente cambia la zona
 */
export default function VisorTatuaje3D({
  imagen, nombre = 'tu tatuaje', anchoCm = 10, altoCm = 10, zonaSugerida = '', zonaInicial = '', ladoInicial = '', onZonaChange,
}) {
  const [webgl] = useState(hayWebGL);
  const [zona, setZona] = useState(() => zonaOficial(zonaInicial) || primeraZonaOficial(zonaSugerida) || 'Antebrazo');
  const [lado, setLado] = useState(ladoInicial);
  const [ancho, setAncho] = useState(() => Math.min(TAMANO_MAX_CM, Math.max(TAMANO_MIN_CM, Number(anchoCm) || 10)));
  const [giro, setGiro] = useState(0);
  const [quitarFondo, setQuitarFondo] = useState(true);
  const [reinicio, setReinicio] = useState(0);
  const [general, setGeneral] = useState('');

  const lados = ladosDisponibles(zona);
  const ladoEfectivo = lados.length === 0 ? '' : (lados.includes(lado) ? lado : lados[lados.length - 1]);
  const proporcion = (Number(altoCm) || 1) / (Number(anchoCm) || 1);
  const alto = Math.round(ancho * proporcion * 2) / 2;

  const vista = useMemo(
    () => (general ? VISTA_GENERAL[general] : vistaDeCamara(zona, ladoEfectivo)),
    // reinicio fuerza una nueva vista aunque la zona sea la misma
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [zona, ladoEfectivo, general, reinicio],
  );
  const medidas = medidasTatuaje({ anchoCm: ancho, altoCm: alto, zona, lado: ladoEfectivo });

  useEffect(() => { onZonaChange?.(zona, ladoEfectivo); }, [zona, ladoEfectivo]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegirZona = (valor) => { setGeneral(''); setZona(valor); };
  const elegirLado = (valor) => { setGeneral(''); setLado(valor); };

  return (
    <section className="visor-3d" aria-label={`Visor 3D de ${nombre}`}>
      <div
        className="visor-3d-lienzo" role="img"
        aria-label={`Maniquí en 3D con el tatuaje ${nombre} en la zona ${zona}${ladoEfectivo ? ` (${ladoEfectivo.toLowerCase()})` : ''}`}
      >
        {webgl ? (
          <Suspense fallback={<div className="visor-3d-estado"><Cargando /></div>}>
            <Escena
              imagenUrl={imagen} zona={zona} lado={ladoEfectivo} anchoCm={ancho} altoCm={alto}
              giroGrados={giro} quitarFondo={quitarFondo} vista={vista}
            />
          </Suspense>
        ) : (
          <div className="visor-3d-estado">
            <img src={imagen} alt={`Diseño ${nombre}`} className="visor-3d-respaldo" />
            <Alert variant="warning" className="mt-2 mb-0 small">
              Tu navegador no puede mostrar 3D. Igual puedes elegir la zona: <strong>{zona}</strong>.
            </Alert>
          </div>
        )}
      </div>
      <p className="small text-muted mt-2 mb-3">
        Arrastra para girar el maniquí, usa la rueda o pellizca para acercar.
        {medidas.reducido && <> En esta zona el tatuaje se muestra reducido a un máximo de {medidas.maximo} cm.</>}
      </p>

      <div className="row g-3">
        <div className="col-sm-6">
          <Form.Group controlId="visor-zona">
            <Form.Label className="etiqueta-campo">Zona del cuerpo</Form.Label>
            <Form.Select value={zona} onChange={(e) => elegirZona(e.target.value)}>
              {ZONAS_CUERPO.map((z) => <option key={z} value={z}>{z}</option>)}
            </Form.Select>
          </Form.Group>
        </div>
        <div className="col-sm-6">
          <Form.Group controlId="visor-lado">
            <Form.Label className="etiqueta-campo">Lado</Form.Label>
            <Form.Select
              value={ladoEfectivo} onChange={(e) => elegirLado(e.target.value)} disabled={lados.length === 0}
              aria-describedby="visor-lado-ayuda"
            >
              {lados.length === 0 && <option value="">No aplica</option>}
              {lados.map((l) => <option key={l} value={l}>{l}</option>)}
            </Form.Select>
            <Form.Text id="visor-lado-ayuda" muted>{lados.length === 0 ? 'Esta zona es central.' : 'Izquierdo o derecho del cuerpo.'}</Form.Text>
          </Form.Group>
        </div>
        <div className="col-sm-6">
          <Form.Group controlId="visor-tamano">
            <Form.Label className="etiqueta-campo">Tamaño: {ancho} × {alto} cm</Form.Label>
            <Form.Range min={TAMANO_MIN_CM} max={TAMANO_MAX_CM} step={0.5} value={ancho} onChange={(e) => setAncho(Number(e.target.value))} />
          </Form.Group>
        </div>
        <div className="col-sm-6">
          <Form.Group controlId="visor-giro">
            <Form.Label className="etiqueta-campo">Rotación: {giro}°</Form.Label>
            <Form.Range min={-180} max={180} step={5} value={giro} onChange={(e) => setGiro(Number(e.target.value))} />
          </Form.Group>
        </div>
      </div>

      <Form.Check
        id="visor-fondo" type="switch" className="my-2" label="Quitar el fondo blanco de la imagen"
        checked={quitarFondo} onChange={(e) => setQuitarFondo(e.target.checked)}
      />

      <div className="d-flex flex-wrap gap-2 mt-2">
        <Button variant="outline-dark" size="sm" onClick={() => setGeneral('frente')}>Ver de frente</Button>
        <Button variant="outline-dark" size="sm" onClick={() => setGeneral('espalda')}>Ver de espalda</Button>
        <Button variant="outline-dark" size="sm" onClick={() => { setGeneral(''); setReinicio((n) => n + 1); }}>Enfocar la zona</Button>
        <Button
          variant="outline-secondary" size="sm"
          onClick={() => { setGiro(0); setAncho(Math.min(TAMANO_MAX_CM, Math.max(TAMANO_MIN_CM, Number(anchoCm) || 10))); setGeneral(''); setReinicio((n) => n + 1); }}
        >
          Restablecer vista
        </Button>
      </div>
    </section>
  );
}
