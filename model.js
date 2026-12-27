// Virtual clock in seconds. Never use wall time to age simulated evidence.
const homes = ["A", "B", "C"];
const calibration = 450; // illustrative pulses per litre
const initial = () => ({
  now: 0,
  rate: 0,
  online: true,
  heartbeat: 0,
  sequence: 0,
  sent: 0,
  running: false,
  incident: null,
  counter: 0,
  logs: [],
  archive: [],
  taps: [null, null, null],
  lastEvent: null,
  lastState: null,
  history: Array(32).fill(0),
  queued: 0,
});
function log(s, detail) {
  s.logs.unshift({ at: s.now, detail, cycle: s.incident?.id });
  s.logs.length = Math.min(s.logs.length, 80);
}
function inletStatus(s) {
  if (s.now - s.heartbeat >= 30) return "Unknown";
  if (!s.online) return "Signal lost";
  return s.running ? "Flow detected" : "No flow detected";
}
function advance(s, seconds) {
  const i = s.incident,
    end = s.now + seconds;
  if (i && i.stage === "Open" && end >= (i.assigned ?? i.start) + 120) {
    s.now = (i.assigned ?? i.start) + 120;
    i.stage = "Escalated";
    i.owner = "Backup";
    log(s, "No acknowledgement in 2 min. Backup volunteer alerted.");
  }
  if (!s.online && s.now < s.heartbeat + 30 && end >= s.heartbeat + 30) {
    s.now = s.heartbeat + 30;
    log(s, "Heartbeat expired. Inlet status is unknown.");
  }
  s.logs.sort((a, b) => b.at - a.at);
  s.now = end;
  if (s.online) s.heartbeat = end;
}
function receive(s, e) {
  if (s.lastEvent && e.seq <= s.lastEvent.seq) {
    log(s, "Duplicate packet #" + e.seq + " ignored. No extra alert.");
    return;
  }
  s.lastEvent = e;
  if (s.lastState === e.flow) return;
  s.lastState = e.flow;
  if (!e.flow) {
    log(s, "Flow stopped at the inlet. Check each tap separately.");
    return;
  }
  s.taps = [null, null, null];
  if (s.incident && s.incident.stage !== "Resolved") {
    log(s, "Flow resumed. Grouped with the active check, no repeat alert.");
    return;
  }
  if (s.incident)
    s.archive.unshift({
      ...s.incident,
      events: s.logs.filter((l) => l.cycle === s.incident.id),
    });
  s.incident = { id: ++s.counter, stage: "Open", start: s.now };
  s.sent += homes.length;
  log(s, "Sustained flow at Inlet A. Three simulated notices sent.");
}
// Apply three consecutive 2-second windows. Separate on/off thresholds
// avoid repeated transitions when a reading hovers around the boundary.
function sample(s, rate, burst = false) {
  const pulses = Math.round((rate * calibration * 2) / 60);
  const series = burst ? [pulses, 0, 0] : [pulses, pulses, pulses];
  for (const n of series) {
    advance(s, 2);
    s.history.push(n);
    s.history.shift();
  }
  s.rate = (series[2] * 60) / (calibration * 2);
  if (series.every((n) => n >= 30)) s.running = true;
  if (series.every((n) => n <= 12)) s.running = false;
  const event = {
    seq: ++s.sequence,
    time: s.now,
    flow: s.running,
    pulses: series,
  };
  if (burst)
    log(s, "Two-second pulse rejected. Three matching samples required.");
  if (s.online) receive(s, event);
  else s.queued++;
}
function disconnect(s) {
  s.online = false;
  log(s, "Wi-Fi lost. New readings stay on the device.");
  advance(s, 30);
}
function reconnect(s) {
  s.online = true;
  s.heartbeat = s.now;
  if (s.queued)
    log(
      s,
      s.queued + " offline packet(s) archived without sending old alerts.",
    );
  s.queued = 0;
  log(s, "Heartbeat restored. Checking three fresh samples.");
  sample(s, s.rate);
}
function report(s, home, tap) {
  s.taps[home] = tap ? { tap, at: s.now } : null;
  log(s, "Home " + homes[home] + " · " + (tap || "Report withdrawn") + ".");
}
function accept(s) {
  if (!["Open", "Escalated"].includes(s.incident?.stage)) return;
  log(s, "You accepted the check. Escalation paused.");
  s.incident.stage = "Acknowledged";
  s.incident.owner = "You";
}
function closeCheck(s, reason) {
  if (s.incident?.stage !== "Acknowledged" || !reason) return;
  s.incident.stage = "Resolved";
  s.incident.reason = reason;
  log(s, "Check closed · " + reason + ".");
}
function morning() {
  const s = initial();
  log(s, "Inlet A online. Waiting for sustained flow.");
  sample(s, 8.4);
  advance(s, 15);
  report(s, 0, "Flowing");
  advance(s, 9);
  report(s, 1, "Still dry");
  return s;
}
if (typeof module !== "undefined")
  module.exports = {
    initial,
    morning,
    receive,
    advance,
    sample,
    inletStatus,
    report,
    accept,
    closeCheck,
    disconnect,
    reconnect,
  };
