// ── PARA EXPLICAR (defensa) ───────────────────────────────────────────────
// • MOLÉCULA: editor de texto enriquecido hecho sin librerías externas. Un <div contentEditable>
//   con una barra de botones (negrita, cursiva, subrayado, título, lista, enlace).
// • Cada vez que el usuario escribe, el HTML se limpia con limpiarHtml() (lista blanca) y se
//   entrega por onChange. Es la misma limpieza que se hace al mostrarlo: doble protección contra XSS.
// ───────────────────────────────────────────────────────────────────────────
import { useEffect, useRef } from 'react';
import { Button, ButtonGroup, Form } from 'react-bootstrap';
import { limpiarHtml, textoPlano } from '../../utils/htmlSeguro.js';

const BOTONES = [
  { etiqueta: 'Negrita', texto: 'B', comando: 'bold', clase: 'fw-bold' },
  { etiqueta: 'Cursiva', texto: 'I', comando: 'italic', clase: 'fst-italic' },
  { etiqueta: 'Subrayado', texto: 'U', comando: 'underline', clase: 'text-decoration-underline' },
  { etiqueta: 'Título', texto: 'T', comando: 'formatBlock', valor: 'h3' },
  { etiqueta: 'Párrafo', texto: '¶', comando: 'formatBlock', valor: 'p' },
  { etiqueta: 'Lista con viñetas', texto: '• Lista', comando: 'insertUnorderedList' },
  { etiqueta: 'Lista numerada', texto: '1. Lista', comando: 'insertOrderedList' },
];

/**
 * Props: id, etiqueta, value (HTML), onChange(html), maxCaracteres (del texto, sin etiquetas),
 * error (texto), opcional.
 */
export default function EditorTexto({ id, etiqueta, value = '', onChange, onBlur, maxCaracteres = 1000, error = '', opcional = false }) {
  const area = useRef(null);
  const ultimo = useRef(null);

  // Solo se vuelve a escribir en el área cuando el valor cambió desde afuera (no mientras se tipea).
  useEffect(() => {
    if (!area.current || ultimo.current === value) return;
    area.current.innerHTML = limpiarHtml(value);
    ultimo.current = value;
  }, [value]);

  const emitir = () => {
    const html = limpiarHtml(area.current.innerHTML);
    ultimo.current = html;
    onChange?.(html);
  };

  const aplicar = (boton) => {
    area.current.focus();
    document.execCommand(boton.comando, false, boton.valor);
    emitir();
  };

  const enlace = () => {
    const direccion = window.prompt('Dirección del enlace (https://…)');
    if (!direccion) return;
    area.current.focus();
    document.execCommand('createLink', false, direccion);
    emitir();
  };

  // Al pegar se inserta solo texto plano: así no entra HTML ajeno al editor.
  const pegar = (evento) => {
    evento.preventDefault();
    const texto = evento.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, texto);
  };

  const usados = textoPlano(value).length;

  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label className="etiqueta-campo">
        {etiqueta}{opcional && <span className="text-muted fw-normal"> (opcional)</span>}
      </Form.Label>
      <div className={`editor-texto${error ? ' is-invalid' : ''}`}>
        <ButtonGroup size="sm" className="editor-texto-barra flex-wrap" role="toolbar" aria-label={`Formato de ${etiqueta.toLowerCase()}`}>
          {BOTONES.map((b) => (
            <Button
              key={b.etiqueta} type="button" variant="outline-dark" className={b.clase} title={b.etiqueta} aria-label={b.etiqueta}
              onMouseDown={(e) => e.preventDefault()} onClick={() => aplicar(b)}
            >
              {b.texto}
            </Button>
          ))}
          <Button type="button" variant="outline-dark" title="Enlace" aria-label="Enlace" onMouseDown={(e) => e.preventDefault()} onClick={enlace}>
            Enlace
          </Button>
        </ButtonGroup>
        <div
          id={id} ref={area} className="editor-texto-area texto-enriquecido form-control" contentEditable suppressContentEditableWarning
          role="textbox" aria-multiline="true" aria-label={etiqueta} onInput={emitir} onBlur={onBlur} onPaste={pegar}
        />
      </div>
      {error
        ? <div className="invalid-feedback d-block">{error}</div>
        : <Form.Text muted>{usados}/{maxCaracteres} caracteres</Form.Text>}
    </Form.Group>
  );
}
