---
sessionId: session-261228-200454-1cue
---

# Requirements

### Goal
Add two deterministic headless tests that each play from attract/start through a complete match to the comic page: one using only a gamepad and one using only taps in the move-tile area.

- Verify the player's chosen moves are recorded for every clash and the match is saved and displayed as a page.
- Describe any real bug revealed in `src/` and wait for user approval before changing it, without changing timings, scoring, CPU behavior, screens, text, or appearance.
- Keep the game offline and do not commit.

# Technical Design

### Existing paths
`tests/headless/booth.ts` wraps `Game`, simulated frames, and an in-memory store; its `playMatch` helper injects moves directly and stops at the name screen. `src/main.ts` polls `GamepadInput` before forwarding actions to `Game.input`; `Game.draw` registers the tap targets drawn by `drawMoves` in `src/screens/hud.ts`.

### Approach
Add `tests/headless/controls.test.ts` using `Booth` and `blankCanvas`. Keep controls separate from the existing direct-move helper:
- Gamepad: construct real `GamepadInput`, poll realistic button states and forward only its emitted actions, including release frames between presses. Use a gamepad move to start, cycle strike/guard/dash during real flashes, and use guard to save on `NameScreen`.
- Taps: enter from attract with a tap at a future tile center, draw the match before each tap, and tap the centers of the three tiles as laid out by `drawMoves`. After the match, let the existing name timeout save automatically; do not use keyboard, direct move injection, or a save-chip tap.
- Simulate 60 Hz with unchanged game timings; record intended moves and compare them against the saved player's clash records. Match length can include sudden death, so do not assume a particular score or winner.
- If a test exposes an actual production defect, describe it and wait for user approval before making the smallest input fix; retain current rendering and rules.

```mermaid
graph LR
  Pad[Gamepad states] --> Input[GamepadInput]
  Input --> Game[Game]
  Draw[HUD draw] --> Targets[Tile targets]
  Taps[Tile taps] --> Targets
  Targets --> Game
  Game --> Saved[Saved match and comic page]
```

# Testing

### Validation
- For each path, assert the start and match transitions, one intended player move per recorded clash, at least the normal 12 clashes and no more than the existing sudden-death cap, one saved match, and the page screen; draw the resulting page headlessly.
- Exercise all three moves, repeat gamepad presses after releases, and assert recorded moves are sharp when selected in the flash. Fail on timeout or an unexpected return to attract.
- Run the focused headless tests during development, then `npm run typecheck`, `npm run lint`, `npm test`, `npm run soak`, and `npm run build`; fix any failures. The full test command already includes the soak, but run the separately requested soak as well.

# Delivery Steps

### ✓ Step 1: Cover a complete gamepad match
A headless match reaches the comic page using the real gamepad input path.

- Add a deterministic gamepad scenario in `tests/headless/controls.test.ts`, polling `GamepadInput` with pressed and released button states and forwarding its actions to `Game`.
- Start from attract, play each clash using all three mapped moves, and save on the name screen with guard.
- Assert the saved clash moves and page transition; describe any gamepad-path defect in `src/` and wait for approval before fixing it.

### ✓ Step 2: Cover a complete tile-tap match and validate
A headless match reaches the comic page using only tile-area taps, and all requested checks pass.

- Add a tap-only scenario that draws the HUD before selecting the actual move-tile centers and waits for the existing automatic name save.
- Assert every saved player move and the completed page; describe any tap-path defect in `src/` and wait for approval before fixing it.
- Run the focused tests, `npm run typecheck`, `npm run lint`, `npm test`, `npm run soak`, and `npm run build`, fixing failures without altering game timing, scoring, or appearance.