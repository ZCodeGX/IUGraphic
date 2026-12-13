# Introducción: qué es IUGraphic

IUGraphic GX1 es un motor compacto de interfaz para aplicaciones Python con Pygame. La estructura de los elementos se declara en **ZML** (un documento XML sencillo) y su presentación en **ZSS** (reglas de estilo propias). El módulo `iugraphic.py` contiene el parser, el árbol de nodos, el layout, el dibujo y la entrada de usuario.

## Arquitectura

1. `IUGraphicEngine(width, height)` crea el motor con el tamaño lógico de pantalla.
2. `load_file(ruta)` lee el ZML, resuelve los archivos ZSS indicados por `<style src="…"/>`, registra presets y construye el árbol.
3. `resolve_styles()` combina estilos base de etiquetas, preset, reglas coincidentes y ciertos atributos de geometría.
4. `layout()` calcula rectángulos y posiciones.
5. En cada iteración, la aplicación envía eventos a `handle_event(event)`, invoca `draw(surface)` y actualiza la ventana Pygame.

El motor no crea la ventana ni administra el bucle de la aplicación: eso corresponde al código que lo integra. Las imágenes se leen desde archivos locales y Pygame las pinta.

## Qué incluye GX1

- Árbol de nodos ZML y reglas ZSS por etiqueta, `#id`, `.clase` y pseudoclases de interacción.
- Layout básico de flujo, `hstack`, `vstack`, cuadrícula y elementos absolutos.
- Texto, botones, campos de entrada, barras de progreso, controles deslizantes, imágenes y canvas con callback de dibujo.
- Colores hexadecimales, fondos, bordes, biseles, alineación y propiedades de fuente.
- Variables `$nombre`, presets, y animaciones limitadas a `scale` y `color`.
- API para actualizar texto, valores, contadores e imágenes, además de eventos y recarga por cambios de archivos.

## Límites importantes

ZSS **no es CSS**. Los selectores coinciden con un único tipo, ID o clase. No hay cascada de navegador, herencia general, flexbox, modelo de caja CSS, fuentes web, media queries, pseudo-elementos, sombras CSS ni transiciones. Las propiedades que no consulta el renderizador no producen efectos.

Las unidades numéricas se convierten a píxeles enteros; los porcentajes se usan únicamente en las dimensiones y coordenadas donde el motor los interpreta. No hay escalado automático de ventana ni diseño adaptable integrado.

El laboratorio de `Docs/site/` es una simulación compatible con un subconjunto deliberado. No ejecuta Python, Pygame, los callbacks ni el renderizado original, y sus resultados no sustituyen una prueba de la aplicación real.

## Términos

- **Nodo**: elemento del árbol generado a partir de una etiqueta ZML.
- **Regla**: selector y conjunto de declaraciones ZSS.
- **Flujo**: colocación secuencial de hijos según el tipo de contenedor.
- **Superficie**: imagen de Pygame que recibe `engine.draw`.

Continúa con [instalación y primera pantalla](instalacion.md), o consulta la [referencia ZML](zml.md).
