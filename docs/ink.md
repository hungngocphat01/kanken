# Writing on glass

[Docs](README.md) · [Study flow](study.md)

The learner needs to see whether a dot, hook or crossing landed correctly. Tune smoothing against small deliberate marks as well as long sweeps. Use a square with faint center guides and a Japanese reference glyph aligned to the same grid.

## Handwriting reference

Japanese elementary materials use [教科書体](https://www.mitsumura-tosho.co.jp/qa-contact/qa/about-kanji-instruction) as a model for handwriting. Kanken uses [Yomogi](https://github.com/satsuyako/YomogiFont), a handwritten alternative. It is not a publisher’s certified model. Compare, trace and worksheet guides use the same locally served outlines. Japanese prompts, grade samples and dictionary text use the system Japanese UI font. The [SIL OFL license](../static/fonts/Yomogi-OFL.txt) accompanies the subset.

The web font was subset from [Yomogi Regular 3.206](https://github.com/google/fonts/tree/main/ofl/yomogi) using FontTools with Brotli. To regenerate after a catalog change, run these commands from the project root with the upstream TTF in the current directory.

```sh
node -e 'const text=require("fs").readFileSync("static/catalog.json","utf8");process.stdout.write([...new Set(text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々（）　]/gu))].join(""))' > /tmp/kanken-glyphs.txt
pyftsubset Yomogi-Regular.ttf --text-file=/tmp/kanken-glyphs.txt --flavor=woff2 --output-file=static/fonts/yomogi.woff2
```

[Glyph](../src/lib/Glyph.svelte) measures visible bounds after Yomogi loads and centers the character in a 400-unit SVG viewBox shared by the reference, tracing overlay and open notebook worksheet. Study pads place a centered inner alignment box (`inset: 16%`) inside the writable outer square and scale the model glyph to `228` units for everyday pencil proportions; the touching notebook grid uses `308` units for kanji and `248` for kana. The nib setting uses this same 400-unit coordinate system and defaults to 10 units. The open notebook shares a single fixed-resolution buffer (~5.5 MP cap) with dirty-rect live clearing so pinch-zoom never reallocates canvases.

## Input and drawing

Open `/dev/worksheet` on a Vite development server to try the regular worksheet with 激. The preview needs no account.

- The writable study pad and worksheet cancel Safari's native touch gesture from first contact. On iPhone, include a slow press and drag to check that the text selection magnifier stays hidden. Also check two-finger zoom on the worksheet.
- Use [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Using_Pointer_Events). Apply touch-action: none to the writing surface alone. Capture the active pointer on contact. A pen takes priority over a resting finger. If the initial down is missing, start from the first available pen move with the tip down. Accept stylus touch events on the pad and suppress duplicate pointer samples until lift. Keep controls tappable.
- Record coordinates relative to the square, pressure and time. Consume [coalesced samples](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents) where available. The ordinary event suffices elsewhere. Discard an interrupted stroke on cancellation or unexpected capture loss.
- On pen lift, carry the last contact pressure to any new endpoint and skip stationary releases. This keeps zero-pressure release reports from widening the cap.
- The lift smoother projects small slips forward along the local stroke direction, and a macro-chord corner-preserving centerline smoother dampens stylus micro-jitter while keeping sharp kanji corners anchored. The ink pen draws a uniform-width quadratic Bézier stroke; brush uses [perfect-freehand](https://github.com/steveruizok/perfect-freehand); pencil stamps charcoal graphite dabs into a local stroke-sized scratch tile masked with a world-stationary paper-tooth grain.
- Draw directly to Canvas 2D once per animation frame. Keep completed ink on a separate layer with per-stroke caches so undo and replay stay fast. Size the backing store for device pixel ratio on study pads and a fixed high-resolution buffer on the open notebook. Replay normalized strokes on resize or slider adjustments.
- Start with low streamlining to limit lag. Use real stylus pressure when available and simulated pressure for finger input on brush and pencil. Follow the latest sample with the live tip. Request a desynchronized live canvas where available. A tap leaves a visible dot.
- Keep strokes in memory for undo, clear and comparison. Keep network requests and framework state updates out of the sample loop. Retain completed strokes in memory for the current session so a rating can be corrected. Disable text selection and touch callouts throughout the practice workspace. Keep scrolling outside the pad.

[Signature Pad](https://github.com/szimek/signature_pad) provides a ready-made canvas with velocity-based Bézier strokes. The outline API in perfect-freehand gives Kanken control over texture, pressure and taper while using the same samples for all brushes.

## Touchdown and lift

[The tip filter](../src/lib/ink.ts) uses the existing **Độ mượt** slider. Within 26 ms and 11 units of travel from either end on the 400-unit grid, it nudges brief sideways or backward slips toward the direction of the adjacent stroke. It leaves raw samples intact. The first tip can settle once there is enough motion to infer a direction. The last tip changes only on lift. Zero disables this correction.

These thresholds are provisional. Dots and sustained hooks have guards, but an intentional short flick can resemble a slip. Compare 永 and 心 at 0%, 72% and 100% on a physical iPad.

## Brush behavior

Each stroke keeps the tool selected at touchdown, so replay and undo can mix tools. All three share the same raw input samples and outline renderer. The smoothing slider scales tip correction and outline smoothing according to the tool.

| Brush | Rendering |
| --- | --- |
| Bút mực | Solid ink, restrained width variation, default smoothing |
| Bút lông | Wider ink, stronger pressure response and smoothing, tapered ends on longer strokes |
| Bút chì | Narrower textured graphite, lighter smoothing, contact pressure affects opacity and width |

Pencil uses a cached grain pattern anchored to the pad. Finger input simulates pressure for width. Check variation and taper on hardware, including short marks after switching tools.

## Acceptance on hardware

Run in Safari on iPad with Apple Pencil and on iPhone with a finger. Finger drawing defaults off on every device. Enable **Dùng ngón tay** on the phone. Remember the switch in the local browser. Keep the pad and reveal action reachable in portrait, with navigation outside the drawing area.

Write 永 for hooks and changing directions, 口 for corners, 三 for rapid lifts and 語 for dense strokes. Check that dots survive, separate strokes stay separate, corners stay sharp and ink follows the tip. Rest a palm while using pen-only mode. Drag beyond the edge, rotate, undo and reveal. Check scrolling outside the pad and accidental taps near grading controls. Record browser, device and input method. Browser automation alone cannot establish pen feel.
