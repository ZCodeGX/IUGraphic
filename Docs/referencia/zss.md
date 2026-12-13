# ZSS: parser, selectores y propiedades

ZSS es un formato de reglas propio inspirado en CSS. `parse_zss(source)` extrae variables, animaciones y bloques simples con expresiones regulares. No es un parser CSS completo: evita sintaxis anidada, llaves dentro de valores y declaraciones complejas.

## Reglas y cascada

```css
zml { width: 480px; height: 300px; bg: #20283a; }
.tarjeta { bg: #efeee8; }
#principal { x: 20px; y: 18px; width: 440px; height: 264px; }
button:hover { bg: #1c8b82; }
```

Selectores admitidos: etiqueta, `#id`, `.clase`, y los sufijos `:hover`, `:active`, `:focus`. Se puede enumerar selectores separados por coma; cada uno recibe la misma regla. La coincidencia es simple: no hay combinadores, espacios de descendiente, atributos, universal `*` ni pseudoclases adicionales.

Especificidad interna: etiqueta (1), clase (2), ID (3), con un punto extra si hay pseudoclase. Las reglas se ordenan por esa puntuación antes de combinarse; a igual puntuación conserva el orden de entrada. Las reglas aplicables sustituyen la misma propiedad en las anteriores. No existe herencia general.

El estilo base añade tamaño y negrita por defecto a las etiquetas de texto, y centrado a botones. Orden general: base → preset → reglas → atributos geométricos si falta la propiedad.

## Variables

```css
$tinta: #243047;
$borde: 2px #41516a;
.texto { color: $tinta; }
.marco { border: $borde; }
```

Las variables se sustituyen textualmente en declaraciones. Se recogen por coincidencia regex antes del análisis de reglas; no hay alcance, fallback, evaluación ni variables de entorno. Define una variable por declaración con `;`.

## Animaciones

```css
@anim pulso {
  0% { scale: 1; color: #ffffff; }
  100% { scale: 1.08; color: #39b7ac; }
}
#insignia { anim: pulso 1.2s infinite; }
```

El motor interpola únicamente `scale` y `color` cuando ambas claves existen en los dos fotogramas vecinos. La duración se expresa en segundos; modo `infinite` o `loop` repite, cualquier otro valor se ejecuta una vez. No hay easing, retraso ni animación general de propiedades. El parser de animaciones es deliberadamente limitado y no admite reglas anidadas arbitrarias.

## Propiedades que GX1 consulta

| Grupo | Propiedades | Valores / comportamiento |
|---|---|---|
| Geometría | `x`, `y`, `left`, `top`, `width`, `height` | Coordenadas enteras o porcentajes según la propiedad; `left`/`top` son alternativas a `x`/`y` para posición absoluta. `width`/`height` porcentuales se calculan respecto a la caja asignada. |
| Posición | `position` | `absolute` separa el nodo del flujo. Otro valor se comporta como flujo. |
| Contenedores | `display`, `layout`, `cols`, `rows`, `cell-width`, `cell-height`, `gap`, `col-gap`, `row-gap` | `display: grid` o `layout: grid` activa cuadrícula; `cols`/`rows` dimensionan celdas. `cell-width`/`cell-height` también aceptan porcentaje de la caja interior. `gap` sirve como valor por defecto para ambos ejes. |
| Alineación | `align-self` | `center`, `center-x`, `hcenter`, `right`, `end`, `center-y`, `vcenter`, `bottom`. Aplica al nodo respecto a su caja asignada. |
| Espaciado | `padding` | Uno, dos o cuatro enteros: todos; vertical/horizontal; o arriba/derecha/abajo/izquierda. No acepta `auto`. |
| Color y bordes | `bg`, `color`, `border`, `border-top`, `border-bottom`, `border-left`, `border-right`, `bevel` | Hex `#RGB`, `#RRGGBB`, `#RRGGBBAA`. Bordes `ancho color`; bisel `raised` o `sunken`. |
| Texto | `font-size`, `font-family`, `font-bold`, `font-italic`, `text-align`, `valign` | Alineación horizontal `left`/`center`/`right`; vertical `top`/`middle`/`bottom`. La familia se resuelve con fuentes del sistema o archivo local `.ttf`/`.otf`. |
| Imagen | `image-fit` | `fill` (predeterminado), `contain` o `cover`. |
| Widgets | `accent` | Color del progreso y del control deslizante. |
| Animación | `anim` | `nombre duración [infinite|loop|once]`; fotogramas solo interpolan `scale` y `color`. |

El motor no valida nombres de propiedad: una propiedad desconocida puede almacenarse, pero no tiene efecto. Esto no significa que se comporte como CSS. `font-weight`, `margin`, `border-radius`, `box-shadow`, `opacity`, `z-index`, `transform`, `flex`, `grid-template-columns`, `transition` y `@media` no están implementados.

## Colores, medidas y errores

El parser de colores reconoce hexadecimal de 3, 6 u 8 dígitos. Otros formatos producen el color gris claro de reserva del motor. Las medidas se redondean a enteros. `gap` se interpreta respecto a la mayor dimensión interior; `col-gap` y `row-gap`, respecto a su dimensión correspondiente. `padding` usa una conversión distinta: los porcentajes se calculan respecto a un total fijo de 10 000, no respecto al padre. Usa valores numéricos sin `%` para padding. Una declaración sin `:` se ignora; no hay diagnóstico para propiedades sin uso. Revisa la ortografía y prueba visualmente.
