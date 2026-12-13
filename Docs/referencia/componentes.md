# Etiquetas, widgets e imágenes

Las etiquetas del árbol son nodos del motor, no elementos HTML. Los nombres se comparan literalmente.

## Etiquetas de texto

`h1`–`h6`, `p` y `label` dibujan texto con tamaños base respectivos de 32, 26, 22, 19, 17, 15, 15 y 14 píxeles. Los encabezados llevan negrita de forma predeterminada. Se pueden cambiar con `font-size`, `font-bold`, `font-italic`, `font-family`, `color`, `text-align`, `valign` y `padding`.

```xml
<label id="estado" text="Guardado"/>
<p>Texto sencillo dentro de la etiqueta.</p>
```

El renderer limpia espacios repetidos y dibuja una sola línea; no implementa HTML enriquecido ni wrapping. Para un texto con formato, crea nodos separados y posiciónalos.

## Botón

`<button text="…"/>` usa un tamaño predeterminado de 120×36 px, centra el texto por defecto y responde a clic, hover y estado activo. El evento de clic se conecta en Python mediante `engine.on(id, "click", función)`.

## Campo de entrada

`<input id="…" value="…" placeholder="…"/>` tiene un tamaño predeterminado de 180×36 px. Al hacer clic recibe el foco; con teclado acepta caracteres imprimibles, Backspace y Enter. `change` se emite al editar; `submit` al pulsar Enter. No hay tipos, validación, selección de texto, portapapeles ni composición IME integrada.

## Progreso

`<progress value="0.6"/>` usa tamaño predeterminado de 180×16 px. El valor es una fracción entre 0 y 1, limitada a ese rango al dibujar. `accent` controla el color de la parte rellenada.

## Slider

`<slider id="volumen" min="0" max="100" value="35"/>` usa tamaño predeterminado de 180×24 px. El ratón ajusta el valor entero dentro del rango; callback Python `change`. `accent` cambia el color del indicador.

## Imagen

```xml
<image id="avatar" src="assets/avatar.png"/>
```

Las rutas relativas se resuelven desde el archivo ZML cargado. GX1 usa `pygame.image.load` y `image-fit: fill|contain|cover`. Fallos de lectura devuelven una imagen vacía sin mensaje visible; confirma ruta, formato y superficie de pantalla. `engine.set_image(id, ruta)` cambia o limpia la fuente de un nodo `image`.

## Canvas

`<canvas id="grafico"/>` crea una región cuyo dibujo adicional se realiza mediante un callback Python `on_canvas`. El callback recibe `(node, target, rect, now)`; `now` es tiempo monotónico. El callback debe dibujar con las APIs de Pygame. No existe un lenguaje de dibujo dentro de ZML.

## Contenedores y nodos de utilidad

`div`, `hstack`, `vstack`, `grid` y `scroll` son nodos contenedores. `scroll` participa en el cálculo de rueda del ratón y contenido, aunque no equivale a overflow de navegador y el renderizado no aplica una ventana de recorte propia de CSS. Los nodos decorativos típicos son `div` sin texto. Consulta [layouts](layouts.md) para reglas de posición.

El motor no aplica estilos semánticos especiales a etiquetas desconocidas: se comportan como nodos genéricos.
