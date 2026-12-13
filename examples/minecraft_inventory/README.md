# Minecraft inventory

A runnable, pixel-art Minecraft inventory recreation built with `IUGraphicEngine`.
The complete interface—panel, bevelled slots, armor glyphs, Steve preview, crafting
grid, arrow, trash icon, 9×3 inventory, and hotbar—is declared in `inventory.zml`
and `inventory.zss`. The Python runner only creates the pygame window, loads the ZML
document through `IUGraphicEngine`, forwards events, and calls the engine draw loop.
No local artwork is generated or painted by Python; every visual is a ZML/ZSS element.

Run from the repository root:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py
```

Press `Esc` or close the window to exit. To smoke-test the renderer without
opening a window:

```bash
.venv/bin/python examples/minecraft_inventory/demo.py --headless
```
