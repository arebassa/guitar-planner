/**
 * p-toggleswitch binds its own (click) listener on its host element. When a
 * container wraps it with an additional click handler (e.g. to also let a
 * click on adjacent label text toggle the switch), that handler must skip
 * clicks whose target is inside the switch itself, or the same physical
 * click double-fires and cancels out. See ADR-0062 — this replaces the
 * `<label>`-wraps-`p-toggleswitch` pattern, which has this exact bug natively
 * (native label→control click forwarding fires once, the switch's own host
 * listener fires again from the same bubbling click).
 */
export function isToggleSwitchTarget(event: MouseEvent): boolean {
  return !!(event.target as HTMLElement).closest('p-toggleswitch')
}
