import { iou, type Mask } from "./mask";
import { chain } from "./mechanism";
import { profileFit } from "./profile-fit";
import { frontView, outline, silhouette, type View } from "./projection";
import {
  alternatives,
  makeRater,
  spatialCandidates,
  tuneSpatial,
} from "./spatial-search";

type Candidate = { turns: number[]; angle: number; score: number };
// The image fixes a reference direction. Refine the direction and fold
// geometry together, while favoring shapes that survive a small orbit.
function matchView(mask: Mask, candidate: Candidate) {
  const poses = chain(candidate.turns);
  const measure = (angle: number, view: View) =>
    iou(mask, outline(poses, angle, view));
  let best = {
    angle: candidate.angle,
    view: frontView,
    score: candidate.score,
  };
  for (const delta of [0.2, 0.07]) {
    const center = best;
    for (const yaw of [-delta, 0, delta])
      for (const pitch of [-delta, 0, delta])
        for (const roll of [-delta / 2, 0, delta / 2]) {
          if (!yaw && !pitch && !roll) continue;
          const view = {
              yaw: center.view.yaw + yaw,
              pitch: center.view.pitch + pitch,
            },
            angle = center.angle + roll;
          const score = measure(angle, view);
          if (score > best.score) best = { angle, view, score };
        }
  }
  const adjacent = Math.min(
    ...[-1, 1].map((sign) =>
      measure(best.angle, {
        yaw: best.view.yaw + sign * 0.12,
        pitch: best.view.pitch + sign * 0.08,
      }),
    ),
  );
  return {
    ...candidate,
    ...best,
    quality: 0.85 * best.score + 0.15 * adjacent,
  };
}
type MatchedCandidate = ReturnType<typeof matchView>;
// Once a camera direction is known, adjust joints in that view as well.
// Keep several different fold sequences because the closest silhouette may
// still be impossible to reach from the straight chain.
function refineMatched(
  mask: Mask,
  length: number,
  seeds: MatchedCandidate[],
  profile: (m: Mask) => number,
) {
  const rate = makeRater(mask, length);
  let seed = 938916;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function evaluate(turns: number[], angle: number, view: View) {
    const raster = silhouette(turns, angle, view);
    const score = iou(mask, raster),
      quality = 0.55 * score + 0.45 * profile(raster);
    return { turns, angle, view, score, quality };
  }
  let beam = seeds
    .map((s) => evaluate(s.turns, s.angle, s.view))
    .sort((a, b) => b.quality - a.quality)
    .slice(0, 12);
  const out = [...beam],
    seen = new Set<string>();
  for (let round = 0; round < 22; round++) {
    const next = [...beam];
    for (const parent of beam) {
      for (let trial = 0; trial < 22; trial++) {
        const turns = [...parent.turns],
          view = { ...parent.view };
        let angle = parent.angle;
        const joint = Math.floor(random() * turns.length);
        if (trial < 4) {
          const delta = 0.1 * (2 * random() - 1);
          if (trial === 0) angle += delta;
          else if (trial === 1) view.yaw += delta;
          else view.pitch += delta;
        } else if (trial < 11) {
          const pos =
            trial < 8
              ? joint
              : (random() < 0.5 ? 0 : turns.length - 3) +
                Math.floor(random() * 3);
          turns[pos] = [0, 1, -1, 2][Math.floor(random() * 4)];
        } else {
          const width = 3 + Math.floor(random() * 3),
            start = Math.min(joint, turns.length - width);
          const choices = alternatives(turns.slice(start, start + width));
          turns.splice(
            start,
            width,
            ...choices[Math.floor(random() * choices.length)],
          );
        }
        const key = [
          turns.join(","),
          angle.toFixed(2),
          view.yaw.toFixed(2),
          view.pitch.toFixed(2),
        ].join("@");
        if (seen.has(key)) continue;
        seen.add(key);
        if (rate(turns, angle) === 0) continue;
        next.push(evaluate(turns, angle, view));
      }
    }
    const distinct = new Set<string>();
    beam = [];
    for (const c of next.sort((a, b) => b.quality - a.quality)) {
      const key = c.turns.join(",");
      if (distinct.has(key)) continue;
      distinct.add(key);
      beam.push(c);
      if (beam.length === 12) break;
    }
    if (round % 3 === 0) out.push(...beam.slice(0, 6));
  }
  return out.concat(beam);
}
export function fitSpatial(mask: Mask, length: number) {
  const profile = profileFit(mask);
  const seeds = spatialCandidates(mask, length);
  const tuned = tuneSpatial(mask, length, seeds);
  const unique = new Set<string>();
  const ranked = [...tuned, ...seeds]
    .filter((candidate) => {
      const key = `${candidate.turns.join(",")}@${candidate.angle}`;
      if (unique.has(key)) return false;
      unique.add(key);
      return true;
    })
    .map((candidate) => {
      const raster = silhouette(candidate.turns, candidate.angle);
      const score = iou(mask, raster);
      return {
        ...candidate,
        score,
        quality: 0.6 * score + 0.4 * profile(raster),
        signature: String.fromCharCode(...raster),
      };
    })
    .sort((a, b) => b.quality - a.quality);
  // Consider both total overlap and coverage of small features. Distinct
  // silhouettes get a chance before a crowd of depth variants fills the pool.
  const shortlist = new Map<string, Candidate>();
  for (const list of [ranked, [...ranked].sort((a, b) => b.score - a.score)]) {
    const seenProfiles = new Set<string>();
    for (const c of list) {
      const signature = c.signature;
      if (seenProfiles.has(signature)) continue;
      seenProfiles.add(signature);
      shortlist.set(`${c.turns.join(",")}@${c.angle}`, c);
      if (seenProfiles.size === 36) break;
    }
  }
  const angled = [...shortlist.values()]
    .map((c) => matchView(mask, c))
    .sort((a, b) => b.quality - a.quality);
  const improved = refineMatched(mask, length, angled, profile);
  const finalists = improved
    .concat(angled)
    .map((c) => {
      const nearby = Math.min(
        ...[-1, 1].map((sign) =>
          iou(
            mask,
            silhouette(c.turns, c.angle, {
              yaw: c.view.yaw + sign * 0.12,
              pitch: c.view.pitch + sign * 0.08,
            }),
          ),
        ),
      );
      return {
        ...c,
        quality:
          0.54 * c.score +
          0.38 * profile(silhouette(c.turns, c.angle, c.view)) +
          0.08 * nearby,
      };
    })
    .sort((a, b) => b.quality - a.quality);
  return finalists;
}
