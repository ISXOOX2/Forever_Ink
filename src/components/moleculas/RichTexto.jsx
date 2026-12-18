import { limpiarHtml } from '../../utils/htmlSeguro.js';

/** MOLÉCULA · Muestra texto enriquecido ya limpiado (solo etiquetas permitidas, sin scripts). */
export default function RichTexto({ html, className = 'texto-enriquecido' }) {
  const limpio = limpiarHtml(html);
  if (!limpio) return null;
  // dangerouslySetInnerHTML es seguro aquí porque limpiarHtml() deja solo una lista blanca de etiquetas.
  return <div className={className} dangerouslySetInnerHTML={{ __html: limpio }} />;
}
