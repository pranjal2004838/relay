"use strict";
const $ = (id) => document.getElementById(id);
const icons = {
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 1-1 2m0 3v.1",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  play: "M6 4l14 8-14 8z",
  map: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  house: "M3 10l9-8 9 8v11h-6v-7H9v7H3Z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
  chip: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
  wifi: "M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-4 8 0M12 20h.1",
  repeat:
    "M3 11a7 7 0 0 1 7-6h10l-3-3m3 3-3 3M21 13a7 7 0 0 1-7 6H4l3 3m-3-3 3-3",
  down: "M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5",
  bell: "M4 17h16l-2-5V9a6 6 0 0 0-12 0v3zM10 20q2 3 4 0",
};
const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[name] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const fmt = (t) => new Date((19914 + t) * 1000).toISOString().slice(11, 19);
const pad2 = (n) => String(n).padStart(2, "0");
const tone = (t) =>
  t === "Flowing" ? "good" : t === "Still dry" ? "warn" : "neutral";
let state = morning(),
  timer = null;
function badge(el, text, kind) {
  el.className = "pill " + kind;
  el.textContent = text;
}
const choices = ["Flowing", "Still dry", "Clear"];
homes.forEach((home, index) => {
  const row = document.createElement("div");
  row.className = "report row";
  row.innerHTML =
    "<strong>Home " +
    home +
    '</strong><span class="pill"></span><span class="sub"></span><div class="actions row push"></div>';
  choices.forEach((label, k) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.setAttribute("aria-label", label + " for Home " + home);
    button.onclick = () =>
      manual(() => report(state, index, k === 2 ? null : label));
    row.lastChild.append(button);
  });
  $("reports").append(row);
});
function households(s) {
  let count = 0;
  [...$("reports").children].forEach((row, j) => {
    const r = s.taps[j],
      valid = r && s.now - r.at < 600;
    const t = valid ? r.tap : "Unverified";
    if (valid) count++;
    badge(row.children[1], t, tone(t));
    row.children[2].textContent = r
      ? valid
        ? fmt(r.at)
        : "Expired"
      : "No report";
    row.querySelectorAll("button").forEach((b, k) => {
      if (k < 2) {
        b.setAttribute("aria-pressed", String(choices[k] === t));
        b.className = choices[k] === t ? tone(t) : "";
      } else b.disabled = !r;
    });
    $("pin" + j).setAttribute(
      "fill",
      { good: "#008570", warn: "#da751e", neutral: "#839caf" }[tone(t)],
    );
  });
  $("checked").textContent = count + " of 3 checked";
}
function sensor(s) {
  const active = s.online && s.running;
  badge(
    $("status"),
    inletStatus(s),
    active ? "good" : s.online ? "neutral" : "warn",
  );
  $("stream").style.opacity = active ? "1" : "0";
  $("trunk").style.opacity = active ? "1" : "0";
  $("led").setAttribute("fill", s.online ? "#87ffc5" : "#ffb35e");
  $("wifi").style.opacity = s.online ? "1" : ".2";
  $("rate").value = s.rate;
  $("value").textContent = s.rate.toFixed(1);
  $("spark").innerHTML = s.history
    .map((p, n) => {
      const h = Math.max(2, Math.min(p * 0.224, 51));
      return (
        '<rect x="' +
        n * 4.4 +
        '" y="' +
        (52 - h) +
        '" width="3" height="' +
        h +
        '" rx="1.5" fill="' +
        (p ? "#168f80" : "#aecdc7") +
        '"/>'
      );
    })
    .join("");
  $("samples").textContent =
    "Pulses / 2s · " +
    s.history.slice(-3).join(" / ") +
    "  ·  " +
    (s.online ? "#" + s.sequence : s.queued + " queued");
  $("signal").setAttribute("aria-checked", String(s.online));
  $("signal").firstElementChild.textContent = s.online ? "Online" : "Offline";
  $("replay").disabled = !s.lastEvent || !s.online;
  const msg = !s.online
    ? "Sensor offline. Inlet status unknown. Keep your usual checks."
    : active
      ? "Water detected at Inlet A. Check your own tap before preparing to fill."
      : "No sustained flow here. A closed inlet valve can also cause this reading.";
  $("notice").innerHTML = "<i>" + icon("bell") + "</i><span>" + msg + "</span>";
}
function check(s) {
  const i = s.incident,
    stage = i?.stage || "Idle";
  badge(
    $("stage"),
    stage,
    stage === "Escalated" ? "warn" : stage === "Open" ? "neutral" : "good",
  );
  $("instruction").textContent = {
    Idle: "Start steady flow to simulate an alert.",
    Open: "Accept the inlet check or advance two minutes to alert the backup volunteer.",
    Escalated:
      "The primary volunteer did not respond. Accept as the backup volunteer.",
    Acknowledged:
      "You own this check. Resolving it leaves household reports unchanged.",
    Resolved: "Check closed. A new flow cycle will open another check.",
  }[stage];
  $("sent").textContent = s.sent;
  const left = i ? Math.max(0, (i.assigned ?? i.start) + 120 - s.now) : 0;
  $("timer").innerHTML =
    stage === "Open"
      ? "Backup in<strong>" +
        pad2(Math.floor(left / 60)) +
        ":" +
        pad2(left % 60) +
        "</strong>"
      : "Check ID<strong>" + (i ? "#" + i.id : "—") + "</strong>";
  $("ack").hidden = !["Escalated", "Open"].includes(stage);
  $("ack").textContent =
    stage === "Escalated" ? "Accept as backup" : "Acknowledge";
  $("resolve").hidden = stage !== "Acknowledged";
}
function render() {
  document.dispatchEvent(new Event("relaychange"));
  $("time").textContent = fmt(state.now);
  sensor(state);
  households(state);
  check(state);
  $("events").replaceChildren(
    ...state.logs.map((l) => {
      const li = document.createElement("li"),
        stamp = document.createElement("time");
      stamp.textContent = fmt(l.at);
      li.append(stamp, l.detail);
      return li;
    }),
  );
}
function score() {
  const seen = Number($("seen").value),
    end = Math.max(38, seen + 3) + 12;
  $("seenAt").textContent = "05:" + seen;
  $("result").className = end <= 55 ? "good" : "warn";
  $("result").textContent =
    end < 55
      ? "In time. Filling finishes with " + (55 - end) + " min to spare."
      : end === 55
        ? "Just in time. Filling finishes at 05:55."
        : "Too late. You need " + (end - 55) + " more min to finish.";
}
function halt(keep = false) {
  clearInterval(timer);
  timer = null;
  $("play").lastElementChild.textContent = "Run demo";
  $("guide").hidden = !keep;
}
function manual(fn) {
  halt();
  $("feedback").hidden = true;
  fn();
  render();
}
function showFeedback(msg) {
  $("feedback").textContent = msg;
  $("feedback").hidden = false;
}
$("info").onclick = () => {
  halt();
  $("help").showModal();
};
$("dismiss").onclick = () => $("help").close();
$("reset").onclick = () =>
  manual(() => {
    state = morning();
    document.dispatchEvent(new Event("relayreset"));
    $("reason").value = "";
    $("seen").value = 36;
    score();
  });
$("forward").onclick = () => manual(() => advance(state, 120));
$("start").onclick = () => manual(() => sample(state, 8.4));
$("stop").onclick = () => manual(() => sample(state, 0));
$("burst").onclick = () =>
  manual(() => {
    if (state.running) sample(state, 0);
    sample(state, 10, true);
    showFeedback(
      "Test burst from rest. Only one high sample, so no new alert.",
    );
  });
$("rate").oninput = () => {
  $("value").textContent = Number($("rate").value).toFixed(1);
  halt();
};
$("rate").onchange = () => manual(() => sample(state, Number($("rate").value)));
$("signal").onclick = () =>
  manual(() => (state.online ? disconnect(state) : reconnect(state)));
$("replay").onclick = () =>
  manual(() => {
    receive(state, state.lastEvent);
    showFeedback(state.logs[0].detail);
  });
$("ack").onclick = () => manual(() => accept(state));
$("resolve").onsubmit = (e) => {
  e.preventDefault();
  manual(() => {
    closeCheck(state, $("reason").value);
    $("reason").value = "";
  });
};
$("seen").oninput = score;
$("export").onclick = () => {
  const csv = [
    "Virtual time,Event",
    ...state.logs
      .slice()
      .reverse()
      .map((l) => fmt(l.at) + ',"' + l.detail.replaceAll('"', '""') + '"'),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "Relay-simulation.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const tour = [
  [
    "A brief burst fails the three-sample test. No notices go out.",
    (s) => sample(s, 10, true),
  ],
  [
    "Steady water opens a check. Three homes get a simulated notice.",
    (s) => sample(s, 8.4),
  ],
  [
    "Home A has water. Home B is dry. Home C is still unverified.",
    (s) => {
      advance(s, 15);
      report(s, 0, "Flowing");
      report(s, 1, "Still dry");
    },
  ],
  [
    "Same packet, same ID. Relay ignores the retry and sends no extra notices.",
    (s) => receive(s, s.lastEvent),
  ],
  [
    "Two minutes pass. Nobody accepted, so the backup gets the check.",
    (s) => advance(s, 120),
  ],
  [
    "The backup accepts. The reports at all three homes stay independent.",
    accept,
  ],
  [
    "No heartbeat for 30 seconds. Relay now shows unknown, even as the sensor reads flow.",
    disconnect,
  ],
  [
    "Flow stops offline. The backlog is archived and a fresh sample confirms the stop.",
    (s) => {
      sample(s, 0);
      reconnect(s);
      closeCheck(s, "Inlet checked");
    },
  ],
];
$("play").onclick = () => {
  if (timer) {
    halt();
    return;
  }
  state = initial();
  document.dispatchEvent(new Event("relaytour"));
  let pos = 0;
  $("feedback").hidden = true;
  $("reason").value = "";
  $("guide").hidden = false;
  $("play").lastElementChild.textContent = "End demo";
  const step = () => {
    const [caption, act] = tour[pos++];
    act(state);
    render();
    $("guide").textContent = pos + " / " + tour.length + "   ·   " + caption;
    if (pos === tour.length) halt(true);
  };
  step();
  timer = setInterval(step, 3800);
};
render();
score();
