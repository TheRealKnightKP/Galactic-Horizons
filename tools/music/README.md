The recorded music, made from nothing but maths (no samples). Needs python3 with numpy, scipy, pyloudnorm, and ffmpeg.

- `python3 belt.py` renders the full Broken Belt track (`belt.wav`). It also holds every instrument.
- `python3 comp.py belt` renders the five loops the game fades between, `python3 comp.py galiant` renders Galiant's theme (with an ending, and as a loop).

Copy the loops to `assets/sounds/music_*.mp3` and list them in `REC` in `music.js`. Every file carries half a second of the loop before and after it.
