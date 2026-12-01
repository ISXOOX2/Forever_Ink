// Texto enriquecido seguro (XSS).
//
// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • El editor de texto enriquecido produce HTML (negrita, listas, títulos...). Mostrar HTML que viene
//   de afuera es peligroso (XSS: alguien podría pegar <script> o onerror=...). Por eso TODO el HTML
//   pasa por limpiarHtml() antes de guardarse y antes de mostrarse.
// • limpiarHtml() usa una LISTA BLANCA: solo se permiten unas pocas etiquetas y ningún atributo
//   (salvo href en los enlaces, y solo http, https o mailto). Todo lo demás se elimina.
// ───────────────────────────────────────────────────────────────────────────

const ETIQUETAS = new Set(['P', 'BR', 'STRONG', 'EM', 'U', 'UL', 'OL', 'LI', 'H3', 'H4', 'BLOCKQUOTE', 'A']);
const EQUIVALENTES = { B: 'STRONG', I: 'EM', DIV: 'P', H1: 'H3', H2: 'H3', H5: 'H4', H6: 'H4' };
const DESCARTAR_CON_CONTENIDO = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'MATH']);

const escapar = (texto) => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hrefSeguro(valor) {
  const href = String(valor || '').trim();
  return /^(https?:\/\/|mailto:)/i.test(href) ? href : '';
}

function limpiarNodo(nodo) {
  if (nodo.nodeType === 3) return escapar(nodo.nodeValue);
  if (nodo.nodeType !== 1) return '';
  let etiqueta = nodo.tagName.toUpperCase();
  if (DESCARTAR_CON_CONTENIDO.has(etiqueta)) return '';
  etiqueta = EQUIVALENTES[etiqueta] || etiqueta;
  const interior = Array.from(nodo.childNodes).map(limpiarNodo).join('');
  if (!ETIQUETAS.has(etiqueta)) return interior; // etiqueta desconocida: se conserva solo su texto
  const minuscula = etiqueta.toLowerCase();
  if (etiqueta === 'BR') return '<br>';
  if (etiqueta === 'A') {
    const href = hrefSeguro(nodo.getAttribute('href'));
    return href ? `<a href="${escapar(href)}" target="_blank" rel="noopener noreferrer">${interior}</a>` : interior;
  }
  return `<${minuscula}>${interior}</${minuscula}>`;
}

/** ¿El texto parece HTML? Las descripciones antiguas son texto plano. */
const pareceHtml = (texto) => /<\/?[a-z][\s\S]*>/i.test(texto);

/** Devuelve solo HTML permitido. Si el texto es plano, lo convierte en párrafos. */
export function limpiarHtml(entrada) {
  const texto = String(entrada ?? '');
  if (!texto.trim()) return '';
  if (!pareceHtml(texto)) {
    return texto.split(/\n{2,}/).map((parrafo) => `<p>${escapar(parrafo.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  }
  if (typeof DOMParser === 'undefined') return `<p>${escapar(texto.replace(/<[^>]*>/g, ''))}</p>`;
  const doc = new DOMParser().parseFromString(`<body>${texto}</body>`, 'text/html');
  const html = Array.from(doc.body.childNodes).map(limpiarNodo).join('');
  // Texto suelto sin párrafo: se envuelve para que se vea ordenado
  return /^\s*<(p|ul|ol|h3|h4|blockquote)\b/i.test(html) ? html : `<p>${html}</p>`;
}

/** Texto sin etiquetas: sirve para contar caracteres, buscar y mostrar resúmenes. */
export function textoPlano(entrada) {
  const html = limpiarHtml(entrada);
  return html
    .replace(/<br>|<\/p>|<\/li>|<\/h3>|<\/h4>|<\/blockquote>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
