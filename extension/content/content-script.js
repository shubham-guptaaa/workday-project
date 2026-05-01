const API_BASE = 'https://workday-project.onrender.com/api';

// platforms
const PLATFORMS = {
  workday: /myworkdayjobs\.com/i,
  greenhouse: /greenhouse\.io/i,
  lever: /lever\.co/i,
  ashby: /ashbyhq\.com/i,
};

function detectPlatform() {
  const url = window.location.href;
  for (const [name, pattern] of Object.entries(PLATFORMS)) {
    if (pattern.test(url)) return name;
  }
  return 'generic';
}

// state
let detectedFields = [];
let currentMapping = {};
let previewOverlay = null;
let autofillActive = false;

// init
function init() {
  const platform = detectPlatform();
  console.log(`[Autofill] Platform: ${platform}`);

  chrome.runtime.sendMessage({ type: 'CONTENT_READY' });
  startDOMObserver();
  setTimeout(scanAndDetect, 1000);
}

// dom observer
let observerTimer = null;
function startDOMObserver() {
  const observer = new MutationObserver(() => {
    clearTimeout(observerTimer);
    observerTimer = setTimeout(scanAndDetect, 700);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// scan
function scanAndDetect() {
  const inputs = document.querySelectorAll(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea, [data-automation-id]'
  );

  if (inputs.length === 0) return;

  const fields = buildFieldDescriptors(inputs);

  if (JSON.stringify(fields.map(f => f.id)) !== JSON.stringify(detectedFields.map(f => f.id))) {
    detectedFields = fields;
  }
}

function buildFieldDescriptors(inputs) {
  const fields = [];
  const seen = new Set();

  for (const el of inputs) {
    if (isHiddenOrDisabled(el)) continue;

    const id = getFieldId(el);
    if (seen.has(id)) continue;
    seen.add(id);

    fields.push({
      id,
      name: el.name || el.id || '',
      type: el.type || el.tagName.toLowerCase(),
      labelText: findLabelText(el),
      placeholder: el.placeholder || '',
      automationId: el.getAttribute('data-automation-id') || '',
      options: el.tagName === 'SELECT'
        ? Array.from(el.options).map(o => ({ value: o.value, label: o.text.trim() }))
        : undefined,
      element: el,
    });
  }

  return fields;
}

// messages
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'START_AUTOFILL') {
    startAutofillFlow(sendResponse);
    return true;
  }

  if (message.type === 'GET_FIELD_COUNT') {
    sendResponse({ count: detectedFields.length, platform: detectPlatform() });
    return true;
  }
});

// autofill flow
async function startAutofillFlow(sendResponse) {
  if (autofillActive) {
    sendResponse({ success: false, message: 'Autofill already running' });
    return;
  }

  autofillActive = true;

  try {
    scanAndDetect();

    if (detectedFields.length === 0) {
      showToast('No form fields detected on this page.', 'warning');
      sendResponse({ success: false, message: 'No fields detected' });
      autofillActive = false;
      return;
    }

    showToast(`Detected ${detectedFields.length} fields. Fetching your resume...`, 'info');

    const serialized = detectedFields.map(({ element: _el, ...rest }) => rest);

    const response = await sendMessageToBackground({ type: 'MAP_FIELDS', payload: { formFields: serialized } });

    if (!response?.success) {
      showToast(response?.error || 'Failed to get field mapping. Are you logged in?', 'error');
      sendResponse({ success: false, message: response?.error });
      autofillActive = false;
      return;
    }

    currentMapping = response.mapping;

    showPreview(response.resumeSnapshot, detectedFields, currentMapping, () => {
      executeAutofill();
      sendResponse({ success: true });
    }, () => {
      sendResponse({ success: false, message: 'Cancelled by user' });
      autofillActive = false;
    });

  } catch (err) {
    showToast('Autofill error: ' + err.message, 'error');
    sendResponse({ success: false, message: err.message });
    autofillActive = false;
  }
}

// execute
function executeAutofill() {
  let filled = 0;
  let skipped = 0;

  for (const field of detectedFields) {
    const value = currentMapping[field.id];
    if (!value) { skipped++; continue; }

    const el = field.element
      || document.querySelector(`[data-automation-id="${field.automationId}"]`)
      || document.getElementById(field.id)
      || document.querySelector(`[name="${field.name}"]`);

    if (!el) { skipped++; continue; }

    try {
      fillElement(el, field.type, value, field.options);
      highlightElement(el);
      filled++;
    } catch {
      skipped++;
    }
  }

  autofillActive = false;
  showToast(`Filled ${filled} field${filled !== 1 ? 's' : ''}${skipped > 0 ? `, skipped ${skipped}` : ''}.`, 'success');
}

// fill
function fillElement(el, type, value, options) {
  if (type === 'select') { fillSelect(el, value); return; }
  if (type === 'radio')  { fillRadio(el, value);  return; }
  if (type === 'checkbox') {
    const shouldCheck = /true|yes/i.test(String(value));
    if (el.checked !== shouldCheck) el.click();
    return;
  }

  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

  el.focus();
  if (nativeSetter) nativeSetter.call(el, value);
  else el.value = value;

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.blur();
}

function fillSelect(el, value) {
  const v = String(value).toLowerCase();
  for (const opt of el.options) {
    if (opt.value.toLowerCase() === v || opt.text.toLowerCase().includes(v)) {
      el.value = opt.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
  }
}

function fillRadio(el, value) {
  const radios = document.querySelectorAll(`input[type="radio"][name="${el.name}"]`);
  const v = String(value).toLowerCase();
  for (const r of radios) {
    if (r.value.toLowerCase() === v || r.labels?.[0]?.innerText?.toLowerCase()?.includes(v)) {
      r.checked = true;
      r.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
  }
}

// preview modal
function showPreview(snapshot, fields, mapping, onConfirm, onCancel) {
  removePreview();

  const mappedCount = Object.values(mapping).filter(Boolean).length;

  const overlay = document.createElement('div');
  overlay.id = 'autofill-preview-overlay';
  overlay.innerHTML = `
    <div class="af-modal">
      <div class="af-header">
        <div class="af-logo">Job Autofill</div>
        <button class="af-close" id="af-cancel-btn">x</button>
      </div>
      <div class="af-body">
        <div class="af-snapshot">
          <div class="af-snapshot-row"><span>Name</span><strong>${snapshot.firstName} ${snapshot.lastName}</strong></div>
          <div class="af-snapshot-row"><span>Email</span><strong>${snapshot.email}</strong></div>
          <div class="af-snapshot-row"><span>Phone</span><strong>${snapshot.phone || 'N/A'}</strong></div>
        </div>
        <p class="af-info">Ready to fill <strong>${mappedCount}</strong> of ${fields.length} detected fields.</p>
      </div>
      <div class="af-footer">
        <button class="af-btn-secondary" id="af-cancel-btn2">Cancel</button>
        <button class="af-btn-primary" id="af-confirm-btn">Fill Now</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  previewOverlay = overlay;

  document.getElementById('af-confirm-btn').onclick = () => {
    removePreview();
    onConfirm();
  };

  const cancelFn = () => { removePreview(); onCancel(); };
  document.getElementById('af-cancel-btn').onclick = cancelFn;
  document.getElementById('af-cancel-btn2').onclick = cancelFn;
}

function removePreview() {
  previewOverlay?.remove();
  previewOverlay = null;
}

// toast
function showToast(message, type = 'info') {
  const existing = document.getElementById('af-toast');
  existing?.remove();

  const toast = document.createElement('div');
  toast.id = 'af-toast';
  toast.className = `af-toast af-toast--${type}`;
  toast.textContent = message;

  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('af-toast--visible'), 50);
  setTimeout(() => {
    toast.classList.remove('af-toast--visible');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// helpers
function getFieldId(el) {
  return el.getAttribute('data-automation-id') || el.id || el.name || `field-${Math.random().toString(36).slice(2, 8)}`;
}

function findLabelText(el) {
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`);
    if (label) return label.innerText.trim();
  }
  const parentLabel = el.closest('label');
  if (parentLabel) return parentLabel.innerText.trim();
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  const labelledById = el.getAttribute('aria-labelledby');
  if (labelledById) {
    const lEl = document.getElementById(labelledById);
    if (lEl) return lEl.innerText.trim();
  }
  return el.placeholder || el.name || el.id || '';
}

function isHiddenOrDisabled(el) {
  const s = window.getComputedStyle(el);
  return s.display === 'none' || s.visibility === 'hidden';
}

function highlightElement(el) {
  el.style.transition = 'box-shadow 0.3s ease, background-color 0.3s ease';
  el.style.boxShadow = '0 0 0 2px #4ade80';
  el.style.backgroundColor = 'rgba(74, 222, 128, 0.08)';
  setTimeout(() => {
    el.style.boxShadow = '';
    el.style.backgroundColor = '';
  }, 2500);
}

function sendMessageToBackground(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => resolve(response));
  });
}

init();
