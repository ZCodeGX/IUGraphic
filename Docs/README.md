# Documentación de IUGraphic GX1

Guías en español para aprender y consultar el motor Python/Pygame IUGraphic GX1. El sitio es estático y puede publicarse en GitHub Pages; no necesita Python ni un servidor en producción. La documentación describe el motor real, pero GitHub Pages no ejecuta Python ni Pygame. El laboratorio es un modelo de compatibilidad parcial en JavaScript: no reproduce ni sustituye el motor GX1.

## Recorrido recomendado

1. [Introducción y arquitectura](guia/introduccion.md)
2. [Instalación y primera pantalla](guia/instalacion.md)
3. [Sintaxis y árbol ZML](guia/zml.md)
4. [ZSS: selectores y propiedades](referencia/zss.md)
5. [Layouts y unidades](referencia/layouts.md)
6. [Etiquetas, widgets e imágenes](referencia/componentes.md)
7. [API, eventos y callbacks](referencia/api.md)
8. [Solución de problemas](guia/diagnostico.md)
9. [Ejemplo: inventario de Minecraft](tutoriales/inventario.md)
10. [Laboratorio JavaScript](site/index.html#laboratorio)

## Publicar en GitHub Pages

El workflow de repositorio `.github/workflows/deploy-pages.yml` publica el contenido de `Docs/` como artefacto de Pages al hacer push a `main` o al iniciarlo manualmente desde la pestaña **Actions**.

1. En GitHub, abre **Settings → Pages**.
2. En **Build and deployment**, elige **GitHub Actions** como fuente.
3. Espera a que termine el workflow `Deploy Docs to GitHub Pages`.
4. Abre `https://<usuario-o-organización>.github.io/<repositorio>/site/` para un sitio de proyecto. El sitio está en `/site/` dentro de la raíz publicada; en un sitio de usuario u organización, la ruta es `https://<usuario-o-organización>.github.io/site/`.

El sitio usa rutas relativas, así que los Markdown, assets y navegación también funcionan bajo el prefijo del repositorio. El buscador recorre el texto de todas las guías Markdown y muestra fragmentos coincidentes. No requiere instalar paquetes ni configurar un runtime.

## Comprobación local opcional

Para revisar los cambios antes de publicarlos, desde la raíz del proyecto puedes iniciar el servidor HTTP estándar de Python:

```bash
python3 -m http.server 8000
```

Abre [http://localhost:8000/Docs/site/](http://localhost:8000/Docs/site/). En sistemas donde el ejecutable se llama `python`, puedes usar `python -m http.server 8000`. Este paso solo es para desarrollo local; la publicación en Pages no necesita servidor local ni Python. Como el sitio carga los Markdown con `fetch`, no lo abras como `file://`.

## Qué ejecuta el sitio

Pages sirve HTML, CSS, JavaScript y Markdown como archivos estáticos. No ejecuta el módulo Python, Pygame, callbacks ni eventos del motor. El laboratorio interpreta en el navegador una selección limitada de ZML/ZSS; su layout y dibujo pueden diferir del GX1 real. Para ejecutar la interfaz Python/Pygame se necesita el runtime de Python con Pygame, o una reimplementación completa del motor en JavaScript y las APIs necesarias. La vista previa actual no es esa reimplementación.

## Alcance de las guías

Las referencias describen lo que hace `iugraphic.py` GX1. La sintaxis se parece a XML y CSS, pero ZML/ZSS no son HTML/CSS: no se admiten selectores descendientes ni propiedades CSS arbitrarias. Cada guía señala esas diferencias y las limitaciones conocidas.
