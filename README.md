# Relay • Community water alerts

[Open the interactive demo](https://pranjal2004838.github.io/relay/)
A shared inlet can have water while the tap at home stays dry. Relay separates the inlet reading, the volunteer responsible for checking it and the evidence at each home.

**Pranjal Jha · Solo · haX.baby Clone Hackathon · Round 1 educational simulation**

## Try it

Open `index.html` in a browser and choose **Run demo** for an eight-step walkthrough. No build, credentials or package installation required. A fresh page opens the same scenario every time.

- **Replay last packet**. The notice count stays at three. Check the log for the rejected event.
- **+2 min**. A backup can accept the check and resolve it with a reason. The three taps keep independent reports.
- **Stop flow**, then **Burst**. A single high reading does not open a check. Choose **Steady flow** to simulate sustained supply.
- Turn **Device Wi-Fi** off, change flow and reconnect. The last sensor reading cannot establish current supply. The device model counts queued packets and publishes a fresh sample on recovery.
- Move **Alert seen at** past 05:40. Even a correct notice can arrive too late to fill. This example is separate from the inlet scenario.
- **Export CSV** saves the most recent 80 simulated events to your device. Reset restores the initial scene.

## Engineering notes

`model.js` holds the virtual clock, pulse model and incident transitions. `app.js` projects the current state into the controls, diagram, household rows and log. The [PagerDuty escalation workflow](https://docs.pagerduty.com/incident-management/schedules/escalation-policies) inspired the separation of acknowledgement and resolution.

Three 2-second windows at 30 pulses or above start flow. Three at 12 or below stop it. Between those thresholds the previous state holds. The 450 pulses/L calibration, 30-second heartbeat timeout, two-minute escalation and ten-minute report lifetime are illustrative. The clock advances only on simulated actions. A new flow cycle groups into an existing unresolved check. Each newly opened check emits three simulated notices.

Run the dependency-free tests with Node.js 20 or newer.

```sh
node --test model.test.js
```

## What the demo proves

The interaction and state transitions run locally in one tab. There is no physical ESP32 connection, production backend, real push notification, resident data, durable storage or field validation. A field trial would need consent, plumbing approval, calibrated sensors, authenticated event transport and comparison with existing household routines.

ChatGPT/Codex assisted with the design, implementation, original SVG scene, tests and documentation. No target source code or production assets were copied.
