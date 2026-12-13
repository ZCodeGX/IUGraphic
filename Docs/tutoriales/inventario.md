# Tutorial: inventario de Minecraft

El ejemplo aprobado en `examples/minecraft_inventory/` recrea una pantalla de inventario de estilo Minecraft. La estructura y todos los elementos gráficos se describen con ZML/ZSS; Python solo configura Pygame, carga la pantalla, reenvía eventos y dibuja.

## Archivos

- `inventory.zml`: barra de título, panel, cuatro ranuras de armadura, personaje construido con rectángulos, zona de fabricación, flecha, salida, papelera, inventario 9×3 y barra rápida.
- `inventory.zss`: tamaños, colores, posiciones absolutas, cuadrículas, bordes y biseles.
- `demo.py`: ventana de 600×566, título, carga de `inventory.zml` y bucle de Pygame a 60 FPS. Cierra con `Esc` o con el evento `QUIT`.
- `README.md`: instrucciones del ejemplo, incluyendo el modo headless.

## Ejecutar

Desde la raíz del repositorio:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py
```

Sin `.venv`, usa `python` si Pygame está instalado ahí. Para una prueba de humo:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py --headless
```

## Cómo está construido

El ZML organiza regiones identificables con `id` y grupos repetidos con clases, por ejemplo `.slot`, `.piece` e `.inventory-slot`. El archivo carga el estilo externo desde la raíz:

```xml
<zml>
  <style src="inventory.zss"/>
  <div id="panel">
    <div id="inventory-grid" class="grid">
      <div class="slot inventory-slot"/>
      <!-- más ranuras -->
    </div>
  </div>
</zml>
```

La cuadrícula principal declara `cols: 9`, `rows: 3`, celdas de 61 px y `position: absolute`. Las ranuras comparten el estilo `.slot`, con fondo gris, borde oscuro y `bevel: sunken`. El personaje no usa una imagen: su cara, ropa y rasgos son nodos `.piece` de posición absoluta con colores propios.

## Experimentar con seguridad

El directorio del ejemplo es la referencia aprobada y no se modifica como parte de esta guía. Para experimentar, copia los tres archivos a otra carpeta y cambia una regla a la vez. Asegúrate de conservar la ruta relativa `inventory.zml` → `inventory.zss`. El [laboratorio web](../site/index.html#laboratorio) parte de una muestra reducida inspirada en esta composición; no representa todos los nodos ni dibuja con Pygame.

## Extensiones posibles

Puedes añadir callbacks de botón, actualizar texto con `set_text`, cambiar una imagen con `set_image`, o añadir comportamiento de inventario en Python. El archivo actual es principalmente una maqueta visual: no implementa lógica de arrastrar objetos, crafting, almacenamiento ni reglas de juego.
