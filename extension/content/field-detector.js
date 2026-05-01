/**
 * Field Detector — Scans the current DOM for fillable form fields.
 * Works on Workday, Greenhouse, Lever, and generic HTML forms.
 */

/**
 * Detect all fillable fields on the page.
 * @returns {Array<FieldDescriptor>}
 */
export function detectFormFields() {
  const fields = [];
  const seen = new Set();

  // ── Input fields ──────────────────────────────────────────────────────────
  const inputs = document.querySelectorAll(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"])'
  );

  for (const input of inputs) {
    const descriptor = buildDescriptor(input);
    if (descriptor && !seen.has(descriptor.id)) {
      seen.add(descriptor.id);
      fields.push(descriptor);
    }
  }

  // ── Select/Dropdown ───────────────────────────────────────────────────────
  const selects = document.querySelectorAll('select');
  for (const select of selects) {
    const descriptor = buildDescriptor(select);
    if (descriptor && !seen.has(descriptor.id)) {
      descriptor.type = 'select';
      descriptor.options = Array.from(select.options).map((o) => ({
        value: o.value,
        label: o.text.trim(),
      }));
      seen.add(descriptor.id);
      fields.push(descriptor);
    }
  }

  // ── Textareas ─────────────────────────────────────────────────────────────
  const textareas = document.querySelectorAll('textarea');
  for (const ta of textareas) {
    const descriptor = buildDescriptor(ta);
    if (descriptor && !seen.has(descriptor.id)) {
      descriptor.type = 'textarea';
      seen.add(descriptor.id);
      fields.push(descriptor);
    }
  }

  // ── Workday-specific: data-automation-id fields ───────────────────────────
  const workdayFields = document.querySelectorAll('[data-automation-id]');
  for (const el of workdayFields) {
    const autoId = el.getAttribute('data-automation-id');
    if (!autoId || seen.has(`wd-${autoId}`)) continue;

    const tagName = el.tagName.toLowerCase();
    if (!['input', 'select', 'textarea', 'div'].includes(tagName)) continue;

    const descriptor = {
      id: `wd-${autoId}`,
      name: autoId,
      type: tagName === 'div' ? 'workday-custom' : tagName,
      labelText: autoId.replace(/([A-Z])/g, ' $1').trim(), // camelCase to words
      placeholder: el.getAttribute('placeholder') || '',
      automationId: autoId,
      element: el,
    };

    seen.add(descriptor.id);
    fields.push(descriptor);
  }

  return fields;
}

// ─── Build a field descriptor from a DOM element ───────────────────────────────

function buildDescriptor(el) {
  if (!el || isHiddenOrDisabled(el)) return null;

  const id = el.id || el.name || generateFieldId(el);
  const labelText = findLabel(el);

  return {
    id,
    name: el.name || el.id || '',
    type: el.type || el.tagName.toLowerCase(),
    labelText,
    placeholder: el.placeholder || '',
    automationId: el.getAttribute('data-automation-id') || '',
    element: el, // Reference for autofill (not sent to server)
  };
}

// ─── Find label text for an element ───────────────────────────────────────────

function findLabel(el) {
  // 1. Explicit label via for/id
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`);
    if (label) return label.innerText.trim();
  }

  // 2. Wrap in label
  const parentLabel = el.closest('label');
  if (parentLabel) return parentLabel.innerText.trim();

  // 3. aria-label
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');

  // 4. aria-labelledby
  const labelledById = el.getAttribute('aria-labelledby');
  if (labelledById) {
    const labelEl = document.getElementById(labelledById);
    if (labelEl) return labelEl.innerText.trim();
  }

  // 5. Previous sibling text
  let sibling = el.previousElementSibling;
  while (sibling) {
    const text = sibling.innerText?.trim();
    if (text && text.length < 80) return text;
    sibling = sibling.previousElementSibling;
  }

  // 6. Parent's first text node
  const parent = el.parentElement;
  if (parent) {
    const text = parent.innerText?.split('\n')[0]?.trim();
    if (text && text.length < 80 && text !== el.value) return text;
  }

  return el.name || el.id || '';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isHiddenOrDisabled(el) {
  if (el.disabled || el.readOnly) return true;
  const style = window.getComputedStyle(el);
  return style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0';
}

let _fieldCounter = 0;
function generateFieldId(el) {
  return `field-${el.tagName.toLowerCase()}-${_fieldCounter++}`;
}

/**
 * Serialize fields for API — strips DOM element references
 */
export function serializeFields(fields) {
  return fields.map(({ element: _el, ...rest }) => rest);
}
