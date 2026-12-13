# Instalación, ejecución y primera pantalla

## Requisitos

- Python 3.10 o posterior: el módulo usa anotaciones de tipos modernas, `str | None` y el comportamiento estándar de XML.
- Pygame instalado en el mismo intérprete que ejecutará la aplicación.
- Un entorno con pantalla compatible para abrir la ventana. El ejemplo aprobado también permite una comprobación headless con SDL.

No hay un manifiesto de dependencias en este proyecto; instala Pygame en el entorno de tu elección si aún no está disponible:

```bash
python -m pip install pygame
```

## Ejecutar el ejemplo aprobado

Desde la raíz del repositorio:

```bash
python examples/minecraft_inventory/demo.py
```

Si existe el entorno local del proyecto, también puedes usar:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py
```

Pulsa `Esc` o cierra la ventana para salir. Para validar la carga y el dibujo sin una ventana visible:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py --headless
```

La opción `--headless` configura los controladores de vídeo y audio SDL como `dummy`, crea la superficie y dibuja tres fotogramas.

## Crear una primera pantalla

Guarda estos archivos juntos, por ejemplo, en `mi_app/`. El archivo Python crea la ventana y conecta el motor con el bucle de Pygame.

`pantalla.zml`:

```xml
<zml>
  <style src="pantalla.zss"/>
  <div id="panel">
    <h1 id="titulo" text="Hola, IUGraphic"/>
    <button id="saludo" text="Listo"/>
  </div>
</zml>
```

`pantalla.zss`:

```css
zml { width: 480px; height: 300px; bg: #20283a; }
#panel {
  x: 24px; y: 24px; width: 432px; height: 252px;
  bg: #f0eee7; padding: 18px; position: absolute;
}
#titulo { color: #233047; font-size: 26px; }
#saludo {
  width: 150px; height: 42px; bg: #147d78; color: #ffffff;
  border: 2px #0e5552; bevel: raised;
}
```

`app.py`:

```python
from pathlib import Path
import pygame
from iugraphic import IUGraphicEngine

pygame.init()
screen = pygame.display.set_mode((480, 300))
pygame.display.set_caption("Primera pantalla")
engine = IUGraphicEngine(480, 300)
engine.load_file(Path(__file__).with_name("pantalla.zml"))

running = True
clock = pygame.time.Clock()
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

Pon `iugraphic.py` en el directorio importable de tu proyecto o instala el módulo según la estructura que uses. En este repositorio el ejemplo añade la raíz del repositorio a `sys.path` para importar el archivo directamente.

## Organización y ruta base

`load_file()` resuelve el `src` de `<style>` con respecto al directorio del ZML. En cambio, `load(zml_text, base_dir=...)` permite proporcionar ese directorio explícitamente. Para recursos de imagen, el motor usa el directorio del último archivo cargado; usa rutas relativas al ZML para que el proyecto sea portable.

Para obtener detalles de estructura, consulta [ZML](zml.md) y [ZSS](../referencia/zss.md).
