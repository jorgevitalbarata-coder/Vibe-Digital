(() => {
  "use strict";

  const isAndroid = /Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/service-worker.js").catch(error => {
        console.warn("Não foi possível ativar o modo de aplicação:", error);
      });
    });
  }

  if (!isAndroid || isStandalone) return;

  const installButton = document.createElement("button");
  installButton.type = "button";
  installButton.className = "vibe-install-app";
  installButton.textContent = "Instalar Vibe Digital";
  installButton.setAttribute("aria-label", "Instalar a aplicação Vibe Digital");
  Object.assign(installButton.style, {
    position: "fixed",
    right: "16px",
    bottom: "16px",
    zIndex: "9999",
    border: "0",
    borderRadius: "999px",
    padding: "13px 18px",
    background: "linear-gradient(100deg,#087bf0,#00a9ed)",
    color: "#fff",
    font: "700 13px system-ui,sans-serif",
    boxShadow: "0 8px 24px rgba(7,29,58,.25)",
    cursor: "pointer"
  });
  document.body.appendChild(installButton);

  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    installButton.textContent = "Instalar Vibe Digital";
  });

  installButton.addEventListener("click", async () => {
    if (!installPrompt) {
      window.alert("Para instalar: abre o menu ⋮ do Chrome e escolhe «Instalar aplicação» ou «Adicionar ao ecrã principal».");
      return;
    }

    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.remove();
  });

  window.addEventListener("appinstalled", () => installButton.remove());
})();