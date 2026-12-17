# DOM evidence for safer Spark automation

The **Submit & next** beta uses selectors observed in the supplied Spark activity HTML:

- `[data-event="check"]` — **Check Answers**.
- `[data-event="forward_lo"]` — **Next learning object** (initially disabled in the supplied sample).
- `[data-event="sendscores"]` — **Results** (not currently clicked by the extension).

These are *DOM observations*, not a guarantee that invoking Check Answers sends the final LMS score. We deliberately do not click guessed `submit`, `forward` or general arrow controls.

## Help collect post-check evidence (no credentials)

Open an actual exercise in Chrome. Before and after manually selecting **Check Answers** and **Results**, run this command in DevTools Console **in the innermost exercise frame context**:

```javascript
(() => {
  const nodes = [...document.querySelectorAll('[data-event]')]
    .filter(el => /^(check|sendscores|forward_lo|forward)$/.test(el.dataset.event || ''));
  const output = nodes.map(el => ({
    event: el.dataset.event,
    text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90),
    disabled: Boolean(el.disabled),
    ariaDisabled: el.getAttribute('aria-disabled'),
    classes: [...el.classList].filter(x => /^[a-z][a-z0-9_-]{0,70}$/i.test(x)),
    visible: !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none'
  }));
  copy(JSON.stringify(output, null, 2));
  console.table(output);
})();
```

Send **only the copied JSON** plus a short note identifying the stage (before check / after check / after results), and whether the LMS grade was actually recorded. Do **not** copy `document.documentElement.outerHTML`, iframe URLs, headers, cookies, storage, profile fields or authentication tokens: those may contain private session data.

If the extension cannot confirm the state change, it stops safely. Full end-to-end auto-advance can be improved when live post-check and post-results state is documented and validated.

## Submit and Next diagnostics from v0.7.2

The observations below describe the v0.7.2 interface. Check the [changelog](../CHANGELOG.md) for later behavior.

### Observed on the real 1b | Grammar | 3 page

The supplied read-only diagnostic captured two manual clicks:

1. `Submit to Gradebook` (`data-event="submit"`) was visible, enabled and actionable. `Check Answers` (`data-event="check"`) was hidden and inactive. After around 1.2 seconds, Submit to Gradebook had an inactive class and `disabled=true`.
2. `Next` (`data-event="forward_lo"`) was still visible and enabled. A manual click made the old exercise iframe disappear by the final snapshot.

This establishes the **UI state flow**, not server-side gradebook persistence. No network status, gradebook confirmation, or individual answer values were captured.

### v0.7.2 behavior

- Requires a confirmed user click in the extension, verified filling for **all recognized items**, and an unchanged exercise/screen.
- Uses exactly one actionable `submit` control, otherwise exactly one actionable `check` control. It never clicks a hidden duplicate or a generic form submit.
- For `submit`, waits until the same connected button transitions into an inactive/disabled state. For `check`, waits for the historical check-state transition. A timeout or ambiguous transition stops automatic Next.
- If enabled in Settings, requests `forward_lo` only after the UI-state transition and only if exactly one such button is actionable. If a stage is ambiguous, stop and ask the user to inspect Spark; do **not** silently retry.
- `forward` is screen navigation *within* a learning object, not the same as `forward_lo`.
- Submit & Next is not a guarantee that an assignment has been stored in the gradebook. Verify completion in Spark.

### Collect additional evidence

Run `tools/inspect-submit-next.js` as a Chrome DevTools Snippet on the Spark Dashboard. Use the recorder when manually submitting a *different exercise type*; never click Submit just to create a diagnostic if the work is not ready. Review JSON before sharing.
