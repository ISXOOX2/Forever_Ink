// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
import { fuenteImagen } from '../../utils/imagenes.js';
// • Es un COMPONENTE: una función que devuelve JSX (HTML dentro de JavaScript).
// • Recibe PROPS (producto, onAgregar): datos que le pasa el padre. Es de solo lectura.
// • No guarda estado: solo dibuja. Cuando el cliente hace clic, llama a onAgregar y el padre decide.
// • Renderizado condicional: `{oferta && ...}` muestra el cartel y el precio tachado solo si hay oferta.
// • Atomic Design: es una MOLÉCULA hecha con átomos (imagen, textos y el átomo <Boton>).
// ───────────────────────────────────────────────────────────────────────────
import { Link } from 'react-router-dom';
import { Card } from 'react-bootstrap';
import Boton from '../atomos/Boton.jsx';
import { estaEnOferta, precioFinal, textoTamano } from '../../services/productosService.js';
import { formatoCLP } from '../../utils/formato.js';
import images from '../../assets/images.js';

/**
 * Tarjeta de un diseño. Recibe todo por props (producto y la función onAgregar), por eso
 * es un componente de presentación fácil de probar: no conoce el carrito ni la sesión.
 */
export default function TarjetaProducto({ producto, nombreCategoria = '', onAgregar }) {
  const oferta = estaEnOferta(producto);

  return (
    <Card className="tarjeta-producto h-100">
      <div className="marco-imagen position-relative">
        <Link to={`/productos/${producto.id}`}>
          <Card.Img variant="top" src={fuenteImagen(producto.imagen, images)} alt={`Diseño ${producto.nombre}`} />
        </Link>
        {oferta && <span className="badge insignia-oferta">Oferta</span>}
      </div>
      <Card.Body className="d-flex flex-column">
        {nombreCategoria && <small className="text-muted text-uppercase">{nombreCategoria}</small>}
        <Card.Title as="h3" className="h6 mb-1">
          <Link to={`/productos/${producto.id}`} className="text-dark text-decoration-none">
            {producto.nombre}
          </Link>
        </Card.Title>
        <small className="text-muted mb-2">{textoTamano(producto)} · {producto.duracionHoras} h</small>

        <div className="mb-2">
          <span className="precio">{formatoCLP(precioFinal(producto))}</span>
          {oferta && <span className="precio-tachado ms-2">{formatoCLP(producto.precio)}</span>}
        </div>

        <Boton
          etiqueta="Añadir a mi reserva"
          className="mt-auto"
          onClick={() => onAgregar && onAgregar(producto)}
        />
      </Card.Body>
    </Card>
  );
}
