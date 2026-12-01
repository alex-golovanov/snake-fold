import { blockedPair } from "./collision";
import { chain, type Move } from "./mechanism";

// Search backwards from the complete figure. A step that clears on unfolding
// clears along the same arc in reverse when building from the straight chain.
export function planUnfold(
  turns: readonly number[],
  budget: number,
): Move[] | null {
  const path: Move[] = [],
    seen = new Set<string>();
  const pose = turns.map((t) => ((t % 4) + 4) % 4);
  function visit(): boolean {
    const active = pose.flatMap((v, i) => (v ? [i] : []));
    if (active.length === 0) return true;
    const k = pose.join("");
    if (seen.has(k) || budget-- <= 0) return false;
    seen.add(k);
    const geometry = chain(pose);
    active.sort(
      (a, b) =>
        Math.min(a, pose.length - 1 - a) - Math.min(b, pose.length - 1 - b),
    );
    for (const partial of [false, true])
      for (const i of active) {
        const from = pose[i];
        if (partial && from !== 2) continue;
        const choices =
          from === 2 ? (partial ? [-1, 1] : [-2, 2]) : [from === 1 ? -1 : 1];
        for (const clicks of choices) {
          const m = { joint: i + 1, clicks };
          if (blockedPair(geometry, m)) continue;
          pose[i] = (from + clicks + 4) % 4;
          path.push(m);
          if (visit()) return true;
          path.pop();
          pose[i] = from;
          if (budget <= 0) return false;
        }
      }
    return false;
  }
  return visit()
    ? path.reverse().map((m) => ({ joint: m.joint, clicks: -m.clicks }))
    : null;
}
