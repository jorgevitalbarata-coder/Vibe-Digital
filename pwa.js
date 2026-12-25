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
    position: "static",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
    minHeight: "42px",
    margin: "10px 0",
    padding: "11px 16px",
    border: "0",
    borderRadius: "999px",
    background: "linear-gradient(100deg,#087bf0,#00a9ed)",
    color: "#fff",
    font: "700 12px/1.3 system-ui,sans-serif",
    whiteSpace: "normal",
    boxShadow: "0 5px 16px rgba(7,29,58,.15)",
    cursor: "pointer"
  });

  // O convite de instalação fica no fluxo normal da página e nunca tapa controlos.
  const workspaceMain = document.querySelector("#appView .main");
  const welcome = workspaceMain?.querySelector(".welcome");
  const publicActions = document.querySelector(".hero-actions");
  if (workspaceMain) {
    if (welcome) welcome.insertAdjacentElement("afterend", installButton);
    else workspaceMain.prepend(installButton);
  } else if (publicActions) {
    publicActions.appendChild(installButton);
  } else {
    document.body.appendChild(installButton);
  }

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
