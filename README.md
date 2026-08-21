# Accordion — Accessible Vanilla JS Component

A reusable, dependency-free accordion built with plain HTML, CSS, and
JavaScript. Chosen for this task because accordions are one of the
most common ways to manage information density — FAQs, settings
panels, product details, docs navigation — while keeping the page
scannable, so getting the interaction and accessibility details right
has an outsized payoff.

## File structure

```
accordion-component/
├── index.html          # Demo page with two live accordion instances
├── css/
│   └── styles.css       # All component + demo-page styling (design tokens at top)
├── js/
│   └── accordion.js     # The Accordion class + auto-init logic
└── README.md            # This file
```

## How to test it

No build step, no server required for basic testing:

1. Unzip the archive.
2. Open `index.html` directly in a browser (double-click it, or
   `open index.html` / `start index.html`).
3. Try both accordions on the page:
   - **Trail Log** — single-open mode. Opening one entry closes any
     other open entry.
   - **Specimen Notes** — multi-open mode. Any number of entries can
     stay open at once.

**Optional (recommended for realistic testing):** serve the folder
over a local server so relative paths and font loading behave exactly
as they would in production:

```bash
cd accordion-component
python3 -m http.server 8000
# then visit http://localhost:8000
```

### Things to try while testing

| Action | Expected result |
|---|---|
| Click a header | Its panel opens/closes with a smooth height animation |
| Click a second header (Trail Log) | The first panel closes automatically (single-open mode) |
| Click a second header (Specimen Notes) | Both panels stay open (multi-open mode) |
| `Tab` to a header, press `Enter` or `Space` | Toggles the panel (native `<button>` behavior) |
| `Tab` to a header, press `↓` / `↑` | Moves keyboard focus to the next/previous header |
| Press `Home` / `End` on a focused header | Jumps focus to the first / last header |
| Resize the window while a panel is open | Panel height adjusts without clipping content |
| Disable JavaScript, reload the page | All panels display fully expanded — nothing is hidden |
| Enable "prefers reduced motion" in your OS accessibility settings | Panels open/close instantly instead of animating |
| Inspect a header with a screen reader / accessibility tree | Announces role (button), expanded state, and controlled region |

## Using the component in your own project

1. Copy `css/styles.css` and `js/accordion.js` into your project (or
   just the `.accordion*` rules / the `Accordion` class if merging
   into existing files).
2. Mark up your content following this structure:

```html
<div class="accordion" data-multiple="false">

  <div class="accordion-item">
    <h3 class="accordion-item__heading">
      <button type="button"
              class="accordion-header"
              id="header-1"
              aria-expanded="false"
              aria-controls="panel-1">
        <span class="accordion-header__index">01</span>
        <span class="accordion-header__label">Your question or title</span>
        <span class="accordion-header__icon" aria-hidden="true"></span>
      </button>
    </h3>
    <div class="accordion-panel"
         id="panel-1"
         role="region"
         aria-labelledby="header-1"
         hidden>
      <div class="accordion-panel__inner">
        <p>Your answer or content.</p>
      </div>
    </div>
  </div>

  <!-- repeat .accordion-item for each entry -->

</div>
```

3. Include the script at the end of `<body>`:

```html
<script src="js/accordion.js"></script>
```

That's it — every element with class `accordion` on the page is
auto-initialized on load. No manual JS call required for the common
case.

### Configuration

| Setting | How to set it | Default |
|---|---|---|
| Allow multiple open panels | `data-multiple="true"` on the `.accordion` root | `false` (single-open) |

### Manual instantiation (advanced)

If you need more control (e.g. initializing accordions added to the
page dynamically after load), instantiate the class directly:

```js
const el = document.querySelector('#my-accordion');
const instance = new Accordion(el, { multiple: true });
```

### Listening for state changes

Every toggle dispatches a bubbling `accordion:toggle` custom event on
the accordion's root element:

```js
document.querySelector('.accordion').addEventListener('accordion:toggle', (e) => {
  console.log(e.detail.header, e.detail.panel, e.detail.expanded);
});
```

Useful for syncing an open panel to the URL hash, firing analytics,
or coordinating with other UI.

## Accessibility notes

This component follows the [WAI-ARIA Accordion design
pattern](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/):

- Each header is a real `<button>` inside a heading (`<h3>`), so
  screen readers announce it as both a heading and an interactive
  control, and it's reachable and activatable via keyboard by
  default (`Enter` / `Space`) without any extra JS.
- `aria-expanded` on the header reflects open/closed state and is
  kept in sync on every toggle.
- `aria-controls` on the header points at the panel's `id`, and the
  panel carries `aria-labelledby` pointing back at the header —
  an explicit, two-way relationship assistive tech can announce.
- The panel has `role="region"` so it's exposed as a distinct
  landmark once expanded.
- Arrow keys (`↑`/`↓`) move focus between headers, and `Home`/`End`
  jump to the first/last header, matching the standard pattern users
  of accordions on other sites will already expect.
- Focus is never trapped, and all interactive elements have a
  visible `:focus-visible` outline (gold ring) that meets contrast
  requirements against the dark background.
- `prefers-reduced-motion: reduce` is respected — animations
  collapse to near-instant rather than being removed outright, so
  the same code path runs either way (no separate "reduced motion"
  logic branch to maintain).

## Browser support & fallback strategy

- **Feature detection, not browser sniffing.** On load, the script
  checks for the handful of APIs it actually needs
  (`querySelector`, `requestAnimationFrame`, `Element.prototype.closest`
  and `.matches`). If any are missing, JS enhancement is skipped
  entirely and the page is left in its no-JS state.
- **No-JS fallback.** The page starts with `<html class="no-js">`.
  CSS rules scoped to `.no-js` force every panel fully visible and
  hide the toggle icon (since there's nothing to interact with). Only
  once the script confirms it can run safely does it swap the class
  to `.js`, which hands panel visibility over to JavaScript. If the
  script never loads or throws during setup, the page never leaves
  the `.no-js` state, so **content is never accidentally hidden by a
  broken script.**
- **Per-instance error isolation.** Multiple accordions can exist on
  one page; if one instance's markup is malformed (e.g. a missing
  `aria-controls` target), that error is caught, logged to the
  console, and that instance's panels are force-revealed — it does
  not stop other accordions on the page from initializing.
- **`:has()` selector fallback.** The subtle accent-border detail on
  an open item uses the modern `:has()` CSS selector. An
  `@supports not selector(:has(*))` block provides a graceful,
  purely cosmetic fallback for older browsers — no functionality is
  lost.
- **Animation fallback.** Height transitions rely on the
  `transitionend` event to know when to release `height: auto`. A
  400ms timeout fallback runs the same cleanup in case the event
  doesn't fire (e.g. reduced-motion users, or a panel that was
  already at its target height).

## Design notes

The demo page uses a "field survey notebook" visual theme (deep pine
background, gold/teal accents, a serif display face paired with a
monospace utility face) purely to make the demo distinctive — the
component's actual CSS classes and JS are fully generic and can be
restyled for any project by editing the custom-property tokens at the
top of `css/styles.css`.
