const TOKEN_KEY = "habitTrackerToken";
const USER_KEY = "habitTrackerUser";
const THEME_KEY = "habitTrackerTheme";

const spinner = document.getElementById("spinner");
const toast = document.getElementById("toast");

const showSpinner = () => spinner && spinner.classList.remove("hidden");
const hideSpinner = () => spinner && spinner.classList.add("hidden");

const showToast = (message, isError = false) => {
  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.style.background = isError ? "#b91c1c" : "";
  toast.classList.remove("hidden");

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.add("hidden");
    toast.style.background = "";
  }, 2800);
};

const setAuthSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

const clearAuthSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

const getToken = () => localStorage.getItem(TOKEN_KEY);
const getUser = () => JSON.parse(localStorage.getItem(USER_KEY) || "null");

const applySavedTheme = () => {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
  }
};

const toggleTheme = () => {
  document.body.classList.toggle("dark-mode");
  localStorage.setItem(THEME_KEY, document.body.classList.contains("dark-mode") ? "dark" : "light");
};

const bindThemeToggle = () => {
  applySavedTheme();
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", toggleTheme);
  }
};

const apiRequest = async (url, options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
};

bindThemeToggle();
