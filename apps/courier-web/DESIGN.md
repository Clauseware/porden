---
name: Redwharf Couriers
description: Light claims desk for a regional parcel courier.
colors:
  bg: '#e8edf1'
  surface: '#f5f7f8'
  surface-raised: '#d9e1e7'
  text: '#15202b'
  muted: '#4a5a68'
  border: '#c2ccd4'
  field-border: '#667684'
  accent: '#1c3f66'
  accent-hover: '#163250'
  on-accent: '#f5f7f8'
  danger: '#9b2f2f'
  danger-surface: '#f3e4e2'
  success: '#1c5a45'
typography:
  display:
    fontFamily: 'Barlow Condensed, Arial Narrow, sans-serif'
    fontSize: '36px'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.01em'
  wordmark:
    fontFamily: 'Barlow Condensed, Arial Narrow, sans-serif'
    fontSize: '28px'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.01em'
  leftover-wordmark:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '22px'
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1.5
  nav:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 600
    lineHeight: 1.4
  label:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 400
    lineHeight: 1.4
  small:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.4
  mobile-display:
    fontFamily: 'Barlow Condensed, Arial Narrow, sans-serif'
    fontSize: '30px'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.01em'
  claims-display:
    fontFamily: 'Barlow Condensed, Arial Narrow, sans-serif'
    fontSize: '32px'
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: '-0.03em'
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

# Design System: Redwharf Couriers

## Overview

**Creative North Star: "The Claims Desk"**

Redwharf Couriers is a light courier site used at a claims desk under office light. A navy header holds the courier name and the next places to go. Policy, inbox, and the decision sit on harbor paper.

**Key Characteristics:**

- Light surfaces from `../redwharf.css`
- Full-width courier header, then a work area up to 1120px
- Task pages stay one column; the claims desk uses the wider work area
- Tokens only in components
- Explicit loading, refusal, success, and unknown states

## Colors

Harbor paper ground and a navy accent.

### Primary

- **Harbor Navy** (#1c3f66): primary buttons and links.

### Neutral

- **Harbor Paper** (#e8edf1): page background.
- **Sheet** (#f5f7f8): raised surfaces.
- **Ink** (#15202b): body text.
- **Slate** (#4a5a68): secondary text.

### Named Rules

**The Token Rule.** Components use `var(--…)` from `../redwharf.css`. Do not hard-code colours.

## Typography

**Display Font:** Barlow Condensed
**Body Font:** Barlow

Page titles use a 36px heading. Body is 16px / 1.5. Nav and buttons use 15px. Captions use 13px.

## Layout

A courier header, then the page. A visitor asks a question on the home page. Claims policy and the claims desk are their own pages. Task pages are 760px wide. The claims desk uses the full work area.

## Elevation & Depth

Flat. Depth comes from a 1px border and a surface change. No shadows.

## Shapes

Buttons and fields use 8px radius. Steps and panels use 12px radius.

## Components

Primary buttons are filled harbor navy. Secondary buttons stay outlined. Focus is a 2px accent ring.

## Do's and Don'ts

- Do keep one primary action on each step.
- Do write status in words.
- Don't use Porden's dark identity on this site.
- Don't add pills or badges.
