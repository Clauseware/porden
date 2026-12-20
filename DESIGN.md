---
name: Porden
description: Pass with confidence. Dark-only handoff tooling for developers.
colors:
  oxide-lavender: "#c5a1c9"
  oxide-lavender-hover: "#d6bcd9"
  on-lavender: "#0c0c0e"
  near-black: "#0c0c0e"
  charcoal: "#1a1a1f"
  charcoal-raised: "#24242b"
  off-white: "#f5f5f5"
  muted-ash: "#a3a3ad"
  hairline: "#2e2e36"
  field-edge: "#6a6a76"
  danger-coral: "#ff9b94"
  danger-wash: "#2a1517"
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "58px"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-2px"
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-1px"
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.4px"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
  eyebrow:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "2px"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, monospace"
    fontSize: "12px"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.oxide-lavender}"
    textColor: "{colors.on-lavender}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "12px 18px"
  button-primary-hover:
    backgroundColor: "{colors.oxide-lavender-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.oxide-lavender}"
    rounded: "{rounded.md}"
    padding: "12px 18px"
  button-secondary-hover:
    backgroundColor: "{colors.charcoal-raised}"
  input:
    backgroundColor: "{colors.near-black}"
    textColor: "{colors.off-white}"
    rounded: "{rounded.md}"
    padding: "11px 12px"
  input-readonly:
    backgroundColor: "transparent"
    textColor: "{colors.muted-ash}"
  panel:
    backgroundColor: "{colors.charcoal}"
    rounded: "{rounded.lg}"
    padding: "28px"
  notice:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.off-white}"
    padding: "14px"
  notice-danger:
    backgroundColor: "{colors.danger-wash}"
    textColor: "{colors.danger-coral}"
---

# Design System: Porden

<!-- impeccable:design-map -->
Name: Porden
Colors: primary: oxide-lavender #c5a1c9; neutral: on-lavender #0c0c0e; semantic: danger-coral #ff9b94; primary: oxide-lavender-hover #d6bcd9; neutral: near-black #0c0c0e; neutral: charcoal #1a1a1f (+6 more in the sidecar)
Fonts: Inter (display, headline, title, body, label, eyebrow); ui-monospace (mono)
Spacing: xs 8px, sm 12px, md 16px, lg 24px, xl 32px
Radius: sm 4px, md 8px, lg 12px
North Star: "The Quiet Relay"
Rules:
- The Lavender Means Go Rule. Lavender fills only elements that move a task forward or show where the keyboard is.
- The No Hard-Coded Hex Rule. Components use `var(--…)` tokens from `apps/brand.css`.
- The Words Not Weights Rule. Hierarchy comes from size and position.
- The Flat Relay Rule. Nothing floats.
Don't:
- Don't add a light theme or light surfaces.
- Don't use shadows, gradients, glass or glow.
- Don't hard-code hex values in components or inline styles (the global error pages are the only exception, because they render without the stylesheet).
- Don't use lavender for decoration, illustration fills or large backgrounds inside the app.
- Don't imply success from optimistic UI state; show unknown outcomes as unknown.
Do:
- Do use tokens from `apps/brand.css` and the `PordenSymbol` component from `apps/logo.tsx`.
- Do give every action that moves a task forward the lavender primary style.
- Do write state in words (Accepted, Refused, Outcome unknown) next to any colour.
- Do show a visible lavender focus ring on every interactive element.
- Do keep motion to 120-180ms state transitions and honour `prefers-reduced-motion`.
Map: apps/brand.css
Map: apps/logo.tsx
Map: apps/porden
Map: apps/merchant-web
Map: apps/courier-web
Map: apps/task-consumer.tsx
Map: apps/porden/app/icon.svg
Map: apps/merchant-web/app/icon.svg
Full: .impeccable/design-full.md (read a section when you need its detail)
