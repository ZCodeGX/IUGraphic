# Solución de problemas

## `ModuleNotFoundError: No module named 'pygame'`

Instala Pygame en el mismo Python que ejecuta la aplicación: `python -m pip install pygame`. Comprueba con `python -c "import pygame; print(pygame.version.ver)"`. Si usas `.venv`, ejecuta ambas operaciones con `.venv/bin/python`.

## No aparece la ventana o el programa se cierra

Comprueba que se llama a `pygame.init()` y `pygame.display.set_mode()` antes de dibujar. El motor no crea la ventana ni procesa `QUIT` por tu aplicación. Revisa la traza de excepción y el controlador de vídeo del sistema. En servidores sin pantalla prueba `--headless` del ejemplo; ese modo sirve como smoke test, no como interacción visual.

## Error XML al cargar

Valida que ZML tenga una raíz única y todas las etiquetas cerradas; escapa `&` y `<` en atributos/texto. `load()` puede propagar `xml.etree.ElementTree.ParseError`. Añade el archivo por partes para ubicar la estructura mal formada.

## No encuentra el archivo ZSS o una imagen

Usa una ruta relativa al archivo ZML. `<style src="…"/>` solo se procesa como hijo directo de `<zml>`. Las imágenes se buscan desde el directorio del archivo ZML cargado. Verifica mayúsculas/minúsculas y que el archivo exista.

## Un selector o propiedad no tiene efecto

Usa selectores simples de etiqueta, `#id` o `.clase`; el motor no admite `.padre .hijo`, `#a.b`, `*` ni selectores de atributos. Solo las propiedades que se listan en [ZSS](../referencia/zss.md) cambian el render. No confundas similitud de sintaxis con soporte CSS.

## Dimensiones o posiciones inesperadas

Verifica el rectángulo del padre, su padding, el tipo de layout y si `x`/`y` ha sacado el nodo del flujo. Los porcentajes se interpretan únicamente en algunas dimensiones/coordenadas. Un `div` genérico sin geometría puede ocupar la caja que recibe. Define `width`, `height` o una celda explícitamente cuando se requiera.

## Texto cortado o ilegible

El dibujo de texto es de una línea sin wrapping. Aumenta `width`/`height`, reduce `font-size` o divide la frase en varios nodos. Las fuentes del sistema pueden variar entre plataformas; una familia arbitraria se resuelve mediante `pygame.font.SysFont`.

## La imagen no se ve

Comprueba que `src` sea correcto y que Pygame pueda cargar su formato. `get_image` no muestra un error en pantalla al fallar. Prueba abrir el archivo por separado con Pygame y confirma el ajuste `image-fit`.

## El botón no responde

Pasa cada evento a `engine.handle_event(event)`. Los callbacks se registran con el ID exacto y el nombre `click`; los widgets interactivos deben ser `button`, `input` o `slider`. La app sigue siendo responsable de cerrar al recibir `pygame.QUIT`.

## El sitio o laboratorio no carga

En GitHub Pages, selecciona **Settings → Pages → Build and deployment → GitHub Actions** y confirma que el workflow de Pages termine correctamente. El sitio de proyecto se abre en `/repositorio/site/`; la carpeta `Docs/` es la raíz del artefacto publicado. No requiere instalar Python ni iniciar un servidor para los visitantes.

Para una comprobación local opcional, sirve la raíz del repositorio y visita `/Docs/site/`:

```bash
python3 -m http.server 8000
```

En sistemas donde el ejecutable se llama `python`, usa `python -m http.server 8000`. No abras la página con `file://`: el navegador bloquea solicitudes `fetch` a los archivos Markdown. El laboratorio solo interpreta un subconjunto de ZML/ZSS en JavaScript y no ejecuta Python, Pygame ni callbacks. No tiene paridad completa con GX1; una diferencia requiere probar la interfaz en el runtime Python/Pygame.
