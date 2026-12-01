import type { Mask } from "./mask";
import { readProposal } from "./proposal";
import { search } from "./solver";
export type Job =
  | { kind: "search"; mask: Mask; lengths: number[] }
  | { kind: "import"; mask: Mask; text: string };
self.onmessage = (event: MessageEvent<Job>) => {
  try {
    const job = event.data;
    if (job.kind === "import")
      self.postMessage({
        kind: "proposal",
        proposal: readProposal(job.text, job.mask),
      });
    else
      for (const length of job.lengths)
        self.postMessage({ kind: "figure", figure: search(job.mask, length) });
    self.postMessage({ kind: "done" });
  } catch (error) {
    self.postMessage({
      kind: "error",
      message: error instanceof Error ? error.message : "Search failed.",
    });
  }
};
