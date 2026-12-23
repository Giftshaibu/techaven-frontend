# UI-D1 handoff

## Enforcement ?5 icon exception: WhatsApp brand mark only

- File: `src/components/icons/WhatsAppIcon.tsx`; used by `src/components/Footer.tsx`.
- Rationale: WhatsApp is the shop?s main contact and bank payment handoff channel. Its recognisable brand glyph supports recognition over recall; a generic chat bubble does not identify WhatsApp.
- Scope: WhatsApp brand mark only. The SVG path is preserved from `origin/main` Footer.tsx, uses `currentColor`, is `aria-hidden`, and matches its peers at `size-4`. It is centralised for future WhatsApp actions such as ManualPayment; no new icon library is added. All other ticketed icons remain Solar.
