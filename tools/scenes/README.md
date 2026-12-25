The rooms of the scenes between missions and the floors of the inside levels, built and lit in Blender (`pip install bpy`), Cycles on the processor.

- `python3 sets.py fin 8.4 40 bay mess ...` renders rooms (names are the functions in `sets.py`, helpers in `rooms.py`), 2 to 5 minutes each. `python3 pack.py bay mess ...` crops them, writes `assets/set_*.webp` and puts their places in `stage.js` between `/*PLATES*/` and `/*END*/`.
- `python3 ships3.py fin 8.4 32 ship_comet ...` puts the heroes' ships (the models of `tools/model`, as `.glb`) at full size, 12.5 m, in front of the camera of a room. The cockpit from the side and from the front is one model, `pit()` in `sets.py`.
- `python3 tiles.py fin 320 48 steel bone` renders the 16 tiles of a look (8 floors, 8 wall tops) to `assets/tiles_*.webp` for `terrain.js`.
- `python3 detail.py out Dominion.png ...` puts plates, seams and wear on the drawn ships. The outline and the colours stay as drawn.
- `../planets`: `planet.c` paints every world of the missions, `land.c` the country under Low Sky, `rock.c` the ground of the asteroids. `run.sh` does all the worlds.
