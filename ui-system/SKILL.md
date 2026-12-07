---
name: ui-system
description: Use when creating components, forms, tables, dashboards, or any reusable UI. Enforces consistent tokens, component states, spacing, and accessibility.
---

# UI System

## Tokens first
- Spacing on a 4px scale (4, 8, 12, 16, 24, 32, 48, 64)
- Radius: pick 2–3 values with meaning (control, container, pill). Not one value everywhere.
- Elevation: at most 3 levels. Prefer borders or tone shifts over shadows.
- Color roles: `bg`, `surface`, `border`, `text`, `text-muted`, `accent`, `success`, `warning`, `danger`

## Every component ships with these states
default, hover, focus-visible, active, disabled, loading, error, empty.
If a state isn't designed, it isn't done.

## Components
- Buttons: one primary action per view. The label says what happens ("Confirm booking", not "Submit"). The same action keeps the same name everywhere.
- Forms: visible labels (placeholders are not labels), inline validation after blur, error text states the fix, preserve user input on error, correct `inputmode`/`autocomplete`.
- Tables/lists: sticky header, sortable columns where useful, row actions in one consistent place, a real empty state, pagination or virtualization for long lists.
- Modals: only for short, blocking decisions. Trap focus, close on Esc, return focus on close.
- Toasts: confirm the result using the same verb as the button ("Booking confirmed"). Never use a toast for errors that need action.
- Skeletons for loading content, spinners only for short actions.

## Implementation
- React + TypeScript, small composable components, props typed
- Use accessible primitives (Radix / shadcn) rather than custom dropdowns, dialogs, and tabs
- No inline magic numbers; use tokens
- Responsive by layout (grid/flex/container queries), not by hiding things