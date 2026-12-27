# Relay • Community water alerts

[Walk through incident #104](https://pranjal2004838.github.io/relay/#incidents?id=104&walk=1) · [Sensor simulator](https://pranjal2004838.github.io/relay/) · [Browser checks](browser_test.py)

A shared inlet can have water while the tap at home stays dry. Relay separates the inlet reading, the volunteer responsible for checking it and the evidence at each home.

**Pranjal Jha · Solo · haX.baby Clone Hackathon · Round 1 educational simulation**

## Review one incident in 45 seconds

1. Open the walkthrough and choose **+2 min**. The primary volunteer missed the deadline. The backup now owns the request.
2. **Acknowledge**, select **Resolve** and enter “Shared inlet checked”. Home B still reports a dry tap. Reopen the check to append a correction.
3. Select **Run conflict test**. Three independent IndexedDB connections attempt to write the same version. Try the timer first to reverse the result. The experiment uses a temporary key and leaves the queue untouched.

Reset restores all examples. Simulated time moves only when you use the controls. If you return to an edited session, **Walkthrough** starts the exercise again after confirmation.

## Reference behaviour

I studied [PagerDuty’s incident list](https://docs.pagerduty.com/incident-management/incidents/navigate-incidents-page) and [escalation policies](https://docs.pagerduty.com/incident-management/schedules/escalation-policies). This implementation recreates selected interactions in an original water-supply interface.

| Reference | Relay | How to verify |
| --- | --- | --- |
| Filter and inspect | Status, assignment, search, creation time, detail and timeline | Filter to Triggered, search 104 and reload |
| Assign and acknowledge | Escalation changes the responder while status stays Triggered | Advance time, accept, then advance again |
| Resolve and reopen | A reason is required. Corrections preserve earlier events | Try a blank reason, then close and reopen |
| Separate alerts from incidents | Repeated flow groups into the unresolved check | Stop and restart the sensor before resolution |

Press **/** to search, **↑ / ↓** to move, **Enter** to open, **Esc** to return, **N** for a new check or **Ctrl/Cmd + K** for commands. On small screens the detail opens in place of the queue.

## Test the sensor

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

Run the optional browser suite from the repository root with Python and Playwright. It exercises the actual page at 320, 390, 820 and 1440 pixels, including reload, invalid input, both conflict orderings and the guided exercise.

```sh
python -m pip install playwright
python -m playwright install chromium
python browser_test.py
```

## What the demo proves

The incident desk and simulator share one model in a tab. Session storage restores the training state on reload. The URL holds filters and selection, not private notes. Opening a link in a fresh session loads the examples. The conflict test exercises local database transactions, not a distributed server. There is no physical ESP32 connection, production backend, real push notification, resident data, durable server storage or field validation. A field trial would need consent, plumbing approval, calibrated sensors, authenticated event transport and comparison with existing household routines.

ChatGPT/Codex assisted with the design, implementation, original SVG scene, tests and documentation. No target source code or production assets were copied.
