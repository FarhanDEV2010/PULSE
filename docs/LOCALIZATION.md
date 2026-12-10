# English / Persian interface

PULSE uses explicit React translations. The default language is English; the toolbar's `فا` / `EN` button switches immediately between English and Persian. The first-visit introduction has its own language button so it is usable before entering the preview. `LanguageProvider` owns document `lang`/`dir`, labels and accessible names; there is no DOM text rewriting or translation service.

## Scope and data boundaries

- The navigation, command menu, notices, empty states, seven Intelligence guides, explanatory text, dialogs, form labels/placeholders, statuses and known product messages are translated.
- Search accepts English and Persian navigation labels/descriptions in either language and normalizes Arabic/Persian yeh and kaf variants.
- Persian uses RTL layouts, logical CSS spacing, local Vazirmatn typography and direction-aware left/right tab keys. Home/End still select the first/last tab. Drawer and dialog focus stay trapped, and Escape restores the initiating control.
- Provider/model identities, model identifiers, URLs, code, prompts, references, responses, authored suite/case names, categories and unrecognized provider/backend diagnostics are not translated. Bidirectional values are isolated. Known product statuses and methodology notices are localized without changing their API values.
- Interface language is independent of a benchmark case's language. The initial-case authoring form explicitly offers English/Persian metadata; it does not translate a prompt, import a corpus or run a benchmark. Other language metadata and multi-case authoring remain available through the API/CLI.
- Normal Local/Compose provider calls, access/cache clearing, run limits, pricing and spending controls are not changed by appearance or language controls. API requests do not depend on the UI locale.

## First-visit introduction

Every fresh Pages visit opens a dismissible bilingual project/maker introduction explaining that this is a frontend-only, no-backend showcase. The card links to the creator's GitHub profile, the repository, its issues and `https://x.com/Farhan_8947`. Stars, feedback and follows are optional, never an access requirement. These are ordinary outbound links with `noopener noreferrer`; no avatar, social embed, live profile fetch, tracking script or automatic third-party request is used.

Local/Compose keeps direct workspace entry. Its footer can reopen the introduction, with an accurate local-backend description. Pages also exposes that footer action. Language, theme, animation preference and introduction visibility exist only in React memory. A reload resets them and shows the Pages introduction again, with no cookies or browser storage.

## Motion and light-theme artwork

The conceptual pulse is a short dash passing continuously over a faint complete trace, with a linear 3.2-second cycle and no stationary middle interval. Its SVG is independent of the rotating contour sculpture. User pause freezes decorative motion; system reduced-motion disables it and presents the full trace instead. This illustration is not model performance data.

The DNA illustration uses a dedicated palette: pale green/teal in dark mode and darker forest/teal strokes in light mode. It remains present below 1050px instead of disappearing on smaller screens. All sculpture artwork is procedural and served locally.

## Fonts and maintenance

- Manrope remains the English variable font; Vazirmatn supplies the Persian interface, with Arabic and Latin subsets bundled by Vite.
- Complete SIL Open Font License text and original copyright notices are shipped under `frontend/public/licenses/` and linked in the UI. No CDN/font service is used.
- Add a `t()` call for new interface text, and its Persian message to `frontend/src/locales/fa.json`. Keep navigation IDs, API payload fields and authored data stable. Preserve named interpolation placeholders in both languages.
- Unit coverage checks explicit translation-key completeness, interpolation contracts, language round trips and Local forms/data preservation. Browser coverage checks both-language copy round trips, RTL keyboard/focus controls, both-theme accessibility, mobile reflow, introduction links, local-only requests, empty storage, pulse timing and light DNA visibility. See [VERIFICATION.md](VERIFICATION.md) for checks actually run.
