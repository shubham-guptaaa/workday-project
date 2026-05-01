const API_BASE = 'https://workday-project.onrender.com/api';

// state
let authToken = null;
let currentUser = null;
let currentResumeId = null;
let statusPollTimer = null;
let onJobPage = false;

// elements
const views = {
  auth: document.getElementById('view-auth'),
  main: document.getElementById('view-main'),
};

const els = {
  authError: document.getElementById('auth-error'),
  formLogin: document.getElementById('form-login'),
  formRegister: document.getElementById('form-register'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  regName: document.getElementById('reg-name'),
  regEmail: document.getElementById('reg-email'),
  regPassword: document.getElementById('reg-password'),
  btnLogin: document.getElementById('btn-login'),
  btnRegister: document.getElementById('btn-register'),
  btnGotoRegister: document.getElementById('btn-goto-register'),
  btnGotoLogin: document.getElementById('btn-goto-login'),
  userName: document.getElementById('user-name'),
  userEmail: document.getElementById('user-email'),
  userAvatar: document.getElementById('user-avatar'),
  btnLogout: document.getElementById('btn-logout'),
  resumeStatusBadge: document.getElementById('resume-status-badge'),
  resumeDetails: document.getElementById('resume-details'),
  detailName: document.getElementById('detail-name'),
  detailEmail: document.getElementById('detail-email'),
  detailSkills: document.getElementById('detail-skills'),
  btnUploadTrigger: document.getElementById('btn-upload-trigger'),
  resumeFileInput: document.getElementById('resume-file-input'),
  uploadProgress: document.getElementById('upload-progress'),
  progressFill: document.getElementById('progress-fill'),
  uploadStatusText: document.getElementById('upload-status-text'),
  pageStatusBadge: document.getElementById('page-status-badge'),
  fieldCountRow: document.getElementById('field-count-row'),
  fieldCount: document.getElementById('field-count'),
  btnAutofill: document.getElementById('btn-autofill'),
  autofillBtnText: document.getElementById('autofill-btn-text'),
  autofillResult: document.getElementById('autofill-result'),
};

// boot
async function init() {
  authToken = await getStoredToken();
  currentUser = await getStoredUser();

  if (authToken && currentUser) {
    showMainView();
  } else {
    showAuthView();
  }
}

// auth view
function showAuthView() {
  views.auth.classList.remove('hidden');
  views.main.classList.add('hidden');
}

function showMainView() {
  views.auth.classList.add('hidden');
  views.main.classList.remove('hidden');
  populateUserInfo();
  loadResumeStatus();
  checkCurrentPage();
}

// toggle forms
els.btnGotoRegister.onclick = () => {
  els.formLogin.classList.add('hidden');
  els.formRegister.classList.remove('hidden');
  clearAuthError();
};

els.btnGotoLogin.onclick = () => {
  els.formRegister.classList.add('hidden');
  els.formLogin.classList.remove('hidden');
  clearAuthError();
};

// login
els.btnLogin.onclick = async () => {
  const email = els.loginEmail.value.trim();
  const password = els.loginPassword.value;
  if (!email || !password) return showAuthError('Please fill all fields');

  setLoading(els.btnLogin, 'Signing in...');
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!data.success) throw new Error(data.message);

    await storeToken(data.token);
    await storeUser(data.user);
    authToken = data.token;
    currentUser = data.user;
    showMainView();
  } catch (err) {
    showAuthError(err.message);
  } finally {
    resetLoading(els.btnLogin, 'Sign In');
  }
};

// register
els.btnRegister.onclick = async () => {
  const name = els.regName.value.trim();
  const email = els.regEmail.value.trim();
  const password = els.regPassword.value;
  if (!name || !email || !password) return showAuthError('Please fill all fields');

  setLoading(els.btnRegister, 'Creating account...');
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message);

    await storeToken(data.token);
    await storeUser(data.user);
    authToken = data.token;
    currentUser = data.user;
    showMainView();
  } catch (err) {
    showAuthError(err.message);
  } finally {
    resetLoading(els.btnRegister, 'Create Account');
  }
};

// logout
els.btnLogout.onclick = async () => {
  await chrome.runtime.sendMessage({ type: 'CLEAR_TOKEN' });
  authToken = null;
  currentUser = null;
  clearPollTimer();
  showAuthView();
};

// resume status
async function loadResumeStatus() {
  try {
    const res = await apiGet('/resume');
    if (!res.success) {
      setBadge(els.resumeStatusBadge, 'Not uploaded', 'badge-yellow');
      return;
    }

    const { resume } = res;
    currentResumeId = resume._id;

    if (resume.parsingStatus === 'completed') {
      showResumeDetails(resume.parsedData);
    } else if (resume.parsingStatus === 'processing') {
      setBadge(els.resumeStatusBadge, 'Parsing...', 'badge-blue');
      pollResumeStatus(resume._id);
    } else if (resume.parsingStatus === 'failed') {
      setBadge(els.resumeStatusBadge, 'Parse failed', 'badge-red');
    }
  } catch {
    setBadge(els.resumeStatusBadge, 'Error', 'badge-red');
  }
}

function showResumeDetails(parsed) {
  setBadge(els.resumeStatusBadge, 'Ready', 'badge-green');
  els.resumeDetails.classList.remove('hidden');
  els.detailName.textContent = `${parsed.firstName} ${parsed.lastName}`.trim() || '--';
  els.detailEmail.textContent = parsed.email || '--';
  const skills = parsed.skills?.slice(0, 3).join(', ') || '--';
  els.detailSkills.textContent = parsed.skills?.length > 3 ? skills + '...' : skills;
  maybeEnableAutofill();
}

// poll
function pollResumeStatus(resumeId) {
  clearPollTimer();
  statusPollTimer = setInterval(async () => {
    try {
      const res = await apiGet(`/resume/${resumeId}/status`);
      if (res.status === 'completed') {
        clearPollTimer();
        showResumeDetails(res.parsedData);
        hideUploadProgress();
      } else if (res.status === 'failed') {
        clearPollTimer();
        setBadge(els.resumeStatusBadge, 'Parse failed', 'badge-red');
        hideUploadProgress();
      }
    } catch {
      clearPollTimer();
    }
  }, 2000);
}

// upload
els.btnUploadTrigger.onclick = () => els.resumeFileInput.click();

els.resumeFileInput.onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  showUploadProgress('Uploading resume...');

  try {
    const formData = new FormData();
    formData.append('resume', file);

    const res = await fetch(`${API_BASE}/resume/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
      body: formData,
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message);

    els.uploadStatusText.textContent = 'Parsing resume data...';
    setBadge(els.resumeStatusBadge, 'Parsing...', 'badge-blue');
    currentResumeId = data.resumeId;
    pollResumeStatus(data.resumeId);
  } catch (err) {
    hideUploadProgress();
    setBadge(els.resumeStatusBadge, 'Upload failed', 'badge-red');
    console.error(err);
  }

  els.resumeFileInput.value = '';
};

// page detection
async function checkCurrentPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    const JOB_PLATFORMS = /myworkdayjobs\.com|greenhouse\.io|lever\.co|ashbyhq\.com/i;
    onJobPage = JOB_PLATFORMS.test(tab.url || '');

    if (onJobPage) {
      setBadge(els.pageStatusBadge, 'Job page detected', 'badge-green');

      try {
        const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_FIELD_COUNT' });
        if (response?.count > 0) {
          els.fieldCountRow.classList.remove('hidden');
          els.fieldCount.textContent = response.count;
        }
      } catch {
        // content script not injected yet
      }
    } else {
      setBadge(els.pageStatusBadge, 'Not a job page', 'badge-gray');
    }

    maybeEnableAutofill();
  } catch {
    setBadge(els.pageStatusBadge, 'Unknown', 'badge-gray');
  }
}

// autofill
function maybeEnableAutofill() {
  const hasResume = els.resumeStatusBadge.textContent.includes('Ready');
  els.btnAutofill.disabled = !(hasResume && onJobPage);
}

els.btnAutofill.onclick = async () => {
  setLoading(els.btnAutofill, 'Running...', true);
  els.autofillResult.classList.add('hidden');

  const response = await chrome.runtime.sendMessage({ type: 'TRIGGER_AUTOFILL' });

  setTimeout(() => {
    resetLoading(els.btnAutofill, 'Autofill Application', true);
    if (response?.success) {
      showResult('Autofill triggered on page!', 'success');
    }
  }, 500);
};

// ui helpers
function populateUserInfo() {
  if (!currentUser) return;
  els.userName.textContent = currentUser.name;
  els.userEmail.textContent = currentUser.email;
  const initials = currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  els.userAvatar.textContent = initials;
}

function setBadge(el, text, cls) {
  el.textContent = text;
  el.className = `badge ${cls}`;
}

function showAuthError(msg) {
  els.authError.textContent = msg;
  els.authError.classList.remove('hidden');
}

function clearAuthError() {
  els.authError.textContent = '';
  els.authError.classList.add('hidden');
}

function showUploadProgress(msg) {
  els.uploadProgress.classList.remove('hidden');
  els.uploadStatusText.textContent = msg;
}

function hideUploadProgress() {
  els.uploadProgress.classList.add('hidden');
}

function showResult(msg, type) {
  els.autofillResult.textContent = msg;
  els.autofillResult.className = `result-msg ${type}`;
  els.autofillResult.classList.remove('hidden');
  setTimeout(() => els.autofillResult.classList.add('hidden'), 4000);
}

function setLoading(btn, text, isAutofill = false) {
  if (isAutofill) els.autofillBtnText.textContent = text;
  else btn.textContent = text;
  btn.disabled = true;
}

function resetLoading(btn, text, isAutofill = false) {
  if (isAutofill) els.autofillBtnText.textContent = text;
  else btn.textContent = text;
  btn.disabled = false;
  if (isAutofill) maybeEnableAutofill();
}

function clearPollTimer() {
  if (statusPollTimer) { clearInterval(statusPollTimer); statusPollTimer = null; }
}

// api
async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${authToken}` },
  });
  return res.json();
}

// storage
function getStoredToken() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_TOKEN' }, (r) => resolve(r?.token || null));
  });
}

function getStoredUser() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_USER' }, (r) => resolve(r?.user || null));
  });
}

function storeToken(token) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'SET_TOKEN', payload: { token } }, resolve);
  });
}

function storeUser(user) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'SET_USER', payload: { user } }, resolve);
  });
}

init();
