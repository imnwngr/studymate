## v1.1 — AI connections and settings reliability

- Browse ten providers, filter for free tiers, and open the provider’s key portal from Settings. New profiles start with Gemini Helium. Bring your own key and check your account’s quota and pricing.
- Discover Gemini models on demand, test a connection, and see clearer errors for invalid keys, unavailable models and quota limits. Existing saved profiles keep their selected models.
- Preserve local drafts when another window changes the same settings. Saving unrelated settings no longer overwrites other groups.
- Keep the selected Inspector export folder when an older restore completes late. Read the displayed extension version from the manifest.

Changes: #2, #3, #4. [Full comparison](https://github.com/imnwngr/studymate/compare/v1.0...v1.1)

## v1.0 — Maintenance and reliability

- Consolidate appearance and localization code while preserving the four themes, four UI languages, and existing settings.
- Reuse Inspector export permission checks and keep the destination tied to the folder whose permission was checked.
- Add regressions and make the manifest test runnable from a fresh clone.
- No new browser permissions, adapters, or changes to Solve and submission behavior. Browser verification uses local fixtures rather than authenticated exercises.

## v0.7.16 — QTI-verified word-pool gap matching (2026-10-16)

- Recognise `om-text-gap` word-pool activities in both Real life and structured Writing skill screens. Classify the widget by DOM, not generic `ic-speaking-and-recording` classes.
- Read QTI `gapMatchInteraction` directed pairs, requiring unique bank labels, complete gap coverage, same screen text signature, and a consistent ordered mapping from QTI `<gap>` elements to visible targets.
- Execute Spark's recorded native two-click flow (select pool phrase → select target gap), then verify the actual placed item after each step. No DOM-only reordering or guessed answers.
- Never overwrite a nonempty incorrect target automatically or use unchecked AI output for the word-pool adapter.
- Preserve all other Solve, screen navigation and universal Inspector behaviours.
- Correctly bind v0.7.16 to the imnwngr Git author/committer identity.

## v0.7.15 — Universal Inspector for unsupported exercises (2026-10-16)

- Analyze three user-supplied JSON exports: `1d | Real life | 1` and `2b | Pronunciation | 1` contain iframe information but **no exercise captures or interaction events**, because the previous recorder only attached to `ic-text-correction`; `2e | Writing skill | 2` is a longer `ic-text-correction` exercise with a truncated trace.
- Generalize Inspector's frame discovery and recorder to **all `.interaction` types**, including radio, select, text inputs, matching and drag-and-drop. Recognize their types in frame coverage; capture DOM before and after a manual trace automatically.
- Reduce redundant intermediate state snapshots and increase the bounded trace budget to **360 events / 650 KB**, while keeping three-minute auto-stop and excluding password/file values and literal typed keys.
- Clarify trace verification: it confirms captured UI interactions, **not** correct grading or a working Solve adapter.
- Add tests for delayed iframe discovery, non-correction frame attachment, and a Chromium exercise fixture with radio, dropdown, text, and correction controls. All existing Solve adapters remain unchanged.
- No new Solve adapter is claimed for Real life or Pronunciation without a usable UI/QTI capture. The Writing skill | 2 sample is the **existing word-correction family**; its published QTI responses and grading behavior still need verification.

## v0.7.14 — Recover previously miscorrected QTI words (2026-10-16)

- Fix v0.7.13 regression: a correction previously changed to an unexpected value (for example `Current Date: Student` left by v0.7.12) caused the entire correction screen to fail QTI mapping and **Solve** to do nothing.
- Align all five correction slots against the **complete published QTI sentence** and the visible 28-token sequence; require every non-editable word to match, so identical words at other positions cannot be confused.
- Permit repair of an unexpected token **only when Spark marks that exact QTI slot modified**; never guess which unmodified word to change, and reject corrupted fixed text.
- Retain case-sensitive matching and the verified `.tc_popup` → input → **OK** → full-position audit path. No automatic submission of this correction type.
- Add real-QTI/DOM browser regressions for fresh, already-solved, old corrupted, unmodified corrupted, and tampered fixed-word states, including repeated Solve.
- This is still verified against an in-memory browser simulation, not authenticated Spark scoring.

## v0.7.13 — Case-sensitive word correction and full position verification (2026-10-16)

- Fix a confirmed collision in Writing skill | 1e: the wrong token `Occupation` and the correct replacement `occupation` are **different** QTI words. Case-insensitive matching could change the last `Current occupation: Student` into the incorrect `Current Date: Student` on a later Solve.
- Map correction pairs to unique QTI-backed visible token positions, retain their indices across popup messages, and verify the same position during application.
- Audit **every** word-correction token after each confirmed Spark UI edit and at the end; stop with an uncertainty report if a different token changes.
- Add regression coverage for repeated Solve after all five edits, partially edited exercises, and QTI position mismatches. No auto-submit/auto-next for unverified grading.
- An exercise previously corrupted by an old build must be reset or manually restored before trying this update. No unsupported auto-repair of ambiguous data.

## 0.7.12 — Trace-backed word correction (2026-10-16)

- Use the real Spark `.tc_popup` input and `a.button-submit` OK control for verified QTI word corrections. No synthetic Enter or DOM-only rewrite.
- Stop safely when the popup, editable field or OK control is missing or ambiguous, and verify the target word after Spark commits it.
- Keep previous manually corrected tokens eligible for QTI mapping only when Spark marks them modified; preserve the exclusion of unsupported free-form writing.
- Inspector remains unchanged; the real 157-event trace in Writing skill 1e resolved the missing UI interaction.

## v0.7.11 — Inspector iframe discovery and recording verification

- Fix Inspector's false-positive recordings: v0.7.10 could start successfully on the Dashboard or `nullblank` frame even with zero `ic-text-correction` widgets, generating only `initial`/`final` events.
- Cross-check `webNavigation.getAllFrames` with live read-only `chrome.scripting.executeScript({allFrames:true})` probes. Show accessible-frame counts and real correction-widget coverage.
- Automatically attach the recorder when a correction iframe appears after Start and detect iframe reloads. Do not treat an empty recording as a successful interaction trace.
- Export frame-discovery diagnostics and explicit `verified`/`warning` metadata alongside recordings for troubleshooting. Preserve all existing Solve functions and corrected Git author identity.

## v0.7.10 — Correction Interaction Trace Inspector

- Upgraded the integrated Exercise Inspector to **v3.2.0** with opt-in **Start recording → manual edit → Stop recording → Export JSON** interaction tracing. Capture screen and trace recording coexist.
- Observe real click, input, focus, key-confirmation (non-character keys only), and DOM mutation events for `ic-text-correction` across Spark content frames. Include before/after token text, `data-model-id` and modified classes, plus temporary editor/dialog/menu state.
- Limit each frame to 180 events / 420 KB and auto-stop after three minutes; no input mutation or submission is performed. Do not capture passwords or URLs with query strings. Exports remain local and must be reviewed for entered values.
- Captured user sample confirms that `Smith` → `Smithhh` and `25` → `36` were accepted and marked modified, but **does not show the editor confirmation lifecycle**. Therefore the Solve correction adapter is intentionally unchanged until a manual interaction trace provides enough evidence.

## v0.7.9 — Review choice repair and QTI word correction

- Fixed Avallain radio choice labels: decorative dot icons no longer corrupt QTI option comparison; shuffled Cn_m IDs remain authoritative.
- Added a dedicated `ic-text-correction.replace` QTI parser for the five word errors in Writing skill | 1e. Requires an explicit QTI correction prompt, unique visible tokens and exactly two published alternatives per error. Other Writing and Speaking tasks remain out of automation.
- Added conservative Spark UI application for word correction: click the incorrect token and select one matching visible Spark replacement option. No DOM-only rewriting. If the widget does not expose a safe replacement control, the operation stops as uncertain. No automatic screen advance for correction without grading confirmation.
- Added tests based on the supplied Review radio and Writing skill correction diagnostics.
- Inspector remains available in the extension popup.

## v0.7.8 — Integrated Exercise Inspector

- Open the **Exercise Inspector** using the new popup toolbar button; no DevTools Console needed.
- Capture multiple screens of an open Spark exercise, inspect frame-level interaction classes and selected controls, and export a JSON file on demand.
- Collect each frame through the extension's all-frame read-only inspector content script. The inspector never solves, submits, changes answers or advances screens.
- The two supplied samples show existing radio/dropdown interactions and Writing skill `ic-text-correction`; Writing skill remains excluded from auto-solving. No new answer adapter is claimed for those samples.
- Exports are local until the user chooses to share them; they may include exercise text and entered values.

## 0.7.7 — Verified multi-screen Solve (experimental)

- Solve detects the currently visible `content_wrap_N` and validates a contiguous 0-based set of screen roots before attempting intra-activity progression.
- One click solves the current screen, verifies complete QTI answers against live controls, and then uses Spark `forward` to advance to the next screen. Never uses `forward_lo` for automatic progression; stops on last screen.
- If QTI answers are unavailable, the UI state is ambiguous, a screen cannot be verified, or navigation fails, it stops rather than skipping an unsolved screen.
- Retains the adaptive wait/retry for long word sequences from v0.7.6. Live Spark persistence and next-screen behavior still require validation.

## v0.7.6 — Long sequence single-click continuation

- Wait for Avallain sequence drag/placeholder to settle (bounded polling) before interpreting the resulting order.
- Continue reordering all remaining tokens in the same Solve click; retry an unaccepted move at most once, stopping safely if the widget does not react.
- Do not directly manipulate DOM order or treat visible order as proof of Spark persistence. The synthetic mouse adapter remains experimental and must be validated on a live exercise.
- Keep Solve, Done & next without confirmation, Copy full exercise, and Speaking/Writing exclusions.

## v0.7.5 — QTI sequence payload & compact actions

- Fix: send QTI `orderedTokens` to the content-side order adapter (v0.7.4 silently omitted it and always skipped).
- Rename main action to **Solve** and second action to **Done & next**, in all four languages.
- Remove the extra browser confirmation dialog; the user click initiates the existing guarded submission flow.
- The sequence drag mechanism remains **experimental**: synthetic mouse events may not be accepted by Spark. No DOM-only fallback; do not claim it works on a live exercise until verified.

## v0.7.4 — Experimental sequence fill

- Added an experimental mouse-event adapter for Avallain `os-sequence` word tiles in **Solve & fill**.
- Uses ordered QTI response tokens and verifies visible tile order after each attempted move.
- Refuses ambiguous repeated words, fixed punctuation moves, and unexpected widget structures.
- Does not directly reorder DOM nodes. Synthetic mouse events may be ignored by Spark; reports `uncertain` rather than claiming success.
- **Submit & next remains disabled for sequence exercises**, since visual order alone cannot prove Spark persisted the answer.
- Speaking and Writing remain excluded. Other exercise types unchanged.

## v0.7.3 — Review multi-screen QTI, safe order preview

- Analyze 8 additional inspector captures: Real life sequence screens, 10-screen Review radio sets, and Writing skill. As requested, **Speaking and Writing (including Writing skill) remain deferred**.
- Detect the `os-sequence` tiles of the active Spark screen; use the published `orderInteraction` declaration to reconstruct the exact sentence and punctuation only when every visible tile matches **one uniquely identifiable QTI XML assessment**. This is **read-only answer preview**, not automated dragging or submission.
- Harden QTI assessment selection for Review radio groups where multiple screens reuse `C0_0` / `RESPONSE0`: cross-check option labels against the displayed text or against the per-ID DOM label mapping, and abstain on conflicts. Never infer by XML file order or shuffled visual position.
- Improve exercise copy and scan for sequence tiles, active-screen isolation and manually handled tasks. Keep Solve & fill, Copy full exercise, and the v0.7.2 Submit & next safeguards unchanged.
- Add 10 dedicated Node regression tests (123/123 total) and independent Chromium simulated integration checks for per-screen ordering plus shuffled 5-radio fill. The new inspector collection is not committed or sent to an API by the extension.
- Authenticated live Spark validation still required, especially for any eventual drag-and-drop adapter. Gradebook status and Next are **not** inferred from QTI.

## v0.7.2 — Submit to Gradebook / Next control fix

- Diagnose authenticated `1b | Grammar | 3` manual flow: `submit` changes from actionable to inactive after about 1.2 seconds; `forward_lo` navigates away, while `check` is hidden/disabled.
- Prefer a uniquely visible Spark `data-event="submit"` control; fallback to uniquely actionable `check` for other activity types. Never click a generic form submit or hidden duplicate toolbar controls.
- After explicitly confirmed, fully verified filling, wait for the *same connected* submission button to become disabled/inactive before requesting an unambiguous Next; otherwise stop with no retry and no navigation.
- Maintain optional Next preference and existing Speaking/Writing exclusions. Clarify in all UI languages that a disabled button is not proof of server-side gradebook persistence.
- Add regression tests and isolated Chromium tests for success, missing UI acknowledgement, disabled Next, and Check Answers fallback. Authenticated validation is limited to the user-supplied diagnostic trace.

## v0.7.1 — Compact popup controls & safe submission diagnostics

- Remove redundant **Solve** and **Fill selected answers** popup buttons while preserving the combined **Solve & fill** action and its QTI/API/application logic.
- Make **Copy exercise** retrieve the complete *active screen* prompt directly from Spark, including instructions, every question, word banks and answer choices. Do not copy input values, QTI answer keys or hidden screens.
- Retain guarded **Submit & next** without assuming the screen-forward and learning-object-forward controls are equivalent. Add a read-only diagnostic recorder to collect user-triggered before/after button state transitions without authentication data.
- Refresh multilingual copy labels and regression tests.

# Changelog

## v0.7.0 — Verified QTI adapters and multi-screen safety

- Implement scanner and verified click adapters for Spark's native radio/checkbox groups, matching C-group identifiers instead of shuffled visual positions.
- Extend QTI parsing to checkbox multi-select, text alternatives (`|` and multiple QTI values), exact partial-word gaps, and review-only `gapMatchInteraction` pairs.
- Scope DOM scanning to the active screen, separate QTI XML documents by question text and abstain when assessment mapping is ambiguous.
- Keep Speaking and all Writing categories, including Writing skill, outside the new adapter by request.
- Preserve provider/API fallback, existing customization, and confirmed submission workflow. Never auto-drag unknown controls.
- Add QTI adapter guide, update both READMEs and exercise-fixture coverage. 106 Node regression tests plus an isolated Chromium radio/checkbox smoke test; **live authenticated Spark still needs verification**.


## v0.6.1 — Wordbuilding shared banks & strict text QTI

- Add conditional shared-word-bank recognition for exercises that explicitly ask for words or phrases from a box. Exclude the unnumbered vocabulary bank from question counts and preserve its terms in each editable blank.
- Display the word bank in popup answer cards and copy reports; pass it to AI only for unresolved QTI questions.
- Tighten typed QTI mapping to explicit single string declarations and reject incomplete *play/do/go + phrase* responses where the word bank is available. Unknown drag-and-drop/matching interactions remain unsupported rather than guessed.
- Add a read-only Dashboard console inspector (`tools/inspect-wordbuilding.js`) and technical guide for collecting the real live DOM/QTI interaction shape without copying cookies, tokens or complete HTML.
- Extend Node regression tests to 95 passing and run Chromium six-gap text-entry fixture: six scanned questions, six QTI mappings and six filled native inputs. This fixture is **synthetic**; compatibility with the actual Wordbuilding page is not verified.


## v0.6.0 — QTI-first answers & smoother glass

- Introduce `qti.js`: a size-limited, non-executing parser for JSON-escaped `assessmentItem` XML embedded in published `data.js` files. Read declared `correctResponse` values and validate each mapping against visible choices and response IDs.
- Use QTI as the **first answer source**. Send **only unmatched questions** to existing AI profiles or legacy-rule fallback. Preserve already verified QTI matches when the fallback service fails.
- Check same-origin `/cdn_proxy/` script paths and scan revision identifiers; handle missing, unsupported or ambiguous interactions conservatively. Support single-choice and explicit text-entry QTI mappings; order/drag/drop remain unsupported.
- Speed up the interface: remove blur on nested popup question cards, buttons and sticky dock; reduce remaining material blur, batch card DOM updates and throttle pointer highlights to animation frames. Keep Light / Dark / System, backdrop colors and accessibility modes.
- Make QTI priority visible in the popup and Settings, with English / Vietnamese / Simplified Chinese / Traditional Chinese copy.
- Rebuild the English and Vietnamese README with illustrated features, QTI/API fallback diagram, accurate project tree, installation and limitations. Add `docs/QTI_READER.md`.
- Extend automated tests from 79 to 88 passing Node tests; run Chromium integration checks for browser XML parsing, full QTI with zero API calls, partial QTI calling API only for two remaining questions and popup/Settings layout with mock data.
- Browser-based tests are synthetic. A full authenticated Spark regression remains required for each exercise format.

## 0.5.0 — Liquid Glass & chromatic studio

- Rebuild the popup into a compact **glass command deck**: exercise first, stable 388px width, persistent consolidated action dock, independent re-scan shortcut, and distinct loading/error states.
- Rebuild Settings as a **chromatic atelier**: translucent navigation, grouped preferences, and a live glass surface preview.
- Add **nine wallpaper presets**, a keyboard-accessible **hue ring**, editable **six-digit HEX** color, Chrome-native color input, and intensity control (0–100%). Restore default supported.
- Persist `uiBackdropColor` and `uiBackdropStrength` locally; auto-apply saved appearance in popup and Settings while keeping the existing Light / Dark / System choice.
- Add four-language strings (English, Vietnamese, Simplified and Traditional Chinese) for every new color control.
- Add reduced-transparency and high-contrast fallbacks, focus styles, restrained pointer-responsive glass highlights, and mobile palette sizing.
- Align layout decisions with Hallmark's anti-pattern, responsive, typography and microinteraction references. Add `docs/GLASS_DESIGN.md` and updated screenshots.
- Keep all existing providers, offline compatibility rules, question scanning, answer application, and guarded check-and-next behavior unchanged. Fix a redundant double confirmation introduced in the previous popup script.
- Add appearance regression tests and browser interaction checks. UI previews use mocked exercise and local storage data; no authenticated Spark session tested.

## v0.4.1 — Popup width hotfix

- Fix Chrome action popup collapsing to an extremely narrow width by removing viewport-relative `max-width` and `max-height` from the popup container.
- Assign the popup document and body a stable 376px intrinsic width, retaining the 600px scroll cap.
- Add a regression test for popup sizing; existing functionality unchanged.

# Changelog

## 0.3.0 — Native-inspired UI / UX

- Redesign Chrome popup with a compact, three-step workflow and collapsible, editable answer cards.
- Redesign options/settings with a responsive sidebar, visual solution mode selector, profile manager and grouped privacy settings.
- Add dark theme, reduced motion, keyboard focus indicators, improved loading/error feedback and unsaved-change indicator.
- Preserve all v0.2.0 API providers, comparison workflow, endpoint security, offline rules and answer application logic.
- Add basic UI integrity tests alongside existing 54 logic tests.

## 0.2.0 — Multiple API providers

- Add OpenAI-compatible profile presets and custom endpoint support.
- Add model comparison and safe selection of disagreed answers.
- Retain v0.1.0 offline rule fallback.

## 0.1.0 — Initial release

- Initial Chrome MV3 extension: scan Spark worksheets in accessible frames, suggest answers and apply supported answers.

## 0.4.0 — Multilingual pocket workflow

- English default, Vietnamese, Simplified Chinese and Traditional Chinese UI via a shared locale module.
- Manual Light / Dark / System appearance selection, persisted in Chrome local storage.
- Compact 376 px popup and persistent two-row action dock; Apple-inspired Hallmark audit.
- Experimental user-confirmed **Submit & next**, with verified-fill and DOM-state guards; no unattended submission.
- Full English and Vietnamese README, updated screenshots and automation DOM evidence guide.
- Retained multi-provider AI and legacy offline rules, without installing a new offline runtime.
