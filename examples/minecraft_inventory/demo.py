from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import pygame

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT))

from iugraphic import IUGraphicEngine


WINDOW = (600, 566)


def main() -> int:
    parser = argparse.ArgumentParser(description="Minecraft-style inventory IUGraphic demo")
    parser.add_argument("--headless", action="store_true", help="render a few frames with SDL's dummy driver")
    args = parser.parse_args()

    if args.headless:
        os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
        os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

    pygame.init()
    screen = pygame.display.set_mode(WINDOW)
    pygame.display.set_caption("IUGraphic - Minecraft Inventory")

    engine = IUGraphicEngine(*WINDOW)
    engine.load_file(HERE / "inventory.zml")
    clock = pygame.time.Clock()
    running = True
    frames = 0

    while running:
        for event in pygame.event.get():
            engine.handle_event(event)
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE:
                running = False

        engine.draw(screen)
        pygame.display.flip()

        if args.headless:
            frames += 1
            if frames >= 3:
                running = False
        clock.tick(60)

    pygame.quit()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
