# IUGraphic GX1

Motor de interfaz ligero para Python y Pygame. Las interfaces se describen con
ZML y se estilizan con ZSS; la aplicación Python crea la ventana y ejecuta el
bucle del motor.

## Documentación

- [Guías y referencia en español](Docs/README.md)
- [Sitio de documentación](Docs/site/)
- [Ejemplo de inventario](examples/minecraft_inventory/README.md)

El sitio de documentación incluye un laboratorio JavaScript con compatibilidad
parcial para ZML/ZSS. No ejecuta Python ni Pygame y no sustituye al motor GX1.

## Requisitos y ejemplo

Instala Pygame en el intérprete de Python que usarás:

```bash
python -m pip install pygame
python examples/minecraft_inventory/demo.py
```

Pulsa `Esc` o cierra la ventana para salir.

## Publicación

El workflow `.github/workflows/deploy-pages.yml` publica `Docs/` en GitHub Pages.
Activa **Settings → Pages → Build and deployment → GitHub Actions**. Tras la
primera publicación, el sitio del repositorio estará en:

`https://zcodegx.github.io/IUGraphic/site/`

GitHub Pages sirve archivos estáticos. Para ejecutar la aplicación Python/Pygame
se necesita un entorno Python compatible.
