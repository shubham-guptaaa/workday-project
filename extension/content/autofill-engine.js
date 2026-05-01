/**
 * Autofill Engine
 * Fills form fields intelligently based on their type.
 * Handles React-controlled inputs (Workday), dropdowns, radios, checkboxes.
 */

/**
 * Fill all fields based on mapping { fieldId: value }
 * @param {Array} fields - Detected field descriptors (with element refs)
 * @param {Object} mapping - { fieldId: value }
 * @returns {{ filled: number, skipped: number, errors: string[] }}
 */
export function fillFields(fields, mapping) {
  const result = { filled: 0, skipped: 0, errors: [] };

  for (const field of fields) {
    const value = mapping[field.id];

    if (value === null || value === undefined || value === '') {
      result.skipped++;
      continue;
    }

    try {
      const filled = fillField(field.element || findElement(field), field.type, value, field.options);
      if (filled) result.filled++;
      else result.skipped++;
    } catch (err) {
      result.errors.push(`${field.id}: ${err.message}`);
      result.skipped++;
    }
  }

  return result;
}

// ─── Fill a single field ───────────────────────────────────────────────────────

function fillField(element, type, value, options) {
  if (!element) return false;

  switch (type) {
    case 'text':
    case 'email':
    case 'tel':
    case 'url':
    case 'number':
    case 'textarea':
      return fillTextInput(element, value);

    case 'select':
      return fillSelect(element, value, options);

    case 'radio':
      return fillRadio(element, value);

    case 'checkbox':
      return fillCheckbox(element, value);

    case 'date':
      return fillDateInput(element, value);

    case 'workday-custom':
      return fillWorkdayCustom(element, value);

    default:
      return fillTextInput(element, value);
  }
}

// ─── Text Input (handles React-controlled inputs) ─────────────────────────────

function fillTextInput(element, value) {
  if (!element) return false;

  element.focus();

  // Native value setter — required for React-controlled inputs (Workday)
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    element.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype,
    'value'
  )?.set;

  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(element, value);
  } else {
    element.value = value;
  }

  // Fire events so React/Angular/Vue pick up the change
  element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
  element.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
  element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
  element.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
  element.blur();

  return true;
}

// ─── Select / Dropdown ────────────────────────────────────────────────────────

function fillSelect(element, value, options) {
  if (!element) return false;

  const valueStr = String(value).toLowerCase().trim();

  // Try exact value match first
  for (const opt of element.options) {
    if (opt.value.toLowerCase() === valueStr) {
      element.value = opt.value;
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
  }

  // Try label match
  for (const opt of element.options) {
    if (opt.text.toLowerCase().includes(valueStr) || valueStr.includes(opt.text.toLowerCase())) {
      element.value = opt.value;
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
  }

  return false;
}

// ─── Radio Buttons ────────────────────────────────────────────────────────────

function fillRadio(element, value) {
  const name = element.name;
  if (!name) return false;

  const radios = document.querySelectorAll(`input[type="radio"][name="${name}"]`);
  const valueStr = String(value).toLowerCase();

  for (const radio of radios) {
    if (
      radio.value.toLowerCase() === valueStr ||
      radio.labels?.[0]?.innerText?.toLowerCase()?.includes(valueStr)
    ) {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
  }

  return false;
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────

function fillCheckbox(element, value) {
  const shouldCheck = value === true || value === 'true' || value === 'yes';
  if (element.checked !== shouldCheck) {
    element.click(); // Simulates real user interaction
  }
  return true;
}

// ─── Date Input ───────────────────────────────────────────────────────────────

function fillDateInput(element, value) {
  // Attempt to convert "May 2020" or "2020" to YYYY-MM-DD
  let dateStr = value;
  try {
    const parsed = new Date(value);
    if (!isNaN(parsed.getTime())) {
      dateStr = parsed.toISOString().split('T')[0];
    }
  } catch {
    // Use value as-is
  }
  return fillTextInput(element, dateStr);
}

// ─── Workday Custom Div-based Fields ─────────────────────────────────────────

function fillWorkdayCustom(element, value) {
  // Workday often uses role="combobox" or contenteditable divs
  const combobox = element.querySelector('[role="combobox"]') || element;
  const editable = element.querySelector('[contenteditable]');

  if (editable) {
    editable.focus();
    editable.innerText = value;
    editable.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  if (combobox.tagName === 'INPUT') {
    return fillTextInput(combobox, value);
  }

  // Try clicking the element then typing
  combobox.click();
  setTimeout(() => {
    const activeInput = document.activeElement;
    if (activeInput && activeInput.tagName === 'INPUT') {
      fillTextInput(activeInput, value);
    }
  }, 300);

  return true;
}

// ─── Locate element if reference lost (after SPA navigation) ─────────────────

function findElement(field) {
  if (field.automationId) {
    return document.querySelector(`[data-automation-id="${field.automationId}"]`);
  }
  if (field.name) {
    return document.querySelector(`[name="${field.name}"]`);
  }
  if (field.id && !field.id.startsWith('field-')) {
    return document.getElementById(field.id);
  }
  return null;
}

// ─── Highlight filled fields (visual feedback) ────────────────────────────────

export function highlightFilledField(element) {
  if (!element) return;
  element.style.transition = 'box-shadow 0.3s ease';
  element.style.boxShadow = '0 0 0 2px #4ade80';
  setTimeout(() => {
    element.style.boxShadow = '';
  }, 2000);
}
