const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  initial,
  morning,
  sample,
  receive,
  advance,
  inletStatus,
  accept,
  closeCheck,
  report,
  disconnect,
  reconnect,
} = require("./model.js");

test("brief burst never opens a check", () => {
  const s = initial();
  sample(s, 10, true);
  assert.equal(s.sent, 0);
  assert.equal(s.running, false);
});
test("hysteresis at the boundaries and grouping during a check", () => {
  const s = initial();
  sample(s, 1.8);
  assert.equal(s.running, false);
  sample(s, 2);
  assert.equal(s.running, true);
  sample(s, 1.2);
  assert.equal(s.running, true);
  sample(s, 0.8);
  assert.equal(s.running, false);
  sample(s, 10);
  assert.equal(s.sent, 3);
});
test("duplicate, delayed packet and repeated flow do not repeat notices", () => {
  const s = morning(),
    old = s.lastEvent;
  receive(s, old);
  sample(s, 8);
  sample(s, 0);
  receive(s, old);
  assert.equal(s.lastState, false);
  assert.equal(s.sent, 3);
});
test("the backup can accept a check at two minutes and close with a reason", () => {
  const s = morning();
  advance(s, 95);
  assert.equal(s.incident.stage, "Open");
  advance(s, 1);
  assert.equal(s.incident.stage, "Escalated");
  accept(s);
  closeCheck(s, "");
  assert.equal(s.incident.stage, "Acknowledged");
  closeCheck(s, "Inlet checked");
  assert.equal(s.incident.stage, "Resolved");
  sample(s, 0);
  sample(s, 8);
  assert.equal(s.sent, 6);
  assert.deepEqual(s.taps, [null, null, null]);
});
test("acknowledgement and household feedback are independent", () => {
  const s = morning();
  accept(s);
  advance(s, 120);
  report(s, 2, "Still dry");
  assert.equal(s.incident.stage, "Acknowledged");
  assert.equal(s.taps[0].tap, "Flowing");
  assert.equal(s.taps[1].tap, "Still dry");
  assert.equal(inletStatus(s), "Flow detected");
});
test("an offline cycle leaves no phantom notices on reconnect", () => {
  const s = initial();
  disconnect(s);
  sample(s, 9);
  sample(s, 0);
  assert.equal(inletStatus(s), "Unknown");
  reconnect(s);
  assert.equal(inletStatus(s), "No flow detected");
  assert.equal(s.sent, 0);
});
test("fresh flow after downtime triggers exactly one batch", () => {
  const s = initial();
  disconnect(s);
  sample(s, 9);
  assert.equal(s.sent, 0);
  reconnect(s);
  assert.equal(s.sent, 3);
});
test("resolved cycles retain their timeline when the inlet starts again", () => {
  const s = morning();
  accept(s);
  closeCheck(s, "Checked valve");
  sample(s, 0);
  sample(s, 8);
  assert.equal(s.archive[0].reason, "Checked valve");
  assert.ok(s.archive[0].events.every((e) => e.cycle === 1));
  assert.equal(s.incident.id, 2);
});
test("a new assignment gets a fresh deadline", () => {
  const s = morning();
  s.incident.assigned = s.now;
  advance(s, 119);
  assert.equal(s.incident.stage, "Open");
  advance(s, 1);
  assert.equal(s.incident.stage, "Escalated");
});
test("when heartbeat and escalation expire together the log stays ordered", () => {
  const s = morning();
  advance(s, 75);
  disconnect(s);
  assert.equal(inletStatus(s), "Unknown");
  assert.equal(s.incident.stage, "Escalated");
  assert.deepEqual(
    s.logs.map((e) => e.at),
    s.logs.map((e) => e.at).sort((a, b) => b - a),
  );
});
