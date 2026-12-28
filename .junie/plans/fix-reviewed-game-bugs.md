---
sessionId: session-261228-184542-6qq2
---

# Requirements

### Scope
Fix the seven items in task 2 in their listed order, writing and running a failing regression test before each fix. Add the requested flash-boundary and sudden-death `Duel` tests.

- Retain 400 matches; verify the best of 300 same-day matches remains first and the daily count reaches 300.
- Leave function keys to the browser in book mode; leave `Shift+Escape` unchanged.
- Caption a freeze plus a flinch `NOBODY STRUCK. NO POINT` without changing the no-point result.
- Track controller buttons by slot, clearing disconnected slots; only the first two connected controllers play.
- Extend each tile’s tap area to cover both its resting and bumped positions, from `y - bump` through `y + h`.
- Skip saved matches only when the board or comic page would crash or show nonsense; never discard a match just because an optional field is missing.
- On storage failure, keep halving retained matches until a write succeeds or the one-match write fails.

### Constraints
Preserve timings, CPU styles, scoring, appearance, and all other excluded findings. Keep the offline single-file behavior. Run the five requested checks, report their results, do not commit, and stop for the user.

# Technical Design

### Existing patterns and changes
- `src/storage/store.ts` owns `MAX_MATCHES`, `readSave`, and quota fallback; `tests/unit/store.test.ts` uses fake storage and `tests/fixtures/save-v1.json` for compatibility. Keep `SAVE_KEY`, schema version, ordering, and the unsaved in-memory fallback unchanged. Validate leniently against actual board and comic-page usage: skip an entry only if it would crash or display nonsense, and never reject it solely for a missing optional field. Preserve retained records unchanged.
- `src/input/keyboard.ts` routes book input before the existing system-key check. Leave function keys unhandled in book mode without changing other book keys or modifier handling.
- `src/core/moves.ts` already resolves the mixed freeze/flinch as `bothFlinch` with no winner. In `src/core/match.ts`, use both locks when generating the recorded caption for that mixed case; preserve the result kind, word, scores, meter, and captions for actual double flinches and double freezes.
- `src/input/gamepad.ts` currently indexes previous buttons by compacted position. Key history by actual `pads` array slot, clear missing slots, track connected slots even when ineligible, and emit actions only for the first two connected slots.
- `src/screens/hud.ts` draws tiles using `bump` but registers unshifted rectangles. Register each rectangle at `y - bump` with height `h + bump`, covering the bumped top and resting bottom using the same frame’s value; leave drawing untouched.

### Verification
Use existing Vitest unit tests and the `tests/headless/booth.ts`/blank-canvas helpers. Test actual hit detection, save loading and ranking, and deterministic `Duel` transitions. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run soak`, and `npm run build`; report results and fix failures.

# Delivery Steps

### ✓ Step 1: Expand retained match history
The store retains up to 400 matches and a 300-match day keeps its leading player.

- First add failing tests in `tests/unit/store.test.ts` for 300 same-day matches, ranking and daily count, and update the old limit tests to cover eviction after 400 in both stores.
- Change `MAX_MATCHES` in `src/storage/store.ts` to 400 without changing ranking or eviction order.
- Run the focused regression tests before moving on.

### ✓ Step 2: Correct book keys and mixed-clash caption
Book function keys remain available to the browser, and mixed freeze/flinch clashes have the correct caption without changing their result.

- First add and run a failing book-mode `F5`/`F11` test in `tests/unit/input.test.ts`, then fix function-key handling in `src/input/keyboard.ts` and verify other book keys and `Shift+Escape` remain unchanged.
- Next add and run a failing mixed-lock caption test in `tests/unit/match.test.ts`, covering both side orders and the unchanged no-point result; fix caption generation in `src/core/match.ts` while preserving genuine double-flinch and double-freeze captions.
- Add the requested deterministic tests in `tests/unit/duel.test.ts`: sharp, late and expired flash picks, plus tied regulation followed by a deciding clash and a hard-cap draw, including phase and end-event assertions.

### ✓ Step 3: Track gamepad presses by slot
Controller connections and disconnections no longer create or suppress presses on other slots.

- First add and run failing multi-poll tests in `tests/unit/input.test.ts` for held and newly pressed buttons after slot changes, disconnect/reconnect, sparse slots, and the first-two-controller limit.
- Update `GamepadInput` in `src/input/gamepad.ts` to retain button history per actual slot and forget disconnected slots, including when the reported array shrinks.
- Verify only the first two connected controllers emit actions and a held button is not repeated merely because a controller is promoted.

### ✓ Step 4: Align tap areas with move tiles
Move-tile tap areas cover both the resting tile and the tile’s bumped position.

- First add and run a failing headless draw-and-tap regression using `tests/headless/booth.ts` and `tests/headless/blankCanvas.ts`: test the bumped top edge and the resting bottom edge on separate fresh frames, plus a stationary frame.
- Update `src/screens/hud.ts` to register each tile from `y - bump` to `y + h`, with height `h + bump`, without changing the drawing.
- Verify taps at both edges trigger the correct move.

### ✓ Step 5: Filter unusable saved matches
Loading skips only records that would crash the board or comic page or make them show nonsense, while preserving usable records and old saves.

- First add and run failing tests in `tests/unit/store.test.ts` for mixed usable and unusable entries, including malformed nested data that breaks the board or comic page.
- Test that records missing optional fields are retained and remain usable; include legacy records and optional nested fields where applicable.
- Add lenient, compatibility-aware validation in `src/storage/store.ts`; preserve retained records and their order unchanged without rewriting storage on load.
- Verify the unversioned `tests/fixtures/save-v1.json` loads unchanged and retained records remain usable by ranking and rendering.

### ✓ Step 6: Retry quota writes through one match
Quota retries reach a single newest match before falling back to memory, and all required checks are reported.

- First add and run a failing quota test in `tests/unit/store.test.ts` requiring more than four attempts, plus single-match success and total-failure fallback cases.
- Replace the fixed retry limit in `src/storage/store.ts` with halving until a write succeeds or the single-match attempt fails; keep the original full data in memory on total failure.
- Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run soak`, and `npm run build`; fix any failures and report each result.
- Do not commit; stop and wait for the user.