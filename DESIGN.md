# DESIGN.md

Clean, minimal, dark-first, purple accent. Personal, not template-looking. Reference: prototype/index.html.

## Tokens (CSS variables on :root)
Dark (default): --bg #0c0a12, --surface #15121e, --text #ece9f5, --muted #a19cb5, --line #29243a, --accent #a78bfa, --accent-ink #17102e
Light: --bg #faf8ff, --surface #f1ecfc, --text #1c1730, --muted #5f5877, --line #ddd5f2, --accent #6d4adf, --accent-ink #ffffff
Theme: dark by default; light via prefers-color-scheme; manual override with :root[data-theme="light|dark"] via floating nav toggle.

## Type
Display: Bricolage Grotesque (500, 700). Body: Instrument Sans (400, 500). Devanagari: Noto Sans Devanagari 600.
Always give real fallback stacks. Hero headline is huge (clamp 3.1rem to 8rem), tight tracking (-0.04em).

## Layout
Max width 64rem. Sections are a two-column grid: title on the left (13rem), content on the right; they stack under 48rem.
Dividers are 1px var(--line). Radius: 14px inputs, 16px small cards, 22px main card, 999px buttons and pills.

## Signature element
Floating pill nav with theme toggle, "Right now" status card, and 6-column bento grid for Sur Music (purple-to-pink + equalizer bars) and Leftovers (teal-to-blue + finance ring).

## Components
Primary button (accent fill), secondary (outline), tabs (pill, selected = accent fill), suggestion chips (dashed outline), timeline rows (date left, text right), app rows (name, platform tags, text, links), message card with avatar.

## Motion
One gentle hero glow entrance. Hover: border turns accent. Respect prefers-reduced-motion.

## Do not
No stock gradients everywhere, no emoji as UI icons, no ALL-CAPS labels, no numbered section markers, no cookie-cutter feature cards, no new colors outside the tokens.

## /aaa fun mode
The minimal dark style above applies to the portfolio. The `/aaa` page is the one place allowed to be loud, colorful, and playful, with its own palette per tab (Ask = pink to orange, Roast = red to hot orange, Feedback = blue to teal, Contact = purple to pink), floating emoji background, live message bubble that flies away on send, confetti burst, shuffle idea chips, and high-contrast readable text on every gradient.
