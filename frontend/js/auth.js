const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const redirectIfAuthenticated = () => {
  if (getToken() && !window.location.pathname.includes("dashboard")) {
    window.location.href = "/dashboard.html";
  }
};

if (loginForm) {
  redirectIfAuthenticated();

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showSpinner();

    try {
      const payload = {
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value.trim(),
      };

      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setAuthSession(data.token, data.user);
      showToast("Login successful.");
      window.location.href = "/dashboard.html";
    } catch (error) {
      showToast(error.message, true);
    } finally {
      hideSpinner();
    }
  });
}

if (signupForm) {
  redirectIfAuthenticated();

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showSpinner();

    try {
      const payload = {
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value.trim(),
      };

      const data = await apiRequest("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setAuthSession(data.token, data.user);
      showToast("Account created.");
      window.location.href = "/dashboard.html";
    } catch (error) {
      showToast(error.message, true);
    } finally {
      hideSpinner();
    }
  });
}
