# Layouts y unidades

GX1 calcula rectángulos para todos los nodos antes de dibujarlos. La raíz `zml` ocupa el tamaño pasado a `IUGraphicEngine`. El layout no tiene cálculo de texto intrínseco sofisticado ni reflujo adaptativo como un navegador.

## Flujo y contenedores

- Un contenedor común coloca hijos en flujo vertical. Los contenedores `hstack` y `vstack` organizan hijos horizontal o verticalmente.
- `grid` como etiqueta, `display: grid` o `layout: grid` crea una cuadrícula.
- Los hijos con `position: absolute` (o con `x`/`y`) se retiran del flujo y se posicionan respecto al área interior de su padre.
- El motor usa el tamaño disponible de la caja para nodos de tamaño no especificado; los widgets tienen tamaños por defecto.

```xml
<zml>
  <vstack id="columna">
    <label text="Nombre"/>
    <input id="nombre" placeholder="Tu nombre"/>
    <hstack id="acciones">
      <button id="guardar" text="Guardar"/>
      <button id="cancelar" text="Cancelar"/>
    </hstack>
  </vstack>
</zml>
```

```css
#columna { x: 20px; y: 20px; width: 340px; height: 220px; padding: 12px; gap: 8px; }
#acciones { height: 40px; col-gap: 10px; }
```

## Cuadrículas

Configura `cols` o `rows`; el otro recuento se deriva de la cantidad de hijos si hace falta. `cell-width` y `cell-height` fijan medidas de celda. Si no se indican, se reparten según la caja disponible. `gap` se usa como separación en ambos ejes; `col-gap` y `row-gap` permiten reemplazarla por separado.

```xml
<div id="inventario">
  <div class="ranura"/><div class="ranura"/><div class="ranura"/>
  <div class="ranura"/><div class="ranura"/><div class="ranura"/>
</div>
```

```css
#inventario {
  width: 300px; height: 100px; display: grid; cols: 3; rows: 2;
  cell-width: 96px; cell-height: 46px; gap: 4px;
}
.ranura { bg: #8b8b8b; border: 2px #363636; }
```

## Posición absoluta y alineación

`x`/`y` son relativos a la caja interior del padre (tras `padding`). `left`/`top` se aceptan como alternativas. El valor absoluto se suma al origen de esa caja. Si declaras `x` o `y`, el motor considera el nodo absoluto automáticamente.

`align-self` mueve el rectángulo calculado en su caja asignada. Valores admitidos: `center`, `center-x`, `hcenter`, `right`, `end`, `center-y`, `vcenter`, `bottom`. No hay `justify-content`, alineación de texto mediante `align-self` ni alineación general por contenedor.

## Unidades y padding

`px` es el sufijo documentado y puede omitirse; se parsea como número y se redondea al entero más cercano. No hay `em`, `rem`, `vw`, `vh` ni `calc()`.

`width` y `height` admiten porcentajes del ancho/alto de la caja asignada. `cell-width` y `cell-height` admiten porcentaje del área interior de la cuadrícula. Las coordenadas `x`, `y`, `left`, `top` también admiten porcentajes de la caja correspondiente. Las separaciones aceptan porcentajes calculados sobre el tamaño disponible del eje. `padding` es una excepción: se convierte con un total fijo de 10 000, así que un porcentaje no es relativo al padre y casi siempre dará un valor inesperado; usa números enteros.

```css
#marco { x: 5%; y: 10%; width: 90%; height: 80%; padding: 12px 16px; }
```

Padding acepta 1, 2 o 4 valores numéricos:

- `8` → ocho por cada lado.
- `8 12` → vertical ocho, horizontal doce.
- `8 12 10 14` → arriba, derecha, abajo, izquierda.

El algoritmo tiene límites prácticos: los nodos no absolutos pueden compartir área según su tipo de contenedor; no hay margin, overflow CSS, ajuste de línea ni gestión automática de colisiones. Ajusta cajas y posiciones explícitamente y verifica el resultado en Pygame.
