const STATUS_URL = "./coordination/status.json";

const stateLabel = {
  in_progress: "EN CURSO",
  done: "LISTO",
  blocked: "BLOQUEADO",
  queued: "EN COLA",
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatTime(value) {
  if (!value) return "sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function createPanel() {
  const root = el("aside", "coord-panel");
  root.id = "coord-panel";
  root.setAttribute("aria-live", "polite");

  const toggle = el("button", "coord-toggle", "DESARROLLO · EN VIVO");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "coord-body");

  const body = el("div", "coord-body");
  body.id = "coord-body";
  body.hidden = true;

  const title = el("div", "coord-title", "Implementación en vivo");
  const meta = el("div", "coord-meta", "Sincronizando con Git…");
  meta.dataset.role = "meta";

  const currentTitle = el("div", "coord-section-title", "AHORA");
  const current = el("div", "coord-list");
  current.dataset.role = "current";

  const nextTitle = el("div", "coord-section-title", "SIGUIENTE");
  const next = el("div", "coord-list");
  next.dataset.role = "next";

  const blockersTitle = el("div", "coord-section-title", "BLOQUEOS");
  const blockers = el("div", "coord-list");
  blockers.dataset.role = "blockers";

  const footer = el("div", "coord-footer");
  const branch = el("code", "", "coordination/live-dev");
  branch.dataset.role = "branch";
  footer.append("Rama: ", branch);

  body.append(
    title,
    meta,
    currentTitle,
    current,
    nextTitle,
    next,
    blockersTitle,
    blockers,
    footer
  );

  toggle.addEventListener("click", () => {
    const open = body.hidden;
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    root.classList.toggle("open", open);
  });

  root.append(toggle, body);
  document.body.append(root);
  return root;
}

function renderItems(container, items, kind) {
  container.replaceChildren();

  if (!Array.isArray(items) || items.length === 0) {
    const empty = el(
      "div",
      "coord-empty",
      kind === "blockers" ? "Sin bloqueos reportados." : "Sin tareas registradas."
    );
    container.append(empty);
    return;
  }

  for (const item of items.slice(0, 5)) {
    const row = el("div", "coord-item");

    if (item.state) {
      const status = el(
        "span",
        `coord-badge coord-state-${item.state}`,
        stateLabel[item.state] || String(item.state).toUpperCase()
      );
      row.append(status);
    }

    const copy = el("div", "coord-copy");
    if (item.area || item.agent) {
      copy.append(
        el(
          "div",
          "coord-item-meta",
          [item.area, item.agent].filter(Boolean).join(" · ")
        )
      );
    }
    copy.append(el("div", "coord-item-task", item.task || String(item)));
    row.append(copy);
    container.append(row);
  }
}

async function loadStatus(root) {
  const meta = root.querySelector('[data-role="meta"]');
  try {
    const response = await fetch(`${STATUS_URL}?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const status = await response.json();
    renderItems(root.querySelector('[data-role="current"]'), status.current, "current");
    renderItems(root.querySelector('[data-role="next"]'), status.next, "next");
    renderItems(root.querySelector('[data-role="blockers"]'), status.blockers, "blockers");

    const branch = root.querySelector('[data-role="branch"]');
    branch.textContent = status.branch || "coordination/live-dev";
    meta.textContent = `Actualizado ${formatTime(status.updated_at)}`;
    root.classList.remove("coord-offline");
  } catch (error) {
    meta.textContent = "Estado Git no disponible temporalmente";
    root.classList.add("coord-offline");
  }
}

const root = createPanel();
loadStatus(root);

const refreshTimer = setInterval(() => {
  if (!document.hidden) loadStatus(root);
}, 45000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadStatus(root);
});

window.addEventListener("beforeunload", () => clearInterval(refreshTimer), { once: true });
