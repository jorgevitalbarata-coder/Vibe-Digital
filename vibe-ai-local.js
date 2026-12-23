import { CreateMLCEngine, prebuiltAppConfig } from "https://esm.sh/@mlc-ai/web-llm@0.2.87";

const MODEL_ID = "Qwen3-1.7B-q4f16_1-MLC";
let enginePromise = null;

function setStatus(message) {
  const note = document.querySelector(".vibe-ai-demo-note");
  if (note) note.textContent = message;
}

async function getEngine(onProgress) {
  if (!("gpu" in navigator)) {
    throw new Error("Este navegador ou dispositivo não disponibiliza WebGPU. Experimenta um navegador atualizado num dispositivo compatível.");
  }

  if (!prebuiltAppConfig.model_list.some((model) => model.model_id === MODEL_ID)) {
    throw new Error("O modelo Qwen 3 selecionado não está disponível nesta versão do motor.");
  }

  if (!enginePromise) {
    enginePromise = CreateMLCEngine(MODEL_ID, {
      initProgressCallback: (report) => {
        const percent = Number.isFinite(report?.progress)
          ? Math.round(report.progress * 100)
          : null;
        const detail = report?.text || "A preparar o modelo local…";
        onProgress?.(percent === null ? detail : detail + " (" + percent + "%)");
      },
    }).catch((error) => {
      enginePromise = null;
      throw error;
    });
  }

  return enginePromise;
}

window.VibeLocalAI = {
  async ask(messages, onProgress) {
    const engine = await getEngine(onProgress);
    onProgress?.("Modelo carregado. A Vibe IA está a pensar…");
    const result = await engine.chat.completions.create({
      messages,
      temperature: 0.65,
      max_tokens: 600,
      stream: false,
    });
    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("O modelo terminou sem produzir texto.");
    }
    return text.trim();
  },
};

setStatus("Motor local pronto a iniciar. Na primeira utilização, o navegador descarrega o Qwen 3 (cerca de 1–2 GB, dependendo dos ficheiros do modelo) e guarda-o na cache. É necessário WebGPU e espaço livre.");
