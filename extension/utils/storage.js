export const storage = {
  get: (keys) =>
    new Promise((resolve) => chrome.storage.local.get(keys, resolve)),

  set: (items) =>
    new Promise((resolve) => chrome.storage.local.set(items, resolve)),

  remove: (keys) =>
    new Promise((resolve) => chrome.storage.local.remove(keys, resolve)),

  clear: () =>
    new Promise((resolve) => chrome.storage.local.clear(resolve)),
};

// token
export async function getToken() {
  const result = await storage.get(['authToken']);
  return result.authToken || null;
}

export async function setToken(token) {
  await storage.set({ authToken: token });
}

export async function removeToken() {
  await storage.remove(['authToken', 'userInfo']);
}

// user
export async function getUser() {
  const result = await storage.get(['userInfo']);
  return result.userInfo || null;
}

export async function setUser(user) {
  await storage.set({ userInfo: user });
}
