# Renderer trial (issue #4)

Throwaway proof of concept comparing family-chart, ELK.js + plain SVG and React Flow on the §9.1 fixtures. Not shipped. Findings: [docs/specs/decisions/renderer-trial.md](../docs/specs/decisions/renderer-trial.md).

```sh
cd trial
npm install
npm run build   # dist/<candidate>.html + .js + .css, and dist/sizes.json
npm run shots   # dist/shots/<case>-<candidate>.png and dist/results.json (uses Playwright + Chromium)
```

Open `dist/<candidate>.html?f=<case>` from any static server, e.g. `?f=F14-d2`. Cases are in `src/fixtures.js`. On ELK pages, `&elk=raw` shows plain ELK without the family steps; `&flip=off` and `&straighten=off` switch off block flipping and the centring/straightening passes. On the F14 viewer cases, click a card with a − or + to collapse or expand it.
