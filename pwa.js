(() => {
  "use strict";

  const isAndroid = /Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      try {
        const registration = await navigator.serviceWorker.register(
          "/service-worker.js",
          { updateViaCache: "none" }
        );

        // Procura uma versão nova sempre que a aplicação é aberta.
        await registration.update().catch(error => {
          console.warn("Não foi possível verificar atualizações:", error);
        });

        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      } catch (error) {
        console.warn("Não foi possível ativar o modo de aplicação:", error);
      }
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
  // No Espaço de Trabalho, mantém o botão acima da navegação inferior e atrás do menu Mais.
  if (document.getElementById("mobileNav")) {
    const installPositionStyle = document.createElement("style");
    installPositionStyle.id = "vibe-install-app-positioning";
    installPositionStyle.textContent = `
      @media (max-width: 900px) {
        .vibe-install-app {
          right: 12px !important;
          bottom: calc(82px + env(safe-area-inset-bottom)) !important;
          z-index: 997 !important;
          max-width: calc(100vw - 24px);
        }
      }
    `;
    document.head.appendChild(installPositionStyle);
  }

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
