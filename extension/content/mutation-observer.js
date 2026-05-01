/**
 * Mutation Observer — Watches for dynamic DOM changes (SPA page transitions).
 * Re-triggers field detection when new form elements appear.
 */

let observerInstance = null;
let pendingTimer = null;

/**
 * Start observing DOM mutations.
 * @param {Function} onFormDetected - Callback when a form section loads
 */
export function startObserver(onFormDetected) {
  if (observerInstance) return; // Already running

  observerInstance = new MutationObserver((mutations) => {
    let shouldRescan = false;

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check if any form-relevant elements were added
        if (
          node.querySelector?.('input, select, textarea, [data-automation-id]') ||
          node.matches?.('input, select, textarea, [data-automation-id]')
        ) {
          shouldRescan = true;
          break;
        }
      }
      if (shouldRescan) break;
    }

    if (shouldRescan) {
      // Debounce — wait for DOM to settle
      clearTimeout(pendingTimer);
      pendingTimer = setTimeout(() => {
        console.log('[Autofill] New form content detected — rescanning...');
        onFormDetected();
      }, 600);
    }
  });

  observerInstance.observe(document.body, {
    childList: true,
    subtree: true,
  });

  console.log('[Autofill] MutationObserver started');
}

/**
 * Stop the observer (on cleanup / tab close)
 */
export function stopObserver() {
  if (observerInstance) {
    observerInstance.disconnect();
    observerInstance = null;
    clearTimeout(pendingTimer);
  }
}
