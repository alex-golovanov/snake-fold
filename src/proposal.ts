import { type Mask, normalize, type Target } from "./mask";
import { type Figure, importRecipe } from "./solver";
export type Proposal = { target: Target } | { figure: Figure };
export function readProposal(text: string, mask: Mask): Proposal {
  if (text.length > 32_768) throw Error("Keep the proposal under 32 KB.");
  let data: { version?: unknown; rows?: unknown; name?: unknown } | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("Paste the JSON object without surrounding text.");
  }
  if (data?.version === 1 && Array.isArray(data.rows)) {
    const rows: unknown[] = data.rows;
    const w = typeof rows[0] === "string" ? rows[0].length : 0;
    if (
      w < 4 ||
      w > 64 ||
      rows.length < 4 ||
      rows.length > 64 ||
      !rows.every(
        (r) => typeof r === "string" && r.length === w && /^[.#]+$/.test(r),
      )
    )
      throw Error(
        "Use 4–64 equal-width rows of dots and # marks, 4–64 columns wide.",
      );
    return {
      target: {
        name:
          typeof data.name === "string" && data.name.trim()
            ? data.name.trim().slice(0, 60)
            : "AI outline",
        mask: normalize(
          rows
            .join("")
            .split("")
            .map((c) => Number(c === "#")),
          w,
          rows.length,
        ),
      },
    };
  }
  return { figure: importRecipe(text, mask) };
}
