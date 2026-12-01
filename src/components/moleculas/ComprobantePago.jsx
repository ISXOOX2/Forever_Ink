import { Alert } from 'react-bootstrap';
import { formatoCLP } from '../../utils/formato.js';

/**
 * MOLÉCULA · Verificación del pago: muestra si el pago realmente fue aprobado o rechazado, con la
 * referencia, el monto y la fecha. Props: comprobante (de leerComprobantePago) y estadoOrden.
 * Si no hay comprobante (por ejemplo, se abrió desde otro equipo), se informa el estado de la orden.
 */
export default function ComprobantePago({ comprobante, estadoOrden }) {
  const aprobadoEnOrden = estadoOrden === 'Pagada';
  // Si el comprobante y la orden no coinciden, manda la orden (es lo que guardó el sistema).
  const aprobado = aprobadoEnOrden && (comprobante ? comprobante.aprobado : true);
  const fecha = comprobante?.fecha ? new Date(comprobante.fecha).toLocaleString('es-CL') : '';
  return (
    <Alert variant={aprobado ? 'success' : 'danger'} className="d-print-none" role="status" aria-label="Verificación del pago">
      <h2 className="h6 mb-2">Verificación del pago</h2>
      <dl className="row mb-0 small">
        <dt className="col-5 col-sm-3">Estado</dt>
        <dd className="col-7 col-sm-9 fw-bold">{aprobado ? 'Pago aprobado ✓' : 'Pago rechazado ✗'}</dd>
        {comprobante?.referencia && <><dt className="col-5 col-sm-3">Referencia</dt><dd className="col-7 col-sm-9">{comprobante.referencia}</dd></>}
        {comprobante?.monto > 0 && <><dt className="col-5 col-sm-3">Monto</dt><dd className="col-7 col-sm-9">{formatoCLP(comprobante.monto)}</dd></>}
        {fecha && <><dt className="col-5 col-sm-3">Fecha</dt><dd className="col-7 col-sm-9">{fecha}</dd></>}
        {!aprobado && comprobante?.motivo && <><dt className="col-5 col-sm-3">Motivo</dt><dd className="col-7 col-sm-9">{comprobante.motivo}</dd></>}
        {!comprobante && <><dt className="col-5 col-sm-3">Orden</dt><dd className="col-7 col-sm-9">{estadoOrden}</dd></>}
      </dl>
    </Alert>
  );
}
