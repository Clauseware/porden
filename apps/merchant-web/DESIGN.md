---
name: Wren & Ash
description: Light shop counter for a small homeware store and its claim office.
colors:
  bg: '#e7ece8'
  surface: '#f4f7f4'
  surface-raised: '#dce4de'
  text: '#1b2420'
  muted: '#4d5b54'
  border: '#c3cdc6'
  field-border: '#6d7c74'
  accent: '#1f5c4d'
  accent-hover: '#17483c'
  on-accent: '#f4f7f4'
  danger: '#9b2f2f'
  danger-surface: '#f3e4e2'
  success: '#1f5c4d'
typography:
  display:
    fontFamily: 'Literata, Iowan Old Style, Palatino, serif'
    fontSize: '32px'
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: '-0.03em'
  wordmark:
    fontFamily: 'Literata, Iowan Old Style, Palatino, serif'
    fontSize: '26px'
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: '-0.03em'
  item:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '22px'
    fontWeight: 700
    lineHeight: 1.3
  title:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1.5
  nav:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 600
    lineHeight: 1.4
  label:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 400
    lineHeight: 1.4
  small:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.4
  mobile-display:
    fontFamily: 'Literata, Iowan Old Style, Palatino, serif'
    fontSize: '28px'
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: '-0.03em'
  verify-title:
    fontFamily: 'Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif'
    fontSize: '24px'
    fontWeight: 600
    lineHeight: 1.3
rounded:
  md: '8px'
  lg: '12px'
spacing:
  sm: '12px'
  md: '16px'
  lg: '24px'
  xl: '32px'
components:
  button-primary:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.on-accent}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: '12px 18px'
  button-primary-hover:
    backgroundColor: '{colors.accent-hover}'
  input:
    backgroundColor: '{colors.bg}'
    textColor: '{colors.text}'
    rounded: '{rounded.md}'
    padding: '11px 12px'
  panel:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.lg}'
    padding: '20px'
---

# Design System: Wren & Ash

## Overview

**Creative North Star: "The Shop Counter"**

Wren & Ash is a light shop used in daylight. A glaze-green header holds the shop name and the next places to go. The order, the claim, and the approval sit on stone and glaze surfaces. The accent marks the next action.

**Key Characteristics:**

- Light surfaces from `../wren.css`
- Full-width shop header, then a work area up to 1120px
- Task pages stay one column; lists use the wider work area
- Tokens only in components
- Explicit loading, refusal, success, and unknown states

## Colors

Cool stone ground, glaze surfaces, and a deep green accent.

### Primary

- **Glaze Green** (#1f5c4d): primary buttons and links.

### Neutral

- **Stone** (#e7ece8): page background.
- **Glaze** (#f4f7f4): raised surfaces.
- **Ink** (#1b2420): body text.
- **Moss** (#4d5b54): secondary text.

### Named Rules

**The Token Rule.** Components use `var(--…)` from `../wren.css`. Do not hard-code colours.

## Typography

**Display Font:** Literata
**Body Font:** Schibsted Grotesk

Page titles use a 32px heading. Body is 16px / 1.5. Nav and buttons use 15px. Captions use 13px.

## Layout

A shop header, then the page. Report a problem, claims, and staff approvals are their own pages. Report a problem takes a photo of the damage. The claim page checks receipts itself. Task pages are 760px wide. Lists use the full work area.

## Elevation & Depth

Flat. Depth comes from a 1px border and a surface change. No shadows.

## Shapes

Buttons and fields use 8px radius. Steps and panels use 12px radius.

## Components

Primary buttons are filled glaze green. Secondary buttons stay outlined. Focus is a 2px accent ring.

## Do's and Don'ts

- Do keep one primary action on each step.
- Do write status in words.
- Don't use Porden's dark identity on this site.
- Don't add pills or badges.
