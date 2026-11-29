const $ = (id) => document.getElementById(id);
const auditForm = $("audit-form");
const preflightForm = $("preflight-form");
const resultShell = document.querySelector(".result-shell");
const resultContent = $("result-content");
const resultTitle = $("result-title");
const resultSubtitle = $("result-subtitle");
const resultTag = $("result-tag");
const liveMessage = $("live-message");
const rawOutput = $("raw-output");
const rawCode = $("raw-code");
const rawLabel = $("raw-label");
const preflightResult = $("preflight-result");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let pending = false;

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtP(p) {
  if (typeof p !== "number") return "n/a";
  if (p < 0.000001) return "<1e-6";
  return p < 0.0001 ? p.toExponential(1) : p.toFixed(4);
}

function pct(value) {
  return typeof value === "number" ? `${(value * 100).toFixed(1)}%` : "n/a";
}

function setFieldError(id, message) {
  const input = $(id);
  const error = $(id + "-error");
  if (!input || !error) return;
  if (message) {
    input.setAttribute("aria-invalid", "true");
    error.textContent = message;
    error.hidden = false;
  } else {
    input.removeAttribute("aria-invalid");
    error.textContent = "";
    error.hidden = true;
  }
}

function clearFieldErrors() {
  setFieldError("environment", "");
  setFieldError("experiment", "");
}

function liveFlags() {
  clearFieldErrors();
  let valid = true;
  const environment = $("environment").value.trim();
  const experiment = $("experiment").value.trim();
  if (!environment) {
    setFieldError("environment", "Add the environment key, or use the demo below.");
    valid = false;
  }
  if (!experiment) {
    setFieldError("experiment", "Add the experiment id, or use the demo below.");
    valid = false;
  }
  if (!valid) {
    $("environment").focus();
    return null;
  }
  const flags = {
    environment,
    experiment,
    json: true,
  };
  const apiUrl = $("api-url").value.trim();
  const token = $("token").value;
  if (apiUrl) flags["api-url"] = apiUrl;
  if (token) flags.token = token;
  return flags;
}

async function invoke(command, flags) {
  const response = await fetch("/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command, flags }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `The console returned ${response.status}.`);
  }
  return data;
}

function setPending(button, label) {
  pending = true;
  if (button) {
    if (button.dataset.original === undefined) button.dataset.original = button.textContent;
    button.setAttribute("aria-disabled", "true");
    button.textContent = label;
  }
}

function clearPending(button) {
  pending = false;
  if (button) {
    button.removeAttribute("aria-disabled");
    button.textContent = button.dataset.original || "Run check";
    delete button.dataset.original;
  }
}

function showSkeleton() {
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = "running";
  resultTitle.textContent = "Result";
  resultSubtitle.textContent = "Reading the experiment…";
  resultContent.innerHTML = `
    <div class="skeleton-grid" aria-hidden="true">
      <div class="skeleton-line tall"></div>
      <div class="skeleton-line wide"></div>
      <div class="skeleton-line mid"></div>
      <div class="skeleton-line wide"></div>
    </div>`;
  rawOutput.hidden = true;
}

function setRaw(text, label) {
  rawCode.textContent = text;
  rawLabel.textContent = label;
  rawOutput.hidden = false;
}

function ledgerRow(name, state, value) {
  return `<div class="ledger-row" data-state="${esc(state)}">
    <span class="ledger-name">${esc(name)}</span>
    <span class="ledger-mark" aria-hidden="true"></span>
    <span class="ledger-value">${esc(value)}</span>
  </div>`;
}

function renderCheck(stdout) {
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new Error("The console returned text instead of a result. Check the raw output.");
  }
  const verdict = result.verdict || "INCONCLUSIVE";
  const tone = verdict === "TRUSTWORTHY" ? "good" : verdict === "INVALID" ? "bad" : "warn";
  const inference = result.inference;

  const freshness = result.lastErrorAt
    ? ["fail", `refresh failed ${result.lastErrorAt}`]
    : result.asOf
      ? ["pass", `as of ${result.asOf}`]
      : ["hold", "fixture / no timestamp"];
  const srm = typeof result.srm === "number"
    ? [result.srm > 0.001 ? "pass" : "fail", `p = ${fmtP(result.srm)}`]
    : ["hold", "not evaluated"];
  const quarantine = typeof result.quarantined === "number"
    ? [result.quarantined === 0 ? "pass" : "hold", `${result.quarantined} quarantined`]
    : ["hold", "not available"];
  const interval = inference
    ? [verdict === "TRUSTWORTHY" ? "pass" : "hold", `${pct(inference.ciLow)} to ${pct(inference.ciHigh)}`]
    : ["hold", "withheld"];

  const metrics = [];
  if (inference) {
    metrics.push(["Lift", pct(inference.lift)]);
    metrics.push(["95% interval", `${pct(inference.ciLow)} to ${pct(inference.ciHigh)}`]);
    metrics.push(["Chance to win", pct(inference.chanceToWin)]);
  }
  metrics.push(["SRM p", fmtP(result.srm)]);
  if (typeof result.expectedLoss === "number") {
    metrics.push(["Expected loss", `${(result.expectedLoss * 100).toFixed(2)}% of lift`]);
  }

  resultShell.dataset.verdict = verdict;
  resultTag.textContent = `exit ${result.exitCode ?? 0}`;
  resultTitle.textContent = "Verdict";
  resultSubtitle.textContent = result.featureName ? `Flag: ${result.featureName}` : "Audit complete";
  resultContent.innerHTML = `
    <div class="verdict-line">
      <p class="verdict-word ${tone}">${esc(verdict)}</p>
      <span class="verdict-meta">${esc(result.control || "control")} → ${esc(result.treatment || "variant")}</span>
    </div>
    <div class="ledger">
      ${ledgerRow("Freshness", ...freshness)}
      ${ledgerRow("Split", ...srm)}
      ${ledgerRow("Quarantine", ...quarantine)}
      ${ledgerRow("Interval", ...interval)}
    </div>
    <dl class="metric-grid">
      ${metrics.map(([name, value]) => `<div class="metric"><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join("")}
    </dl>
    ${result.reasons?.length
      ? `<ul class="reasons">${result.reasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul>`
      : ""}`;
  setRaw(stdout, "json");
  return verdict;
}

function renderExposures(stdout) {
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    throw new Error("The console returned text instead of an exposure report.");
  }
  const variants = Object.entries(report.perVariant || {});
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = "exposures";
  resultTitle.textContent = "Exposures";
  resultSubtitle.textContent = report.asOf ? `As of ${report.asOf}` : "Current exposure snapshot";
  resultContent.innerHTML = `
    <div class="ledger">
      ${variants.map(([name, count]) => ledgerRow(name, "pass", `${count} exposures`)).join("")}
      ${ledgerRow("Excluded", report.excluded ? "hold" : "pass", `${report.excluded || 0} identities`)}
      ${ledgerRow("Buckets", "hold", `${report.buckets || 0} time buckets`)}
    </div>
    <p class="verdict-meta">Flagsmith quarantines identities exposed to more than one variant. A small share is normal; a growing share makes check return INVALID.</p>`;
  setRaw(stdout, "json");
}

function renderTextResult(stdout, title) {
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = title.toLowerCase();
  resultTitle.textContent = title;
  resultSubtitle.textContent = "Read the output below.";
  const firstLine = stdout.split("\n")[0] || "";
  resultContent.innerHTML = `<p class="verdict-word warn">${esc(firstLine)}</p>`;
  setRaw(stdout, "text");
}

async function runDemo(kind, button) {
  if (pending) return;
  showSkeleton();
  liveMessage.textContent = "";
  setPending(button, "Loading…");
  try {
    if (kind === "exposures") {
      const result = await invoke("exposures", { demo: true, json: true });
      renderExposures(result.stdout);
      liveMessage.textContent = "Deterministic exposure fixture loaded.";
    } else {
      const result = await invoke("check", { demo: true, scenario: kind, json: true });
      const verdict = renderCheck(result.stdout);
      liveMessage.textContent = `Demo loaded: ${verdict}. No Flagsmith instance was contacted.`;
    }
  } catch (error) {
    resultTag.textContent = "error";
    resultTitle.textContent = "Could not load the demo";
    resultContent.innerHTML = `<p class="error-text">${esc(error.message)}</p>`;
    liveMessage.textContent = "Check that the local console is running and try again.";
  } finally {
    clearPending(button);
  }
}

auditForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  const button = event.submitter;
  const action = button?.dataset.action || "check";
  const flags = liveFlags();
  if (!flags) return;
  showSkeleton();
  liveMessage.textContent = "";
  setPending(button, action === "check" ? "Checking…" : "Reading…");
  try {
    const result = await invoke(action, flags);
    if (action === "check") {
      const verdict = renderCheck(result.stdout);
      liveMessage.textContent = `Verdict: ${verdict}.`;
    } else {
      renderExposures(result.stdout);
      liveMessage.textContent = "Exposures loaded.";
    }
  } catch (error) {
    resultTag.textContent = "error";
    resultTitle.textContent = "Audit failed";
    resultSubtitle.textContent = "The audit did not complete.";
    resultContent.innerHTML = `<p class="error-text">${esc(error.message)}</p>`;
    liveMessage.textContent = "Check the API URL, environment key and token, then run again.";
  } finally {
    clearPending(button);
  }
});

preflightForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  const button = event.submitter;
  const error = $("preflight-error");
  error.hidden = true;
  const values = {
    baseline: Number($("baseline").value),
    mde: Number($("mde").value),
    traffic: Number($("traffic").value),
    "days-until": Number($("days-until").value),
  };
  if (Object.values(values).some((value) => !Number.isFinite(value) || value <= 0) || values.baseline >= 100 || values.mde >= 100) {
    error.textContent = "Use positive numbers below 100 for rates and positive counts for traffic and days.";
    error.hidden = false;
    return;
  }
  const flags = {
    baseline: values.baseline / 100,
    mde: values.mde / 100,
    traffic: values.traffic,
    "days-until": values["days-until"],
  };
  setPending(button, "Estimating…");
  try {
    const result = await invoke("preflight", flags);
    preflightResult.textContent = result.stdout;
    renderTextResult(result.stdout, "Preflight");
  } catch (err) {
    error.textContent = err.message;
    error.hidden = false;
  } finally {
    clearPending(button);
  }
});

document.querySelectorAll("[data-demo]").forEach((button) => {
  button.addEventListener("click", () => runDemo(button.dataset.demo, button));
});

$("copy-raw").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText(rawCode.textContent);
    button.textContent = "Copied";
    setTimeout(() => { button.textContent = "Copy"; }, 1200);
  } catch {
    button.textContent = "Select text";
  }
});

async function readConfig() {
  try {
    const response = await fetch("/api/config");
    const config = await response.json();
    if (config.apiUrl) $("api-url").value = config.apiUrl;
    $("config-state").textContent = config.tokenConfigured
      ? "Server token ready"
      : "Token supplied per request";
    document.querySelector(".status-dot").classList.add("ready");
  } catch {
    $("config-state").textContent = "Local configuration unavailable";
  }
}

function revealOnScroll() {
  const items = document.querySelectorAll(".reveal");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach((item) => observer.observe(item));
}

readConfig();
revealOnScroll();
