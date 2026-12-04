export async function loadModel() {
  // Load model.json once and cache it in the worker's global scope.
  // Example: subsequent tab analyses reuse the same trained coefficients.
  if (globalThis.__phishguardModel) return globalThis.__phishguardModel;
  const response = await fetch(chrome.runtime.getURL("model.json"));
  if (!response.ok) throw new Error("Model could not be loaded");
  globalThis.__phishguardModel = await response.json();
  return globalThis.__phishguardModel;
}

export function score(features, model) {
  // Standardize every feature, multiply it by the trained coefficient, and apply
  // the sigmoid function. The result is a probability between 0 and 1.
  // Example: 0.02 is a low risk score and 0.95 is a high risk score.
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

export function explain(features, model) {
  return features.map((value, index) => ({
    name:model.feature_order[index],
    c:model.coef[index] * (value - model.mean[index]) / model.scale[index],
  }))
    .filter(item => item.c > 0)
    .sort((a, b) => b.c - a.c)
    .slice(0, 3)
    .map(item => item.name);
}

export function verdict(score, model) {
  // Compare a probability score against the red and yellow thresholds.
  // Example: 0.0200 is safe when the yellow threshold is 0.0462.
  if (score >= model.thresholds.red) return "danger";
  if (score >= model.thresholds.yellow) return "warn";
  return "safe";
}
