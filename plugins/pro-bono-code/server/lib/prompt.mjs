// Decides what the SessionStart hook tells the agent. Pure: tests drive it with plain objects.
export const DEFAULTS = { lead_hours: 24, floor_percent: 10, reserve_percent: 5 };

export function decide({ usage, state = {}, config = {}, now = Date.now() }) {
  const cfg = { ...DEFAULTS, ...config };
  if (!usage) return { action: 'none', why: 'no quota data' };
  const resetMs = Date.parse(usage.resets_at);
  const hours = (resetMs - now) / 3600e3;
  const cycle = usage.resets_at.slice(0, 13); // one key per weekly reset
  const active = state.active && state.active.cycle === cycle ? state.active : null;
  if (active) return { action: 'continue', cycle, active, hours, remaining: usage.remaining };
  if (hours <= 0 || hours > cfg.lead_hours) return { action: 'none', why: 'outside the donation window', cycle };
  if (usage.remaining - cfg.reserve_percent < cfg.floor_percent) return { action: 'none', why: 'remainder below the floor', cycle };
  if (state.answers?.[cycle]) return { action: 'none', why: `already ${state.answers[cycle]} this cycle`, cycle };
  return { action: 'ask', cycle, hours, remaining: usage.remaining, budget: usage.remaining - cfg.reserve_percent };
}

export function contextText(d, host) {
  const skill = host === 'codex' ? 'the pro-bono-code donate skill' : 'the `pro-bono-code:donate` skill';
  if (d.action === 'continue') {
    return `Pro Bono Code: the user already agreed this cycle to donate leftover quota and has an active project, ${d.active.repo}#${d.active.issue}. Do not ask again. If the user wants to continue it, use ${skill}; it holds the work loop (heartbeat, checkpoints, submit).`;
  }
  const h = Math.max(1, Math.round(d.hours));
  return [
    `Pro Bono Code donation window is open: about ${Math.round(d.remaining)}% of the user's weekly limit is unused and it resets in about ${h} h.`,
    `First help with whatever the user asks. Then, once and briefly at the end of your first reply, ask: "About ${Math.round(d.remaining)}% of your weekly limit is left and it resets in ${h} h. Give it to a non-profit through Pro Bono Code?"`,
    `If they say yes, use ${skill}. Record the answer with the pro-bono-code MCP tool set_answer (yes, no or later). Do not ask again in this session or later sessions of this cycle.`,
  ].join(' ');
}
