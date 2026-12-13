# API del motor, eventos y callbacks

El módulo exporta `IUGraphicEngine`. Requiere que Pygame esté instalado y proporciona un adaptador de interfaz; tu aplicación es responsable de la ventana y el bucle principal.

## Construcción y carga

```python
from pathlib import Path
from iugraphic import IUGraphicEngine

engine = IUGraphicEngine(640, 480)
engine.load_file(Path("ui/pantalla.zml"))
```

- `IUGraphicEngine(width, height)`: tamaño lógico del motor.
- `load_file(path)`: lee ZML y sigue archivos ZSS externos; registra la ruta y sus marcas de modificación.
- `load(zml_text, base_dir=None)`: carga una cadena ZML; `base_dir` es la carpeta base para estilos relativos. La excepción de parseo XML puede propagarse ante ZML mal formado.
- `reload_if_changed() -> bool`: recarga el archivo raíz cuando cambió el ZML o uno de los ZSS observados; devuelve si recargó.
- `draw(screen)`: dibuja el árbol en un `pygame.Surface`.
- `handle_event(event)`: procesa el evento Pygame y puede cambiar estado de widgets o ejecutar callbacks.
- `find_by_id(node_id)`: devuelve el nodo o `None`.
- `resolve_styles(node=None)` y `layout(node=None, box=None)`: operaciones internas/públicas para recalcular estilos o geometría; se invocan durante la carga.

El constructor no llama a `pygame.init()` ni a `pygame.display.set_mode()`.

## Actualizaciones por ID

- `set_text(node_id, text)`: cambia `attrs["text"]` y el contenido de texto del nodo y lo invalida para el próximo dibujo.
- `set_value(node_id, value)`: asigna `str(value)` al valor del nodo.
- `set_count(node_id, count)`: cambia el contador visual de cualquier nodo; `None` lo limpia.
- `set_image(node_id, src)`: para nodos `image`, cambia `src`; `None` o cadena vacía elimina el atributo.

Estos métodos no verifican que el nodo sea del tipo esperado (salvo `set_image`). Normalmente la UI debería actualizarse en el siguiente `draw`.

## Eventos soportados

`handle_event` reconoce `MOUSEMOTION`, `MOUSEWHEEL`, clic izquierdo abajo/arriba y `KEYDOWN` para un campo enfocado. Los botones responden a `click`. El slider emite `change` al arrastrar. El input emite `change` al insertar o borrar y `submit` con Enter. Los estados de estilo `:hover`, `:active` y `:focus` se recalculan en los nodos interactivos.

Registra funciones con `(node)` como argumento:

```python
def guardar(node):
    print("Clic:", node.id)

def texto_cambio(node):
    print("Valor:", node.value)

engine.on("guardar", "click", guardar)
engine.on("nombre", "change", texto_cambio)
engine.on("nombre", "submit", lambda node: print("Enviado", node.value))
```

`engine.on(node_id, event_name, fn)` guarda una función por pareja ID/evento. Los nombres se comparan con `click`, `change` y `submit`; usa esos nombres. No se llama automáticamente a `prevent_default` porque no hay modelo de navegador.

### Canvas

```python
def dibujar_grafico(node, target, rect, now):
    import pygame
    pygame.draw.line(target, (20, 120, 110), rect.topleft, rect.bottomright, 2)

engine.on_canvas("grafico", dibujar_grafico)
```

`on_canvas(node_id, fn)` registra un callback de dibujo que se invoca desde `draw` con `(node, target, node.rect, now)`. El callback se ejecuta cada fotograma en el contexto de render Pygame.

## Bucle completo de referencia

```python
import pygame
from iugraphic import IUGraphicEngine

pygame.init()
screen = pygame.display.set_mode((480, 300))
engine = IUGraphicEngine(480, 300)
engine.load_file("pantalla.zml")
engine.on("saludo", "click", lambda node: engine.set_text("titulo", "¡Hecho!"))
clock = pygame.time.Clock()
running = True
while running:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            running = False
        engine.handle_event(event)
    engine.draw(screen)
    pygame.display.flip()
    clock.tick(60)
pygame.quit()
```

El ejemplo [Minecraft inventory](../tutoriales/inventario.md) enseña la integración real del proyecto.
