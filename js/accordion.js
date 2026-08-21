/**
 * ===================================================================
 * ACCORDION COMPONENT — vanilla JavaScript, no dependencies
 * ===================================================================
 *
 * A reusable, accessible accordion widget. Each accordion instance is
 * built from plain markup (see index.html) and progressively enhanced
 * by this script. If the script fails to load or an error occurs
 * during setup, the markup remains fully readable (see the `no-js`
 * fallback rules in styles.css) — nothing is ever fully hidden by a
 * broken script.
 *
 * USAGE
 * -----
 *   <div class="accordion" data-multiple="false">
 *     <div class="accordion-item">
 *       <h3 class="accordion-item__heading">
 *         <button class="accordion-header" aria-expanded="false" aria-controls="panel-1">
 *           Header text
 *         </button>
 *       </h3>
 *       <div class="accordion-panel" id="panel-1" role="region" hidden>
 *         panel content
 *       </div>
 *     </div>
 *     ... more .accordion-item blocks ...
 *   </div>
 *
 *   <script src="accordion.js"></script>
 *   (auto-initializes every `.accordion` on the page — see bottom of file)
 *
 * Or initialize manually:
 *   const el = document.querySelector('#my-accordion');
 *   const instance = new Accordion(el, { multiple: true });
 *
 * OPTIONS
 * -------
 *   multiple (boolean) — allow more than one panel open at once.
 *     Defaults to reading `data-multiple="true"` off the root element,
 *     falls back to `false` (single-open) if unset or invalid.
 *
 * EVENTS
 * ------
 *   The root element dispatches a bubbling CustomEvent named
 *   "accordion:toggle" whenever a panel opens or closes, with detail:
 *     { header: HTMLElement, panel: HTMLElement, expanded: boolean }
 *   Listen for this to sync external state (analytics, URL hash, etc).
 * ===================================================================
 */

(function () {
  'use strict';

  /**
   * Minimal feature detection. If the browser is missing something
   * this component relies on, we bail out of JS enhancement entirely
   * and let the no-js CSS fallback (all panels visible) take over —
   * that's always safer than a half-broken interactive widget.
   */
  function browserSupportsRequiredFeatures() {
    return (
      typeof document.querySelector === 'function' &&
      typeof window.requestAnimationFrame === 'function' &&
      Element.prototype.closest &&
      Element.prototype.matches
    );
  }

  /**
   * Accordion
   * A single accordion instance bound to one root DOM element.
   */
  class Accordion {
    /**
     * @param {HTMLElement} rootElement — element with class "accordion"
     * @param {Object} [options]
     * @param {boolean} [options.multiple] — allow multiple open panels
     */
    constructor(rootElement, options = {}) {
      if (!(rootElement instanceof HTMLElement)) {
        throw new TypeError('Accordion: rootElement must be an HTMLElement.');
      }

      this.root = rootElement;

      // Resolve "multiple" from options, then data-attribute, then default false.
      const datasetMultiple = this.root.dataset.multiple;
      this.multiple =
        typeof options.multiple === 'boolean'
          ? options.multiple
          : datasetMultiple === 'true';

      this.headers = Array.from(
        this.root.querySelectorAll('.accordion-header')
      );

      if (this.headers.length === 0) {
        // Nothing to do — not a hard error, just nothing to enhance.
        return;
      }

      this._bindEvents();
    }

    /** Wire up click and keyboard listeners for every header. */
    _bindEvents() {
      this.headers.forEach((header, index) => {
        header.addEventListener('click', () => {
          try {
            this._handleToggle(header);
          } catch (err) {
            this._logError('toggle failed', err);
          }
        });

        header.addEventListener('keydown', (event) => {
          try {
            this._handleKeydown(event, index);
          } catch (err) {
            this._logError('keyboard navigation failed', err);
          }
        });
      });
    }

    /**
     * Resolve a header's associated panel via aria-controls, the
     * single source of truth linking the two elements together.
     */
    _panelFor(header) {
      const panelId = header.getAttribute('aria-controls');
      if (!panelId) {
        throw new Error(
          'Accordion header is missing an aria-controls attribute.'
        );
      }
      const panel = document.getElementById(panelId);
      if (!panel) {
        throw new Error(
          `Accordion: no panel found with id "${panelId}" for header.`
        );
      }
      return panel;
    }

    /** Click handler: toggles the clicked header, closing siblings if single-open. */
    _handleToggle(header) {
      const panel = this._panelFor(header);
      const isExpanded = header.getAttribute('aria-expanded') === 'true';

      if (!this.multiple && !isExpanded) {
        this._closeAllExcept(header);
      }

      this._setExpanded(header, panel, !isExpanded);
    }

    /**
     * Keyboard handler implementing the WAI-ARIA Accordion pattern:
     *   ArrowDown / ArrowUp — move focus to next/previous header (wraps)
     *   Home / End          — move focus to first/last header
     * Enter/Space are handled natively by the <button> element, so we
     * don't need to intercept them here.
     */
    _handleKeydown(event, currentIndex) {
      const { key } = event;
      let targetIndex = null;

      switch (key) {
        case 'ArrowDown':
          targetIndex = (currentIndex + 1) % this.headers.length;
          break;
        case 'ArrowUp':
          targetIndex =
            (currentIndex - 1 + this.headers.length) % this.headers.length;
          break;
        case 'Home':
          targetIndex = 0;
          break;
        case 'End':
          targetIndex = this.headers.length - 1;
          break;
        default:
          return; // not a key we handle — let it propagate normally
      }

      event.preventDefault();
      const target = this.headers[targetIndex];
      if (target) target.focus();
    }

    /** Closes every header in this accordion except the one passed in. */
    _closeAllExcept(exceptHeader) {
      this.headers.forEach((header) => {
        if (header === exceptHeader) return;
        if (header.getAttribute('aria-expanded') === 'true') {
          const panel = this._panelFor(header);
          this._setExpanded(header, panel, false);
        }
      });
    }

    /**
     * Applies the expanded/collapsed state to a header + panel pair,
     * animating the panel's height and updating ARIA state.
     */
    _setExpanded(header, panel, expand) {
      header.setAttribute('aria-expanded', String(expand));

      if (expand) {
        // Reveal in the layout first so scrollHeight can be measured.
        panel.hidden = false;
        const targetHeight = panel.scrollHeight;
        panel.style.height = '0px';
        // Force a reflow so the browser registers the 0px start point
        // before we animate to the target height.
        // eslint-disable-next-line no-unused-expressions
        panel.offsetHeight;
        panel.style.height = targetHeight + 'px';

        this._onTransitionEnd(panel, () => {
          // Release to `auto` so content that changes size later
          // (e.g. window resize, dynamic content) isn't clipped.
          if (header.getAttribute('aria-expanded') === 'true') {
            panel.style.height = 'auto';
          }
        });
      } else {
        // Animate from the current rendered height down to 0.
        const startHeight = panel.scrollHeight;
        panel.style.height = startHeight + 'px';
        // eslint-disable-next-line no-unused-expressions
        panel.offsetHeight;
        panel.style.height = '0px';

        this._onTransitionEnd(panel, () => {
          if (header.getAttribute('aria-expanded') === 'false') {
            panel.hidden = true;
          }
        });
      }

      this.root.dispatchEvent(
        new CustomEvent('accordion:toggle', {
          bubbles: true,
          detail: { header, panel, expanded: expand },
        })
      );
    }

    /**
     * Runs `callback` once after the panel's height transition ends.
     * Falls back to a timeout if transitionend never fires (e.g.
     * `prefers-reduced-motion` collapses the duration to ~0, or the
     * element was already at the target height so no event fires).
     */
    _onTransitionEnd(panel, callback) {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        panel.removeEventListener('transitionend', onEnd);
        clearTimeout(fallbackTimer);
        callback();
      };
      const onEnd = (event) => {
        if (event.target === panel && event.propertyName === 'height') {
          done();
        }
      };
      panel.addEventListener('transitionend', onEnd);
      // Fallback timer slightly longer than the CSS transition duration.
      const fallbackTimer = setTimeout(done, 400);
    }

    _logError(context, err) {
      // Centralized error logging. In production this could report to
      // a monitoring service; here we warn without breaking the page.
      // eslint-disable-next-line no-console
      console.warn(`[Accordion] ${context}:`, err);
    }
  }

  /**
   * Auto-initialize every `.accordion` element found on the page.
   * Wrapped in try/catch per-instance so one broken accordion (e.g.
   * malformed markup) can't prevent others on the same page from
   * working.
   */
  function initAllAccordions() {
    const roots = document.querySelectorAll('.accordion');
    roots.forEach((root) => {
      try {
        // Avoid double-initialization if this script runs twice.
        if (root.dataset.accordionInitialized === 'true') return;
        // eslint-disable-next-line no-new
        new Accordion(root);
        root.dataset.accordionInitialized = 'true';
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[Accordion] Failed to initialize an accordion instance:', err);
        // Leave this instance's markup untouched — the no-js CSS
        // fallback rules still apply visually since we never got to
        // toggle any panel closed via JS in the first place... but to
        // be fully safe, explicitly reveal all its panels:
        root.querySelectorAll('.accordion-panel').forEach((panel) => {
          panel.hidden = false;
          panel.style.height = 'auto';
        });
      }
    });
  }

  function updateStatusLine(message) {
    const statusEl = document.getElementById('status-line');
    if (statusEl) statusEl.textContent = message;
  }

  function bootstrap() {
    if (!browserSupportsRequiredFeatures()) {
      // Leave html.no-js class in place; do not attempt enhancement.
      // eslint-disable-next-line no-console
      console.warn(
        '[Accordion] Required browser features are missing; falling back to static, fully-expanded content.'
      );
      return;
    }

    // Swap the no-js class for a js class now that we know
    // enhancement is safe to proceed. This flips the CSS fallback
    // rules off and hands height/visibility control to this script.
    document.documentElement.classList.remove('no-js');
    document.documentElement.classList.add('js');

    initAllAccordions();

    // Demo-page-only: surface live toggle events on the status line.
    // (Not required by the component itself — purely illustrative of
    // the accordion:toggle custom event other code can listen for.)
    document.querySelectorAll('.accordion').forEach((root) => {
      root.addEventListener('accordion:toggle', (event) => {
        const { header, expanded } = event.detail;
        const label = header.querySelector('.accordion-header__label');
        const text = label ? label.textContent.trim() : 'entry';
        updateStatusLine(`${expanded ? 'Opened' : 'Closed'}: ${text}`);
      });
    });
  }

  // Run after DOM is parsed. If the script is loaded with `defer`
  // (as in index.html, being placed at the end of <body>) the DOM is
  // already parsed by the time this executes, but DOMContentLoaded
  // is used defensively in case this file is ever moved to <head>.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }

  // Expose the class for manual instantiation / reuse in other projects.
  window.Accordion = Accordion;
})();
