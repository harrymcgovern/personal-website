# The Dock

A personal website at the edge of the day. A fisherman stands on a dock with his back turned, and five fish swim below him. Click one and he reels in, back-casts and lays the float down by it. The fish noses in, nibbles and takes it. He strikes, plays the fish and lifts it dripping from the water. Each fish holds one section of the site.

| Fish | Section |
|---|---|
| Koi | About |
| Salmon | Experience |
| Pike | Projects |
| Catfish | Readings |
| Perch | Contact |

## Editing

All text lives in **`js/content.js`**. Replace anything in `[square brackets]`.
Put your résumé at `resume.pdf` (or change `experience.resume.url`).

## Running

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

## Details

- The light is dawn before noon and dusk after, based on the visitor's clock. **D** or the top-right toggle switches between them.
- **I** opens the index, which tracks what you've caught between visits. "Skip the fishing" reveals every section at once.
- The fishing line is a simulated rope, so it sags, pays out on the cast and goes taut under load.
- Each fish is drawn procedurally: a flexing spine, a species-specific body profile, fins and a tail.

## Files

```
index.html       page shell
css/style.css    typography & layout
js/content.js    ← your content
js/fish.js       procedural fish
js/ui.js         panel, index, labels
js/main.js       scene, light, line physics, fishing
```
