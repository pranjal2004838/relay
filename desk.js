"use strict";
// Each browser tab is an independent training session. The sensor and desk
// read the very same Inlet A incident. Manual checks have their own histories.
const key = "relay-desk-v3";
const mobile = matchMedia("(max-width: 790px)");
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const seed = () => [
  {
    number: 103,
    title: "Low pressure at east gate",
    source: "Inlet B",
    stage: "Acknowledged",
    owner: "You",
    start: -280,
    events: [
      { at: -180, detail: "Volunteer accepted the check." },
      { at: -280, detail: "Resident reported low pressure." },
    ],
  },
  {
    number: 102,
    title: "Check rooftop tank valve",
    source: "Inlet C",
    stage: "Escalated",
    owner: "Backup",
    start: -550,
    events: [
      { at: -430, detail: "Backup volunteer alerted." },
      { at: -550, detail: "Caretaker requested a valve check." },
    ],
  },
  {
    number: 101,
    title: "No heartbeat from sensor",
    source: "Inlet B",
    stage: "Resolved",
    owner: "Primary",
    reason: "Signal restored",
    start: -920,
    events: [
      { at: -610, detail: "Signal restored after Wi-Fi recovery." },
      { at: -840, detail: "Primary volunteer accepted." },
      { at: -920, detail: "Last heartbeat expired." },
    ],
  },
];
let extra = seed(),
  next = 105;
try {
  const saved = JSON.parse(sessionStorage.getItem(key));
  if (saved?.state?.logs && Array.isArray(saved.extra)) {
    state = saved.state;
    extra = saved.extra;
    next = saved.next;
  }
} catch {
  $("storage").hidden = false;
}
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify({ state, extra, next }));
  } catch {
    $("storage").hidden = false;
  }
}
function sync() {
  if (state.incident && !state.incident.number)
    state.incident.number = state.incident.id === 1 ? 104 : next++;
  for (const i of extra) {
    if (i.stage === "Open" && state.now >= (i.assigned ?? i.start) + 120) {
      i.owner = "Backup";
      i.stage = "Escalated";
      i.events.unshift({
        at: (i.assigned ?? i.start) + 120,
        detail: "Backup alerted after two minutes.",
      });
    }
  }
  persist();
}
document.addEventListener("relaychange", sync);
document.addEventListener("relayreset", () => {
  extra = seed();
  next = 105;
  params = new URLSearchParams();
  if (inDesk()) writeURL();
});
document.addEventListener("relaytour", () => {
  extra = seed();
  next = 105;
});
const inDesk = () => location.hash.startsWith("#incidents");
const getParams = () => new URLSearchParams(location.hash.split("?")[1] || "");
let params = getParams();
function writeURL(push = false) {
  const tail = params.toString();
  history[push ? "pushState" : "replaceState"](
    null,
    "",
    "#incidents" + (tail ? "?" + tail : ""),
  );
}
const statusOf = (i) =>
  ["Open", "Escalated"].includes(i.stage) ? "Triggered" : i.stage;
const owner = (i) => i.owner || "Primary";
const nameOf = (i) => i.title || "Water detected at shared inlet";
const source = (i) => i.source || "Inlet A";
const all = () => [state.incident, ...state.archive, ...extra].filter(Boolean);
const current = () => all().find((i) => i.number === Number(params.get("id")));
const eventList = (i) =>
  i === state.incident ? state.logs.filter((l) => l.cycle === i.id) : i.events;
const stages = ["All", "Triggered", "Acknowledged", "Resolved"];
const dot = (i) => `<span class="pill ${statusOf(i)}">${statusOf(i)}</span>`;
function visible() {
  const needle = $("search").value.trim().toLowerCase(),
    filter = params.get("status");
  return all()
    .filter(
      (i) =>
        (!filter || statusOf(i) === filter) &&
        (!params.has("mine") || owner(i) === "You") &&
        [nameOf(i), source(i), "#" + i.number, owner(i)]
          .join(" ")
          .toLowerCase()
          .includes(needle),
    )
    .sort(
      (a, b) =>
        (params.has("old") ? 1 : -1) *
        (a.start - b.start || a.number - b.number),
    );
}
function list() {
  const rows = visible();
  $("filters").innerHTML = stages
    .map(
      (label) =>
        `<button aria-pressed="${(params.get("status") || "All") === label}" data-filter="${label}">${label} <small>${all().filter((i) => label === "All" || statusOf(i) === label).length}</small></button>`,
    )
    .join("");
  $("order").textContent = "Created " + (params.has("old") ? "↑" : "↓");
  $("results").innerHTML =
    rows
      .map(
        (i) =>
          `<button class="case cols" data-number="${i.number}" aria-current="${current() === i}">${dot(i)}<span class="subject"><strong>${esc(nameOf(i))}</strong><small>#${i.number} &nbsp;·&nbsp; ${source(i)} &nbsp;·&nbsp; ${owner(i)}</small></span><time>${fmt(i.start).slice(0, 5)}</time></button>`,
      )
      .join("") ||
    '<div class="empty">No matching incidents.<button id="clear">Clear filters</button></div>';
  $("total").textContent = rows.length + " of " + all().length + " incidents";
}
function detail() {
  const i = current(),
    el = $("detail");
  $("desk").classList.toggle("selected", !!i);
  if (!i) {
    el.innerHTML =
      '<div class="empty">Select an incident to review its timeline.</div>';
    return;
  }
  const s = statusOf(i),
    primary = i === state.incident;
  const remaining = (i.assigned ?? i.start) + 120 - state.now;
  const deadline =
    i.stage === "Open"
      ? "Backup in " + Math.floor(remaining / 60) + ":" + pad2(remaining % 60)
      : i.stage === "Escalated"
        ? "Backup alerted"
        : i.stage === "Resolved"
          ? esc(i.reason)
          : "Escalation paused";
  el.innerHTML = `<div class="dtop row"><button id="backList">← Queue</button><span>INCIDENT #${i.number}</span>${dot(i)}</div>
 <h2 id="caseTitle" tabindex="-1">${esc(nameOf(i))}</h2>
 <div class="meta">${source(i)} &nbsp; / &nbsp; ${fmt(i.start)} &nbsp; / &nbsp; ${primary ? "ESP32 simulation" : i.title ? "Manual check" : "Sensor history"}</div>
 <div class="owner row"><b class="avatar">${owner(i)[0]}</b><div><small>Assigned to ${owner(i) === "You" ? "you" : owner(i) + " volunteer"}</small><strong>${deadline}</strong></div></div>
 <div class="row ops">${s !== "Resolved" ? `<button class="primary" id="take">${s === "Triggered" ? "Acknowledge" : "Resolve"}</button><button id="assign">Reassign</button>` : i.archived || (!i.title && !primary) ? "Archived check" : '<button id="undo">Reopen check</button>'}</div>
 ${
   primary
     ? `<div class="evidence"><div class="row"><b>Tap reports</b><a href="#simulator" class="push">Simulator ↗</a></div><div class="taps">${state.taps
         .map((r, n) => {
           const t = r && state.now - r.at < 600 ? r.tap : "Unverified";
           return `<div>Home ${homes[n]}<strong class="${tone(t)}">${t}</strong></div>`;
         })
         .join("")}</div></div>`
     : ""
 }
 <div class="row tl"><h3>Timeline</h3><button class="text push" id="note">＋ Add note</button></div>
 <ol class="activity">${eventList(i)
   .map((e) => `<li><time>${fmt(e.at)}</time>${esc(e.detail)}</li>`)
   .join("")}</ol>`;
}
function paint() {
  $("deskTime").textContent = fmt(state.now);
  list();
  detail();
  guideDesk();
}
function openRow(num, push = true) {
  params.set("id", num);
  writeURL(push);
  paint();
  $("caseTitle")?.focus({ preventScroll: true });
  if (mobile.matches) window.scrollTo(0, 0);
}
function back() {
  const num = params.get("id");
  params.delete("id");
  writeURL();
  paint();
  const row = [...$("results").children].find((b) => b.dataset.number === num);
  (row || $("search")).focus();
}
function route() {
  const active = inDesk();
  halt();
  $("sim").hidden = active;
  $("desk").hidden = !active;
  $("deskLink").classList.toggle("here", active);
  $("simLink").classList.toggle("here", !active);
  document.title = active
    ? "Incidents · Relay"
    : "Relay · Water supply simulator";
  if (active) {
    params = getParams();
    if (!stages.includes(params.get("status"))) params.delete("status");
    $("search").value = (params.get("q") || "").slice(0, 80);
    $("mine").selectedIndex = params.has("mine") ? 1 : 0;
    if (!current() && !mobile.matches && visible().length)
      params.set("id", visible()[0].number);
    paint();
  }
}
function filter(k, v) {
  v ? params.set(k, v) : params.delete(k);
  params.delete("id");
  if (!mobile.matches && visible().length)
    params.set("id", visible()[0].number);
  writeURL();
  paint();
}
$("filters").onclick = (e) => {
  const f = e.target.closest("button")?.dataset.filter;
  if (f) {
    filter("status", f === "All" ? "" : f);
    document.querySelector("#filters [aria-pressed=true]").focus();
  }
};
$("search").oninput = () => filter("q", $("search").value);
$("mine").onchange = () => filter("mine", $("mine").selectedIndex ? "1" : "");
$("order").onclick = () => filter("old", params.has("old") ? "" : "1");
$("results").onclick = (e) => {
  const b = e.target.closest("button");
  if (b?.dataset.number) openRow(b.dataset.number);
  if (b?.id === "clear") {
    params = new URLSearchParams();
    writeURL();
    route();
    $("search").focus();
  }
};
function update(fn) {
  fn();
  render();
  paint();
}
$("jump").onclick = () => update(() => advance(state, 120));
function append(i, text) {
  if (i === state.incident) log(state, text);
  else i.events.unshift({ at: state.now, detail: text });
}
function modal(title, html) {
  $("actionTitle").textContent = title;
  $("actionBody").innerHTML = html;
  $("action").setAttribute("aria-labelledby", "actionTitle");
  $("action").showModal();
}
$("closeAction").onclick = () => $("action").close();
function form(title, fields, label, apply) {
  modal(
    title,
    `<form id="edit">${fields}<p role="alert" id="error"></p><button class="primary">${label}</button></form>`,
  );
  $("edit").onsubmit = (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    for (const k of Object.keys(values)) {
      values[k] = values[k].trim();
      if (!values[k]) {
        $("error").textContent = "Enter a value before saving.";
        return;
      }
    }
    $("action").close();
    update(() => apply(values));
    $("caseTitle")?.focus({ preventScroll: true });
  };
  $("edit").querySelector("input,select").focus();
}
$("declare").onclick = () =>
  form(
    "New incident",
    '<label>Title<input required name="title" maxlength="72" placeholder="Describe what needs checking"></label><label>Source<select name="source"><option>Inlet A</option><option>Inlet B</option><option>Inlet C</option></select></label>',
    "Create incident",
    (v) => {
      const number = next++;
      extra.unshift({
        ...v,
        number,
        start: state.now,
        stage: "Open",
        events: [
          {
            at: state.now,
            detail: "Manual check requested. Primary volunteer notified.",
          },
        ],
      });
      params = new URLSearchParams({ id: number });
      $("search").value = "";
      $("mine").selectedIndex = 0;
      writeURL(true);
    },
  );
$("detail").onclick = (e) => {
  const i = current(),
    id = e.target.closest("button")?.id;
  if (!i) return;
  if (id === "backList") return back();
  if (id === "note")
    return form(
      "Add note",
      '<label>Timeline note<input name="note" required maxlength="160" placeholder="What did you observe?"></label>',
      "Save note",
      (v) => append(i, "Note · " + v.note),
    );
  if (id === "assign")
    return form(
      "Reassign check",
      '<label>Send to<select name="owner">' +
        ["Primary", "Backup", "You"]
          .filter((v) => v !== owner(i))
          .map((v) => "<option>" + v + "</option>")
          .join("") +
        "</select></label>",
      "Reassign",
      (v) => {
        i.owner = v.owner;
        i.assigned = state.now;
        i.stage = v.owner === "Backup" ? "Escalated" : "Open";
        append(i, "Reassigned to " + v.owner + ". Waiting for acceptance.");
      },
    );
  if (id === "undo")
    return update(() => {
      i.stage = "Acknowledged";
      i.reason = "";
      append(i, "Resolution withdrawn. Check reopened.");
    });
  if (id !== "take") return;
  if (i.stage === "Acknowledged")
    return form(
      "Resolve incident",
      '<label>Resolution reason<input required name="reason" maxlength="100" placeholder="What did you verify?"></label><p>This closes the check. Tap reports stay independent.</p>',
      "Resolve incident",
      (v) => {
        if (i === state.incident) closeCheck(state, v.reason);
        else {
          i.stage = "Resolved";
          i.reason = v.reason;
          append(i, "Resolved · " + v.reason);
        }
      },
    );
  update(() => {
    if (i === state.incident) accept(state);
    else {
      i.stage = "Acknowledged";
      i.owner = "You";
      append(i, "You accepted this check. Escalation paused.");
    }
  });
  $("take")?.focus({ preventScroll: true });
};

// Use separate database connections so the browser actually serializes
// competing transactions. Each writer must check the version inside its lock.
function connect() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("relay-conflict-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("checks");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function attempt(db, id, actor) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("checks", "readwrite");
    const table = tx.objectStore("checks");
    let commit = false;
    const read = table.get(id);
    read.onsuccess = () => {
      if (!actor) {
        table.delete(id);
        return;
      }
      if ((read.result?.version ?? 0) !== 0) return;
      table.put({ version: 1, actor }, id);
      commit = true;
    };
    tx.oncomplete = () => resolve({ actor, commit });
    tx.onabort = () => reject(tx.error);
  });
}
async function race(timerFirst = false) {
  modal("Concurrent updates", "<p>Opening three IndexedDB connections…</p>");
  const actors = ["Volunteer A", "Volunteer B", "Backup timer"];
  if (timerFirst) actors.reverse();
  let dbs = [];
  const body = $("actionBody").firstChild;
  try {
    const id = crypto.randomUUID();
    dbs = await Promise.all(actors.map(connect));
    const results = await Promise.all(
      dbs.map((db, j) => attempt(db, id, actors[j])),
    );
    await attempt(dbs[0], id, null);
    if (!body.isConnected) return;
    const wins = results.filter((r) => r.commit);
    if (wins.length !== 1) throw Error("Conflict invariant failed");
    $("actionBody").innerHTML =
      `<p>Three browser transactions start with version 0. The first writer commits version 1. The others must read the new state before retrying.</p>
 <div class="outcomes">${results.map((r) => `<div class="row">${r.actor}<b class="push ${r.commit ? "good" : "neutral"}">${r.commit ? "Committed" : "Stale version"}</b></div>`).join("")}</div>
 <b>1 commit · 2 stale writes rejected</b><p>${wins[0].actor === "Backup timer" ? "The check escalates. Late acknowledgements need a refresh." : "A volunteer owns the check. The timer cannot escalate it."}</p>
 <p>Isolated browser test. The queue stays unchanged.</p><button class="primary" id="again">Run ${timerFirst ? "volunteer" : "timer"} first</button>`;
    $("again").onclick = () => {
      $("action").close();
      race(!timerFirst);
    };
  } catch {
    if (body.isConnected)
      body.textContent =
        "Test unavailable. Allow browser storage and try again. No result recorded.";
  } finally {
    dbs.forEach((db) => db.close());
  }
}
$("race").onclick = () => race();
$("keys").onclick = () => {
  modal(
    "Commands",
    '<p>Use Ctrl or ⌘ + K to open commands. Press Esc to return.</p><div id="menu"></div>',
  );
  for (const [name, k, fn] of [
    [
      "Search incidents",
      "/",
      () => {
        if (mobile.matches) back();
        $("search").focus();
      },
    ],
    ["New incident", "N", () => $("declare").click()],
    ["Advance two minutes", "+2 min", () => $("jump").click()],
    ["Run conflict test", "", () => race()],
    ["Open simulator", "", () => (location.hash = "simulator")],
  ]) {
    const b = document.createElement("button");
    b.innerHTML = name + '<kbd class="push">' + k + "</kbd>";
    b.onclick = () => {
      $("action").close();
      fn();
    };
    $("menu").append(b);
  }
  document.querySelector("#menu button").focus();
};
document.addEventListener("keydown", (e) => {
  if (!inDesk() || document.querySelector("dialog[open]")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("keys").click();
    return;
  }
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const rows = [...document.querySelectorAll(".case")];
  if (e.key === "Escape") {
    if (e.target === $("search")) {
      $("search").blur();
      return;
    }
    back();
    return;
  }
  if (e.target === $("search") && e.key === "Enter" && rows.length) {
    openRow(rows[0].dataset.number);
    return;
  }
  if (
    /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) &&
    !(e.target === $("search") && e.key === "ArrowDown")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    if (mobile.matches) back();
    $("search").focus();
    return;
  }
  if (e.key.toLowerCase() === "n") $("declare").click();
  if (rows.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    const n = rows.indexOf(document.activeElement);
    rows[
      n === -1
        ? 0
        : (n + (e.key === "ArrowUp" ? -1 : 1) + rows.length) % rows.length
    ].focus();
  }
});
window.addEventListener("hashchange", () => {
  if ($("action").open) $("action").close();
  route();
});
$("reset").addEventListener("click", route);
$("deskLink").onclick = (e) => {
  if (inDesk()) {
    e.preventDefault();
    params = new URLSearchParams();
    writeURL();
    route();
  }
};

function guideDesk() {
  const el = $("walk");
  el.hidden = !params.has("walk");
  if (el.hidden) return;
  const i = state.incident;
  let step, txt;
  if (!i || current() !== i) {
    step = 0;
    txt = "Open the active sensor check or restart the walkthrough.";
  } else if (i.stage === "Open") {
    step = 1;
    txt =
      "Home B is dry even though the inlet has water. Advance +2 min to see who takes over.";
  } else if (i.stage === "Escalated") {
    step = 2;
    txt =
      "The backup was alerted. Select Acknowledge to take the check. Watch the tap reports.";
  } else if (i.stage === "Acknowledged") {
    step = 3;
    txt =
      "You own the check. Select Resolve and enter what you verified, for example “Inlet checked”.";
  } else {
    step = 4;
    txt =
      "The check closed. Home B still reports a dry tap. Try Run conflict test below to see what happens when two volunteers respond at once.";
  }
  el.innerHTML =
    "<div><b>" +
    step +
    " / 4</b> &nbsp; " +
    txt +
    '</div><button id="endWalk">Exit</button>';
  $("endWalk").onclick = () => {
    params.delete("walk");
    writeURL();
    guideDesk();
  };
}
$("tourDesk").onclick = () => {
  modal(
    "Walk through incident #104",
    '<p>Follow one inlet alert from escalation to resolution. Starting this exercise resets the simulated queue and sensor readings in this tab.</p><button id="begin" class="primary">Start walkthrough</button>',
  );
  $("begin").onclick = () => {
    $("action").close();
    $("reset").click();
    params = new URLSearchParams({ id: 104, walk: 1 });
    writeURL();
    route();
    window.scrollTo(0, 0);
  };
};
render();
route();
