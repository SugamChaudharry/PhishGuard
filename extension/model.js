export async function loadModel() {
  // Load model.json once and cache it in the worker's global scope.
  // Example: subsequent tab analyses reuse the same trained coefficients.
  if (globalThis.__phishguardModel) return globalThis.__phishguardModel;
  const response = await fetch(chrome.runtime.getURL("model.json"));
  if (!response.ok) throw new Error("Model could not be loaded");
  const model = await response.json();
  validateModel(model);
  globalThis.__phishguardModel = model;
  return model;
}

export function validateModel(model) {
  if (!model || model.type !== "logistic_regression") throw new Error("Unsupported model type");
  if (model.feature_schema_version !== 2) throw new Error("Unsupported feature schema");
  if (!Array.isArray(model.feature_order) || model.feature_order.length !== 27) {
    throw new Error("Model feature count is incompatible");
  }
  for (const key of ["mean", "scale", "coef"]) {
    if (!Array.isArray(model[key]) || model[key].length !== 27) throw new Error(`Invalid model ${key}`);
  }
  if (!model.thresholds || typeof model.thresholds.yellow !== "number" || typeof model.thresholds.red !== "number") {
    throw new Error("Model thresholds are unavailable");
  }
  return true;
}

export function score(features, model) {
  // This is an uncalibrated logistic raw model risk score, not a real-world probability.
  validateModel(model);
  if (!Array.isArray(features) || features.length !== 27) throw new Error("Feature count is incompatible");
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
