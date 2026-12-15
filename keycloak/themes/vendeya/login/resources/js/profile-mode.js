(() => {
  const storageKey = "vendeya-login-profile";
  const cookieKey = "vendeya_login_profile";
  const profileCopy = {
    seller: "Inicia sesión para ingresar al punto de venta",
    admin: "Inicia sesión para administrar VendeYA"
  };

  const initializeProfileMode = () => {
    const options = Array.from(document.querySelectorAll("[data-profile-mode]"));
    const context = document.querySelector("[data-profile-context]");
    const form = document.getElementById("kc-form-login");

    if (options.length === 0) {
      return;
    }

    const applyProfile = (profile) => {
      const selectedProfile = profile === "admin" ? "admin" : "seller";

      options.forEach((item) => {
        const isSelected = item.dataset.profileMode === selectedProfile;
        item.classList.toggle("is-selected", isSelected);
        item.setAttribute("aria-pressed", String(isSelected));
      });

      document.documentElement.dataset.vendeyaProfile = selectedProfile;
      form?.setAttribute("data-profile-mode", selectedProfile);
      if (context) {
        context.textContent = profileCopy[selectedProfile];
      }
      document.cookie = `${cookieKey}=${selectedProfile}; path=/; SameSite=Lax`;
    };

    let savedProfile = null;
    try {
      savedProfile = window.sessionStorage.getItem(storageKey);
    } catch {
      savedProfile = null;
    }
    const cookieEntry = document.cookie
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${cookieKey}=`));
    const cookieProfile = cookieEntry?.slice(`${cookieKey}=`.length);
    const preferredProfile = cookieProfile === "admin" || cookieProfile === "seller"
      ? cookieProfile
      : savedProfile;
    applyProfile(preferredProfile);

    options.forEach((option) => {
      option.addEventListener("click", () => {
        const profile = option.dataset.profileMode;
        applyProfile(profile);
        try {
          window.sessionStorage.setItem(storageKey, profile);
        } catch {
          // The visual preference remains active for this page when storage is unavailable.
        }
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeProfileMode, { once: true });
  } else {
    initializeProfileMode();
  }
})();
