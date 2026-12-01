import type { Move } from "./mechanism";
export function stepInstruction(move: Move) {
  const clicks = Math.abs(move.clicks);
  const direction = move.clicks > 0 ? "counterclockwise" : "clockwise";
  return `Hold wedge ${move.joint}. Twist the tail ${direction} ${clicks === 1 ? "one click" : "two clicks"}.`;
}
export function stepFrom(progress: number, direction: -1 | 1, end: number) {
  const next =
    direction > 0
      ? Math.floor(progress + 1e-8) + 1
      : Math.ceil(progress - 1e-8) - 1;
  return Math.max(0, Math.min(end, next));
}
