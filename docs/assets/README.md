# Public interface assets

These images are real browser captures of PULSE's **frontend-only Pages build**. They are not product mockups, model results or a live backend deployment. Capture alone does not establish publication; the [release verification record](../VERIFICATION.md) identifies the actually published revision and checks.

## Provenance

- Build: `npm run build:pages`, validated by `npm run check:pages`.
- Origin: loopback-only Vite preview at `http://127.0.0.1:4176/PULSE/`.
- Browser: installed Chrome through Playwright, a fresh context, blocked service workers and system reduced-motion enabled for a stable capture.
- Desktop: **1600 × 1100 CSS pixels**, device scale factor **2**; screenshot output **3200 × 2200 pixels**. `welcome.png` captures only the real introduction dialog, not the whole viewport.
- Mobile: **390 × 844 CSS pixels**, device scale factor **2**; output **780 × 1688 pixels**.
- No API fixtures, seeded records, workspace connection, remote images or provider calls. Every API and off-origin request is rejected; the script asserts empty rejected-request and page-error lists and empty local/session storage.
- The original image files are unretouched PNGs. They were visually reviewed for readable content, honest empty states and accidental private information. There are no operator database records, prompts/responses, provider endpoints, credentials or personal account data in these captures. The maker's explicitly public profile links remain visible by design.

| Asset | Actual interface shown |
| --- | --- |
| `overview-dark.png` | English dark overview; conceptual signal illustration and intentionally unmeasured metric cards |
| `dna-light.png` | English light Model DNA guide; abstract illustration, not a measured profile |
| `overview-fa-light.png` | Persian light overview, native RTL and local typography |
| `response-diff-guide.png` | English dark Response Diff methodology; no stored responses selected |
| `welcome.png` | Dismissible English project/maker introduction and optional ordinary support links |
| `mobile-fa.png` | Persian light overview at 390 px; normal viewport capture, not a stitched screen |
| `pulse-mark.svg` | Locally authored vector signal mark, not a screenshot or third-party logo |

## Reproduce

From `frontend/`, with dependencies installed:

```sh
npm run build:pages
npm run check:pages
# If installed Chrome is used, set PULSE_PLAYWRIGHT_CHANNEL=chrome first.
node scripts/capture-readme.mjs
```

For PowerShell:

```powershell
$env:PULSE_PLAYWRIGHT_CHANNEL = 'chrome'
node scripts/capture-readme.mjs
```

The script starts and stops its own static preview on **4176** with `--strictPort`. If that port is occupied, it fails rather than replacing another process. It writes only the six named PNGs here; it does not read private workspace data or change the application. Do not run another Local build while capturing because both targets share `frontend/dist/`.

Review every regenerated image before publication and rerun the build checker/browser tests after source changes. Do not copy ignored `frontend/artifacts/` wholesale into public assets. The project's [MIT license](../../LICENSE) applies to these locally authored assets; bundled font licenses remain separately preserved in `frontend/public/licenses/`.
