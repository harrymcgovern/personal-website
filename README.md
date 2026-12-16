# The Dock

A personal website on a pixel-art lake. An old fisherman stands on the dock with his back to you. Click a fish and he casts, hooks it, reels it in and yanks it out of the water. Every fish is a piece of the site.

| Creature | What it holds |
|---|---|
| Golden Koi | About me |
| Salmon / Trout / Char | Experiences (one fish per job) |
| Pufferfish (puffs up when you hover) | Projects |
| Anglerfish (glowing lures, deep water) | Readings |
| Jellyfish | Thoughts / writing |
| Message in a bottle (floats at the surface) | Contact |
| Old boot (on the lake bed) | Résumé |
| **Moonfish** (only surfaces after dark) | A secret |

## Editing

All text lives in **`js/content.js`**. Replace anything in `[square brackets]`.
Add or remove entries in any list and the lake adds or removes fish to match.
Put your résumé at `resume.pdf` (or change `resume.url`).

## Running

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Deploy by pushing the folder to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## Little things to find

- The sky follows the visitor's real clock. Click the sun or moon (or press **T**) to move through dawn, day, sunset, dusk and night.
- Click the fisherman, the cat or the crab.
- Fish jump on their own now and then. Shooting stars appear at night, and fireflies and the lantern glow after dark.
- The bucket on the dock fills up as you catch things.
- The **Log** (press **L**) tracks what you've caught and is saved between visits. It also has a "reveal everything" button for visitors in a hurry, and works with the keyboard and screen readers.
- **M** mutes the sound. **Space** casts at a random fish.

## Files

```
index.html        page shell
css/style.css     pixel UI (cards, log, buttons)
js/content.js     ← your content
js/sprites.js     pixel maps & creature drawing
js/audio.js       synthesized chiptune sound effects
js/ui.js          cards, log, tooltips, speech
js/main.js        scene, day/night cycle, fishing logic
```
