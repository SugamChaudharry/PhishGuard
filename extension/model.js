export async function loadModel() {
  if (globalThis.__phishguardModel) return globalThis.__phishguardModel;
  const response = await fetch(chrome.runtime.getURL("model.json"));
  if (!response.ok) throw new Error("Model could not be loaded");
  globalThis.__phishguardModel = await response.json();
  return globalThis.__phishguardModel;
}

export function score(features, model) {
  if (model.type === "logistic_regression") {
    let z = model.intercept;
    for (let i = 0; i < features.length; i++) {
      const scaled = (features[i] - model.mean[i]) / model.scale[i];
      z += model.coef[i] * scaled;
    }
    return 1 / (1 + Math.exp(-z));
  }
  throw new Error("Unsupported model type");
}

export function verdict(score, model) {
  if (score >= model.thresholds.red) return "danger";
  if (score >= model.thresholds.yellow) return "warn";
  return "safe";
}
