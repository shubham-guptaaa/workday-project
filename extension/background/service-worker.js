const API_BASE = 'https://workday-project.onrender.com/api';

// message router
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { type, payload } = message;

  switch (type) {
    case 'GET_TOKEN':
      chrome.storage.local.get(['authToken'], (result) => {
        sendResponse({ token: result.authToken || null });
      });
      return true;

    case 'SET_TOKEN':
      chrome.storage.local.set({ authToken: payload.token }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'CLEAR_TOKEN':
      chrome.storage.local.remove(['authToken', 'userInfo'], () => {
        sendResponse({ success: true });
      });
      return true;

    case 'GET_USER':
      chrome.storage.local.get(['userInfo'], (result) => {
        sendResponse({ user: result.userInfo || null });
      });
      return true;

    case 'SET_USER':
      chrome.storage.local.set({ userInfo: payload.user }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'FETCH_AUTOFILL_PREVIEW':
      handleAutofillPreview(sendResponse);
      return true;

    case 'MAP_FIELDS':
      handleMapFields(payload.formFields, sendResponse);
      return true;

    case 'TRIGGER_AUTOFILL':
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { type: 'START_AUTOFILL' });
          sendResponse({ success: true });
        }
      });
      return true;

    case 'CONTENT_READY':
      sendResponse({ success: true });
      return true;

    default:
      sendResponse({ error: 'Unknown message type' });
  }
});

// autofill preview
async function handleAutofillPreview(sendResponse) {
  try {
    const token = await getToken();
    if (!token) {
      sendResponse({ success: false, error: 'Not authenticated' });
      return;
    }

    const res = await fetch(`${API_BASE}/autofill/preview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    sendResponse(data);
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

// map fields
async function handleMapFields(formFields, sendResponse) {
  try {
    const token = await getToken();
    if (!token) {
      sendResponse({ success: false, error: 'Not authenticated' });
      return;
    }

    const res = await fetch(`${API_BASE}/autofill/map`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ formFields }),
    });
    const data = await res.json();
    sendResponse(data);
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

// helpers
function getToken() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['authToken'], (result) => {
      resolve(result.authToken || null);
    });
  });
}

chrome.action.onClicked.addListener(() => {});
