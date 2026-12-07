---
name: frontend-design
description: Use when building or restyling any page or component. Sets visual direction, typography, color, layout, and motion so the result looks designed for this product, not templated.
---

# Frontend Design

## Before writing code
1. State the subject, the audience, and the page's one primary job in 2 lines.
2. Write a compact design plan:
   - Color: 4–6 named hex values (base, surface, text, accent, feedback)
   - Type: 1–2 families and their roles; a defined scale (e.g. 14/16/20/28/40)
   - Layout: a short description plus an ASCII wireframe; state alignment
   - One memorable element. Everything else stays quiet.
3. Check the plan against the brief. If any part is what you'd produce for any similar site, change it and say why.

## Rules
- Pick fonts on purpose, not by default. Body line length under ~75 characters.
- Avoid the generic tells: cream + terracotta, black + neon accent, identical rounded cards with the same shadow, an ALL-CAPS eyebrow above every heading, one highlighted word in each headline, numbered markers on content that isn't a sequence, gradient washes as decoration.
- Structure (borders, dividers, labels) must carry meaning, not decorate.
- Motion: one deliberate page-load moment at most. Motion in response to a user action (expand, confirm, save) is welcome. No scroll-triggered fade-ups on every section.
- Spend boldness in one place, then remove one decoration before finishing.

## Quality floor (always, never announced)
- Works from 360px up; touch targets at least 44px
- Visible keyboard focus; semantic HTML; alt text; labelled inputs
- Contrast at least 4.5:1 for body text
- Respects `prefers-reduced-motion`
- Design tokens live in CSS variables or the Tailwind config, never hard-coded in components

## Self-critique
Screenshot at mobile and desktop widths. Ask: what would a stranger remember? What is the weakest section? Fix it.