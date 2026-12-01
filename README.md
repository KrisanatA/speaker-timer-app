# Presentation Timer

A simple, dependency-free countdown timer for presentations.

- Tap the **minutes** or **seconds** to edit them (when the timer is stopped).
- Tap the caption below the timer (default: "Including Q&A") to change it.
- Tap **Warning at 1:00 left** (below the buttons) to set when the timer turns
  amber. Enter `m:ss` (e.g. `2:30`) or a number of minutes (e.g. `5`); `0` turns
  the warning off. Saved in the browser.
- **Start / Pause** and **Reset** buttons.
- **Full screen** button shows the timer in very large, full-width text.

Keyboard shortcuts: `Space` start/pause, `R` reset, `F` full screen.

## Run locally

It's a static site — open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

## Deploy to GitHub Pages

All asset paths are relative, so it works from a project sub-path
(`https://<user>.github.io/<repo>/`). A `.nojekyll` file is included.

Either:

1. Push to GitHub, then in **Settings → Pages** choose *Deploy from a branch*
   and select `main` / `(root)`; or
2. Publish to a `gh-pages` branch:

   ```sh
   npx gh-pages -d .
   ```

   then select the `gh-pages` branch in **Settings → Pages**.
