---
name: ux-flows
description: Use when designing user journeys, booking or signup flows, dashboards, onboarding, error handling, or microcopy. Focuses on task completion, clarity, and trust.
---

# UX Flows

## Start from the task
1. Name the user and their goal in one sentence ("A visitor wants to book a first session without feeling pressured").
2. Map the shortest path from landing to done. Count the steps and fields. Remove everything that isn't needed.
3. List the failure paths: slot taken, network down, expired token, double submit. Design each one.

## Principles
- Ask for the minimum. Collect extra details after the commitment, not before.
- Show progress and what happens next ("You'll get a confirmation on WhatsApp within 5 minutes").
- Make state visible: pending, confirmed, cancelled, synced, failed.
- Prevent errors first, explain second: disable unavailable slots, constrain inputs, confirm destructive actions with specific wording ("Cancel session on 12 Dec, 4:00 PM?").
- Make actions reversible where possible (undo, reschedule).
- Optimistic UI only when failure is rare and recoverable.

## Writing
- Plain words, active voice, sentence case.
- Errors: what happened + how to fix it. No blame, no apologies, no vague "Something went wrong".
- Empty states: say what belongs here and give the next action.
- Same term for the same thing everywhere (don't mix "appointment", "booking", and "session").

## Sensitive-context products (therapy, health, finance)
- Calm, low-pressure visuals; no countdown timers, no fake scarcity
- State plainly what data is collected and who sees it
- Keep names and notes out of notifications, URLs, and analytics events
- Crisis information must be reachable in one tap from every page where relevant

## Dashboards (for the therapist / admin)
- Lead with what needs action today: new leads, unconfirmed bookings, a failed calendar sync
- Default filters sensible; remember the user's last view
- Surface integration health as a visible banner ("Google Calendar disconnected. Reconnect")
- Bulk actions for repetitive work; keyboard shortcuts for power users

## Verify
Walk the flow once as a first-time mobile user and once as an error case. Fix the first point where you hesitated.