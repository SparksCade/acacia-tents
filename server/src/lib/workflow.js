// Booking status flow (see spec: "Booking workflow").
export const FLOW = ['enquiry', 'quoted', 'tentative', 'confirmed', 'dispatched', 'setup', 'returned', 'closed'];
export const EXITS = { enquiry: ['lost'], quoted: ['lost'], tentative: ['released'] };

export function nextStatus(status) {
  const i = FLOW.indexOf(status);
  return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null;
}

/**
 * Checks whether a booking may move to `to`. Returns an error message, or null if allowed.
 * ctx: { conflicts: [], paid, totals: { total, deposit }, isOwner, override }
 */
export function checkTransition(booking, to, ctx) {
  const from = booking.status;
  const allowed = nextStatus(from) === to || (EXITS[from] || []).includes(to);
  if (!allowed) return `Cannot move from ${from} to ${to}.`;
  if (to === 'tentative' && ctx.conflicts.length) return 'Not enough stock on these dates.';
  if (to === 'confirmed') {
    if (ctx.conflicts.length) return 'Stock clash: fix quantities before confirming.';
    const depositOk = ctx.paid >= ctx.totals.deposit || Boolean(booking.lpoNumber);
    if (!depositOk && !(ctx.isOwner && ctx.override)) return 'Record the deposit (or an LPO) before confirming.';
  }
  if (to === 'closed' && ctx.paid < ctx.totals.total) return 'Balance not yet paid.';
  return null;
}
