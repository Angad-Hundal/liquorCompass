# Phase 7 Test Report

## Automated verification

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test -- --ci`
- [ ] Maestro happy-path flow
- [ ] Maestro age-decline flow
- [ ] Maestro driving-overlay flow

## Field-test checklist

- [ ] 3–4 devices: iPhone and Android, mixed magnetometer quality
- [ ] Walk toward a known store; needle remains aligned and distance decreases
- [ ] Heading crosses north without a 359°/1° spin
- [ ] Indoors, near metal, and near a car: calibration appears and figure-8 clears it
- [ ] Phone flat and upright
- [ ] Standing still: no target switching
- [ ] Passenger: driving overlay appears, override lasts 10 minutes, slow state resumes after 10 seconds
- [ ] Airplane mode shows offline state and preserves the last store
- [ ] Location permission revoked mid-session shows the denied screen
- [ ] Spoofed cities, rural location, and 50 km desert location
- [ ] Background for 10 minutes and resume; sensors restart and data refreshes
- [ ] Day and Night themes
- [ ] 320 pt width
- [ ] Largest system font
- [ ] Reduce Motion
- [ ] VoiceOver and TalkBack

## Performance

Record device model, OS, cold start, and Places latency:

| Check | Device/OS | Result |
|---|---|---|
| Cold start to first compass frame |  |  |
| Places response latency |  |  |
| 10-minute battery drain |  |  |
| Sensors stopped in background |  |  |
| Dropped frames while needle rotates |  |  |
| Memory after 10 minutes |  |  |

## Beta

- [ ] 5–10 testers
- [ ] One-week beta period
- [ ] No crash-level bugs
- [ ] Feedback triaged
