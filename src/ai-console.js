const STORAGE = {
  endpoint: "32ai_endpoint_v1",
  token: "32ai_token_v1",
  auto: "32ai_auto_apply_v1",
};

const DEFAULT_LOCAL = "http://127.0.0.1:8765";
let endpoint = localStorage.getItem(STORAGE.endpoint) || "";
let token = localStorage.getItem(STORAGE.token) || "";
let autoApply = localStorage.getItem(STORAGE.auto) !== "0";
let online = false;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function appendMessage(container, role, text) {
  const item = make("div", "ai32-message ai32-" + role);
  item.append(make("div", "ai32-role", role === "user" ? "TÚ" : role === "assistant" ? "32AI" : "SISTEMA"));
  item.append(make("div", "ai32-text", text));
  container.append(item);
  container.scrollTop = container.scrollHeight;
}

function buildUI() {
  const root = make("section", "ai32");
  root.id = "ai32";

  const toggle = make("button", "ai32-toggle");
  toggle.type = "button";
  toggle.innerHTML = "<span class=\"ai32-dot\"></span><strong>32AI</strong><span class=\"ai32-route\">AUTO</span>";

  const panel = make("div", "ai32-panel");
  panel.hidden = true;

  const head = make("div", "ai32-head");
  const titleWrap = make("div");
  titleWrap.append(make("div", "ai32-title", "IA del proyecto"));
  titleWrap.append(make("div", "ai32-status", "Buscando backend…"));

  const settingsBtn = make("button", "ai32-icon-btn", "⚙");
  settingsBtn.type = "button";
  settingsBtn.title = "Configurar endpoint y token";
  head.append(titleWrap, settingsBtn);

  const settings = make("div", "ai32-settings");
  settings.hidden = true;

  const endpointLabel = make("label", "ai32-field");
  endpointLabel.append(make("span", "", "Endpoint"));
  const endpointInput = document.createElement("input");
  endpointInput.type = "url";
  endpointInput.placeholder = "https://...trycloudflare.com";
  endpointInput.value = endpoint;
  endpointLabel.append(endpointInput);

  const tokenLabel = make("label", "ai32-field");
  tokenLabel.append(make("span", "", "Token de sesión"));
  const tokenInput = document.createElement("input");
  tokenInput.type = "password";
  tokenInput.placeholder = "No se guarda en Git";
  tokenInput.value = token;
  tokenLabel.append(tokenInput);

  const autoLabel = make("label", "ai32-check");
  const autoInput = document.createElement("input");
  autoInput.type = "checkbox";
  autoInput.checked = autoApply;
  autoLabel.append(autoInput, document.createTextNode(" Aplicar automáticamente acciones seguras"));

  const saveBtn = make("button", "ai32-save", "Guardar configuración");
  saveBtn.type = "button";
  settings.append(endpointLabel, tokenLabel, autoLabel, saveBtn);

  const messages = make("div", "ai32-messages");
  appendMessage(
    messages,
    "assistant",
    "Puedo ajustar la experiencia al instante y enviar cambios estructurales a la rama de desarrollo cuando el puente 32AI está activo."
  );

  const form = document.createElement("form");
  form.className = "ai32-form";
  const input = document.createElement("textarea");
  input.rows = 2;
  input.maxLength = 12000;
  input.placeholder = "Pide un cambio: más calidad, otro modo, implementar una función…";
  const send = make("button", "ai32-send", "Ejecutar");
  send.type = "submit";
  form.append(input, send);

  panel.append(head, settings, messages, form);
  root.append(toggle, panel);
  document.body.append(root);

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    root.classList.toggle("open", !panel.hidden);
    if (!panel.hidden) input.focus();
  });

  settingsBtn.addEventListener("click", () => {
    settings.hidden = !settings.hidden;
  });

  saveBtn.addEventListener("click", () => {
    endpoint = endpointInput.value.trim().replace(/\/$/, "");
    token = tokenInput.value.trim();
    autoApply = autoInput.checked;
    if (endpoint) localStorage.setItem(STORAGE.endpoint, endpoint);
    else localStorage.removeItem(STORAGE.endpoint);
    if (token) localStorage.setItem(STORAGE.token, token);
    else localStorage.removeItem(STORAGE.token);
    localStorage.setItem(STORAGE.auto, autoApply ? "1" : "0");
    appendMessage(messages, "system", "Configuración local guardada. El token permanece solo en este navegador.");
    probe(root);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    input.value = "";
    appendMessage(messages, "user", message);
    send.disabled = true;
    try {
      await handlePrompt(message, messages, root);
    } finally {
      send.disabled = false;
      input.focus();
    }
  });

  return root;
}

async function loadRuntime() {
  if (endpoint) return endpoint;

  try {
    const response = await fetch("./coordination/runtime.json?t=" + Date.now(), {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const runtime = await response.json();
      if (runtime && typeof runtime.colab_url === "string" && runtime.colab_url) {
        endpoint = runtime.colab_url.replace(/\/$/, "");
        return endpoint;
      }
    }
  } catch {
  }

  endpoint = DEFAULT_LOCAL;
  return endpoint;
}

function headers(useToken = true) {
  const out = { "Content-Type": "application/json", Accept: "application/json" };
  if (useToken && token) out["X-32AI-Token"] = token;
  return out;
}

async function api(path, body, useToken = true) {
  const base = await loadRuntime();
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: headers(useToken),
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const detail = data && (data.detail || data.error);
    throw new Error(detail || "HTTP " + response.status);
  }

  return data;
}

function readPageState() {
  const preset = document.getElementById("preset-select");
  const intensity = document.getElementById("intensity-slider");
  const quality = document.getElementById("quality-select");
  const fps = document.getElementById("fps-val");
  const phase = document.getElementById("phase-name");
  const galaxy = document.getElementById("galaxy-val");
  const hud = document.getElementById("hud");
  const autopilot = document.getElementById("autopilot-btn");

  return {
    preset: preset ? preset.value : null,
    intensity: intensity ? Number(intensity.value) : null,
    quality: quality ? quality.value : null,
    fps: fps ? Number.parseFloat(fps.textContent || "0") : null,
    phase: phase ? phase.textContent : null,
    galaxy: galaxy ? galaxy.textContent : null,
    hudVisible: hud ? !hud.classList.contains("hidden") : null,
    autopilot: autopilot ? /ON/.test(autopilot.textContent || "") : null,
  };
}

function setSelect(id, value) {
  const node = document.getElementById(id);
  if (!node) return false;
  const exists = Array.from(node.options || []).some((option) => option.value === String(value));
  if (!exists) return false;
  node.value = String(value);
  node.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function setRange(id, value) {
  const node = document.getElementById(id);
  if (!node) return false;
  node.value = String(value);
  node.dispatchEvent(new Event("input", { bubbles: true }));
  node.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

async function queueDevTask(instruction) {
  if (!token) {
    throw new Error("La tarea de código necesita el token de sesión 32AI en ⚙.");
  }
  return api(
    "/v1/dev/task",
    {
      instruction,
      source: "web",
      priority: "normal",
      commit: true,
    },
    true
  );
}

async function applyAction(action, messages) {
  if (!action || typeof action !== "object") return;

  if (action.type === "set_preset") {
    if (setSelect("preset-select", action.value)) {
      appendMessage(messages, "system", "Modo aplicado: " + action.value);
    }
    return;
  }

  if (action.type === "set_intensity") {
    if (setRange("intensity-slider", action.value)) {
      appendMessage(messages, "system", "Intensidad aplicada: " + action.value + "%");
    }
    return;
  }

  if (action.type === "set_quality") {
    if (setSelect("quality-select", action.value)) {
      appendMessage(messages, "system", "Calidad aplicada: " + action.value);
    }
    return;
  }

  if (action.type === "toggle_hud") {
    const hud = document.getElementById("hud");
    if (hud) {
      hud.classList.toggle("hidden", !action.value);
      appendMessage(messages, "system", "HUD " + (action.value ? "visible" : "oculto"));
    }
    return;
  }

  if (action.type === "set_autopilot") {
    const button = document.getElementById("autopilot-btn");
    if (button) {
      const current = /ON/.test(button.textContent || "");
      if (current !== action.value) button.click();
      appendMessage(messages, "system", "Piloto automático " + (action.value ? "ON" : "OFF"));
    }
    return;
  }

  if (action.type === "queue_dev_task") {
    const result = await queueDevTask(String(action.instruction || ""));
    const task = result && result.task ? result.task.id : "creada";
    appendMessage(messages, "system", "Tarea Git encolada: " + task);
  }
}

function localFallback(message) {
  const text = message.toLowerCase();
  const actions = [];

  const intensity = text.match(/(?:intensidad|visual)\D{0,12}(\d{1,3})/);
  if (intensity) {
    actions.push({
      type: "set_intensity",
      value: Math.max(0, Math.min(100, Number(intensity[1]))),
    });
  }

  if (/fotorreal|máxima calidad|maxima calidad/.test(text)) {
    actions.push({ type: "set_preset", value: "photoreal" });
    actions.push({ type: "set_quality", value: "1.0" });
  } else if (/cinemat/.test(text)) {
    actions.push({ type: "set_preset", value: "cinematic" });
  } else if (/cósmic|cosmic|psicod/.test(text)) {
    actions.push({ type: "set_preset", value: "cosmic" });
  }

  // Require an explicit direction. Negative or ambiguous phrases must not
  // accidentally activate the pilot ("desactiva" contains "activa").
  if (/\bpiloto\b/.test(text)) {
    const off = /\b(?:apaga|apagar|apagado|desactiva|desactivar|desactivado|off)\b/.test(text);
    const on = /\b(?:enciende|encender|encendido|activa|activar|activado|on)\b/.test(text);
    const negated = /\b(?:no|nunca|sin)\b/.test(text);
    if (!negated && off !== on) actions.push({ type: "set_autopilot", value: on });
  }

  return actions;
}

async function handlePrompt(message, messages, root) {
  try {
    const result = await api(
      "/v1/intent",
      {
        message,
        page_state: readPageState(),
      },
      true
    );

    online = true;
    root.classList.add("online");
    appendMessage(messages, "assistant", result.reply || "Procesado.");

    if (autoApply && Array.isArray(result.actions)) {
      for (const action of result.actions) {
        try {
          await applyAction(action, messages);
        } catch (error) {
          appendMessage(messages, "system", "No pude aplicar una acción: " + error.message);
        }
      }
    } else if (Array.isArray(result.actions) && result.actions.length) {
      appendMessage(messages, "system", "Hay " + result.actions.length + " acciones propuestas; autoaplicación está desactivada.");
    }
    return;
  } catch (error) {
    online = false;
    root.classList.remove("online");
    const fallback = localFallback(message);

    if (fallback.length) {
      if (!autoApply) {
        appendMessage(messages, "assistant", "El backend IA no respondió. El modo local detectó " + fallback.length + " acciones; no las apliqué porque la autoaplicación está desactivada.");
        return;
      }
      appendMessage(messages, "assistant", "El backend IA no respondió; apliqué el motor local de acciones inmediatas.");
      for (const action of fallback) await applyAction(action, messages);
      return;
    }

    appendMessage(
      messages,
      "assistant",
      "El puente 32AI no está activo. Los cambios estructurales necesitan Colab o el servidor local. Detalle: " + error.message
    );
  }
}

async function probe(root) {
  const status = root.querySelector(".ai32-status");
  const route = root.querySelector(".ai32-route");

  try {
    const result = await api("/health", undefined, false);
    online = Boolean(result && result.ok);
    root.classList.toggle("online", online);
    status.textContent = online
      ? "Conectado · " + (result.provider || "backend")
      : "Backend no disponible";
    route.textContent = result.provider ? String(result.provider).toUpperCase() : "ONLINE";
  } catch {
    online = false;
    root.classList.remove("online");
    status.textContent = "Local/Colab desconectado";
    route.textContent = "OFFLINE";
  }
}

const root = buildUI();
loadRuntime().finally(() => probe(root));

setInterval(() => {
  if (!document.hidden) probe(root);
}, 30000);
