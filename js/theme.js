

function applyTheme(theme) {
  const chosen = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", chosen);
  localStorage.setItem("fitcheck_theme", chosen);
}

function initThemeControls() {
  const savedTheme = localStorage.getItem("fitcheck_theme") || "light";
  applyTheme(savedTheme);

  const themeButtons = document.querySelectorAll('[aria-label="Theme"] .seg-btn');
  if (!themeButtons.length) return;

  themeButtons.forEach((btn) => {
    const isDarkBtn = btn.textContent.trim().toLowerCase() === "dark";
    btn.classList.toggle("is-active", (savedTheme === "dark") === isDarkBtn);

    btn.addEventListener("click", () => {
      themeButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      applyTheme(isDarkBtn ? "dark" : "light");
    });
  });
}

applyTheme(localStorage.getItem("fitcheck_theme") || "light");

document.addEventListener("DOMContentLoaded", initThemeControls);

window.addEventListener("storage", (e) => {
  if (e.key === "fitcheck_theme") {
    applyTheme(e.newValue || "light");
  }
});