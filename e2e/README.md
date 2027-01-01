# Click-through tests (pilot)

Drives a real Obsidian with the plugin installed, on a throwaway vault, using
[wdio-obsidian-service](https://webdriver.io/docs/wdio-obsidian-service). Your own vaults are not touched.

```bash
cd ~/Developer/obsidian-hold-course/e2e && npm install && npm test
```

On headless Linux: `xvfb-run -a npm test`. The first run downloads Obsidian into `.obsidian-cache/`.

Not run by CI or by `node --test`; the plugin itself still has no dependencies.
Not covered: swipe gestures, Boox pen and e-ink, how things look.
