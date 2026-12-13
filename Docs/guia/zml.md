# ZML: sintaxis y árbol

ZML es XML interpretado por `xml.etree.ElementTree`. Debe tener un único elemento raíz, normalmente `<zml>`, y las etiquetas deben cerrarse correctamente. Los elementos y atributos distinguen mayúsculas de minúsculas tal como los interpreta XML.

## Estructura básica

```xml
<zml>
  <style src="tema.zss"/>
  <div id="principal" class="tarjeta" preset="superficie">
    <h1 id="titulo" text="Resumen"/>
    <p class="nota" text="Datos de la sesión"/>
  </div>
</zml>
```

- `<style src="archivo.zss"/>` carga reglas externas cuando aparece como hijo directo de la raíz.
- `<preset name="…"
  …/>` o `<presets><preset …/></presets>` define valores iniciales reutilizables. El atributo `name` identifica el preset; los demás atributos se convierten en sus declaraciones.
- Los demás hijos forman el árbol visual. Los atributos `id`, `class`, `preset`, `text`, `value`, `count`, `src`, `min`, `max` y `placeholder` se conservan en el nodo; su efecto depende del tipo de etiqueta y del código que los consulta.

## IDs, clases y atributos geométricos

Las clases se separan por espacios: `class="boton primario"`. ZSS permite reglas individuales por ID (`#guardar`), clase (`.primario`) o etiqueta (`button`); no concatena selectores compuestos.

Los atributos geométricos reconocidos directamente son `x`, `y`, `width`, `height`, `align-self`, `cols`, `rows`, `cell-width`, `cell-height` y `gap`. Cada uno se copia al estilo solo si ninguna regla ya define esa propiedad. La presencia de `x` o `y` hace que el nodo se comporte como absoluto. Para facilitar mantenimiento, se suele declarar la geometría en ZSS y dejar el ZML para estructura e identificadores.

## Texto

Las etiquetas de texto pueden usar `text="…"`. Para otros elementos, el motor también extrae el texto interior y elimina etiquetas internas para el dibujo; no implementa HTML enriquecido. Mantén el texto como atributo escapado o texto XML normal.

```xml
<label id="estado" text="Esperando"/>
<button id="confirmar" text="Aceptar"/>
```

## Presets y estilos externos

```xml
<zml>
  <style src="tema.zss"/>
  <presets>
    <preset name="panel" bg="#ecebe4" bevel="raised"/>
    <preset name="alerta" bg="#7a342d" color="#ffffff"/>
  </presets>
  <div id="caja" preset="panel"/>
</zml>
```

El preset se aplica antes de las reglas coincidentes. En caso de colisión, las reglas ZSS prevalecen; geometría especificada como atributo se añade después solo cuando la propiedad aún no existe. No hay herencia de estilos desde el padre.

## Reglas y límites XML

El comentario `<!-- … -->` es XML normal. Las cadenas de atributos deben escapar `&`, `<` y comillas según XML. El parser falla ante etiquetas sin cerrar, atributos mal formados o más de una raíz. Las declaraciones de estilo en el cuerpo no son `<style>` inline: usa un archivo ZSS.

El motor ignora hojas de estilo `<style>` que no sean hijas directas de `<zml>`, y omite nodos `<style>`/`<presets>` del árbol visual solo en la raíz. No uses HTML como `<script>`, eventos `onclick` o componentes de navegador: no forman parte del modelo.
