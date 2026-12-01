// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • MOLÉCULA: elegir una imagen de dos maneras: una de la galería del sitio (lista desplegable)
//   o subir un archivo propio. La imagen subida se guarda como "data URL" (texto), igual que las
//   fotos de las reseñas y de "Mi proyecto". La validación (JPG, PNG o WEBP, máx. 1 MB) está en
//   utils/validaciones.js y la lectura en utils/imagenes.js.
// ───────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import images from '../../assets/images.js';
import { fuenteImagen, leerImagen } from '../../utils/imagenes.js';

/**
 * Props: id, etiqueta, value (key de images.js o data URL), onChange(valor),
 * opciones ([{ valor, etiqueta }] de la galería), error, opcional.
 */
export default function CampoImagen({ id, etiqueta, value = '', onChange, opciones = [], error = '', opcional = false }) {
  const [errorArchivo, setErrorArchivo] = useState('');
  const subida = value.startsWith('data:');
  const mensaje = error || errorArchivo;

  const subir = async (evento) => {
    const archivo = evento.target.files[0];
    if (!archivo) return;
    const { dataUrl, error: fallo } = await leerImagen(archivo);
    setErrorArchivo(fallo);
    if (fallo) { evento.target.value = ''; return; }
    onChange(dataUrl);
  };

  const elegirDeGaleria = (evento) => {
    setErrorArchivo('');
    onChange(evento.target.value);
  };

  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label className="etiqueta-campo">
        {etiqueta}{opcional && <span className="text-muted fw-normal"> (opcional)</span>}
      </Form.Label>
      <Form.Select value={subida ? '__subida' : value} onChange={elegirDeGaleria} isInvalid={Boolean(mensaje)}>
        {!value && <option value="">Elige una imagen</option>}
        {subida && <option value="__subida" disabled>Imagen subida desde tu equipo</option>}
        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
      </Form.Select>
      <Form.Control
        type="file" accept="image/jpeg,image/png,image/webp" className="mt-2" onChange={subir}
        aria-label={`${etiqueta}: subir un archivo propio`} isInvalid={Boolean(mensaje)}
      />
      {mensaje
        ? <Form.Control.Feedback type="invalid" className="d-block">{mensaje}</Form.Control.Feedback>
        : <Form.Text muted>O sube la tuya: JPG, PNG o WEBP de hasta 1 MB.</Form.Text>}
      {value && (
        <div className="d-flex align-items-center gap-2 mt-2">
          <img src={fuenteImagen(value, images)} alt="Vista previa de la imagen elegida" width="80" height="80" className="miniatura" />
          {subida && (
            <Button type="button" variant="outline-secondary" size="sm" onClick={() => onChange(opciones[0]?.valor ?? '')}>
              Quitar la imagen subida
            </Button>
          )}
        </div>
      )}
    </Form.Group>
  );
}
