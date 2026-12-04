export function makeDecision({iocMatch, modelAvailable, modelScore, model, trusted}) {
  if (iocMatch) {
    return {
      verdict:"danger",
      detectionSource:"threat_intelligence",
      topReasons:["Confirmed exact URL match in local threat intelligence"],
      score:typeof modelScore === "number" ? modelScore : null
    };
  }
  if (!modelAvailable) {
    return {verdict:"unknown", detectionSource:"unavailable", topReasons:["Analysis unavailable"], score:null};
  }
  if (modelScore >= model.thresholds.red) {
    return {verdict:"danger", detectionSource:"machine_learning", topReasons:[], score:modelScore};
  }
  if (modelScore >= model.thresholds.yellow && !trusted) {
    return {verdict:"warn", detectionSource:"machine_learning", topReasons:[], score:modelScore};
  }
  return {verdict:"safe", detectionSource:"machine_learning", topReasons:[], score:modelScore};
}
