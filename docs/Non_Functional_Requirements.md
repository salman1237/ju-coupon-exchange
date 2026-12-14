# Non-Functional Requirements

Read when: a feature is functionally done but not yet verified for polish,
performance, accessibility, or responsiveness.

## Design
- Light background, modern/clean visual style. No dark-mode requirement for v1.
- Fonts: Hind Siliguri (or Noto Sans Bengali) for Bangla text, paired with a
  standard English sans (e.g. Inter), loaded via `@fontsource`.
- Mobile-first. Verified at 360px, 768px, 1280px viewport widths — resize/test
  all three before marking a UI feature `passing`.
- Thumb-friendly floating "Post coupon" action button on mobile.

## Motion
- Subtle, purposeful animation only: page transitions, staggered card entrance
  on the board, button press feedback, toasts, skeleton loaders while data
  loads.
- Every Framer Motion animation must respect `prefers-reduced-motion` (check via
  `useReducedMotion()` or a shared wrapper component — pick one pattern and
  reuse it, don't reimplement the check per component).

## States
- Every data-driven view has explicit loading (skeleton, not spinner-only where
  layout is known), empty ("no coupons posted yet"), and error ("couldn't load,
  retry") states.
- Forms show inline validation errors per field, not just a top-level toast.

## Accessibility
- All form inputs have associated `<label>`s.
- Full keyboard navigation: tab order, visible focus states, modals trap focus
  and close on Escape.
- Color contrast meets WCAG AA (4.5:1 for body text) — check actual computed
  contrast, don't eyeball it ("contrast is 2.1:1, below AA 4.5:1" is the right
  kind of note if something fails, not "it doesn't feel right").

## Performance
- No noticeable jank on the board with realistic data volumes (hundreds of
  entries per event) — paginate or virtualize if needed once real data size is
  known; don't over-engineer this before there's a reason to.
- API responses for list endpoints should support basic pagination/limit params
  from the start even if the UI doesn't yet page through them.

## Security (restated from Rules.md for the done-definition)
- No PINs or manage tokens ever appear in a network response other than the
  one-time create-entry response, and never in client-side logs/console.
- No personal data (phone numbers) in server logs beyond what's operationally
  necessary; never logged in plaintext analytics.

## Definition of "done" for a UI feature
1. Works end-to-end in a real browser (not just unit-tested), at all three
   breakpoints.
2. Loading/empty/error states all manually triggered and checked once.
3. No console errors/warnings.
4. `make check` green.
5. `claude-progress.md` updated with what was manually verified and how.
