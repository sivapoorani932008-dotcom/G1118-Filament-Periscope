# G1118: FILAMENT PERISCOPE

A futuristic 2D puzzle-adventure set inside a deep-field research facility. Explore five sectors, activate the filament periscope, redirect its energy beam through the laboratory, operate switches, avoid security systems, and find the exit.

## Features

- Five playable levels with different environments, hazards, and objectives.
- Beam-redirecting periscope puzzles, receiver sequences, switches, and doors.
- Sentry detection, laser hazards, collision, player health, energy pickups, and scoring.
- Persistent level completion and sequential level unlocking.
- Victory, Game Over, pause, resume, and restart screens.
- Original Canvas-rendered game visuals and in-browser synthesized music and sound effects.
- Mute, volume, ambient particle, and reduced-motion settings.
- Keyboard, mouse, and touch-friendly menu controls.

## Levels

1. **Training Lab** - Learn to link the periscope, charge a receiver, and open the exit.
2. **Prism Transit** - Redirect the beam through the transit relay and open the bulkhead.
3. **Security Zone** - Use cover to avoid sentries and laser lanes while bypassing two gates.
4. **Reactor Core** - Charge three receivers in order and activate the timed reactor shutdown sequence.
5. **Final Escape** - Override security, align the relay receivers, complete the switch sequence, and escape.

Complete a level to unlock the next one. Progress is saved in the browser for the current site origin.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` or arrow keys | Move |
| `E` | Activate the nearby periscope or operate a nearby switch |
| Left / right arrow while linked to a periscope | Rotate the mirror and aim the beam |
| `Esc` during play | Pause or resume |
| `Esc` on another screen | Return to the main menu |
| `Enter` on the main menu | Begin Level 1 |
| On-screen buttons | Navigate menus, pause, resume, or restart |

The arrow keys move the player when the periscope is not linked. Keep the beam aimed at a receiver until it charges. Some switches require a charged receiver or a completed earlier step. Follow the objective and exit markers shown during each level.

## Technology

- HTML5
- CSS
- JavaScript
- Canvas 2D for the game world
- Web Audio API for original synthesized music and effects

The game has no build step or external runtime dependencies. It does not load third-party images, fonts, music, or sound files. The browser audio engine starts only after user interaction, as required by browser autoplay policies.

## Run locally

### VS Code Live Server

1. Open this project folder in Visual Studio Code.
2. Install the **Live Server** extension if it is not already installed.
3. In the Explorer, right-click `index.html` and choose **Open with Live Server**.
4. The game opens at a local address, usually `http://127.0.0.1:5500/`.

### Python local web server

From the project directory, run:

```powershell
py -m http.server 8000
```

Then open [http://localhost:8000/](http://localhost:8000/) in a modern desktop browser. Stop the server with `Ctrl+C`. This option requires Python 3; if `py` is not recognized, try `python -m http.server 8000` or use VS Code Live Server instead.

Python is only needed to serve the files; it is not a game dependency. A recent version of Chrome, Edge, Firefox, or Safari is recommended. The game uses standard Canvas 2D and JavaScript APIs; Web Audio support is needed for sound.

## Project files

```text
.
|-- index.html   # Game screens, menus, instructions, settings, and credits
|-- style.css    # Layout, responsive styling, and interface animations
|-- game.js      # Game logic, level data, Canvas rendering, and generated audio
`-- README.md    # Project overview and local run instructions
```

All game files are referenced with paths relative to `index.html`. There are no separate asset folders to download or configure.

## Credits

Game design, development, visuals, and synthesized audio are part of the G1118: Filament Periscope project. See the in-game **Credits** screen for the project credits.

No license file is currently included. Add a license before redistributing or reusing this project.
