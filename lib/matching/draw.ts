export type ParticipantId = string;

export interface DrawInput {
  participantIds: ParticipantId[];
  /** Excluded pairs (bidirectional). */
  exclusions: Array<[ParticipantId, ParticipantId]>;
  /** Optional injected RNG returning float in [0,1) for deterministic tests. */
  rng?: () => number;
}

export interface DrawResult {
  /** Map of giverId -> receiverId */
  assignments: Map<ParticipantId, ParticipantId>;
}

export class DrawError extends Error {
  code: "INSUFFICIENT_PARTICIPANTS" | "NO_VALID_MATCH" | "INVALID_INPUT";

  constructor(code: DrawError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a constrained Secret Santa assignment (derangement with exclusions).
 * Uses randomized backtracking with MRV (minimum remaining values) heuristic.
 * Suitable for typical group sizes; for very large groups prefer Hopcroft-Karp based matching.
 */
export function generateAssignments(input: DrawInput): DrawResult {
  const rng = input.rng ?? Math.random;
  const ids = [...new Set(input.participantIds)];

  if (ids.length < 2) {
    throw new DrawError("INSUFFICIENT_PARTICIPANTS", "At least two participants are required.");
  }

  const idSet = new Set(ids);
  const blocked = new Map<ParticipantId, Set<ParticipantId>>();
  for (const id of ids) blocked.set(id, new Set([id])); // no self-match

  for (const [a, b] of input.exclusions) {
    if (!idSet.has(a) || !idSet.has(b) || a === b) {
      throw new DrawError("INVALID_INPUT", "Exclusion references unknown or identical participant.");
    }
    blocked.get(a)!.add(b);
    blocked.get(b)!.add(a);
  }

  const candidates = new Map<ParticipantId, ParticipantId[]>();
  for (const giver of ids) {
    const options = ids.filter((r) => !blocked.get(giver)!.has(r));
    candidates.set(giver, shuffle(options, rng));
  }

  // Fail fast if any giver has no options.
  for (const [giver, options] of candidates) {
    if (options.length === 0) {
      throw new DrawError("NO_VALID_MATCH", `No valid recipient options for participant ${giver}.`);
    }
  }

  const order = [...ids].sort((a, b) => candidates.get(a)!.length - candidates.get(b)!.length);
  const assignment = new Map<ParticipantId, ParticipantId>();
  const usedReceivers = new Set<ParticipantId>();

  function backtrack(index: number): boolean {
    if (index === order.length) return true;

    // Recompute MRV among remaining givers for better pruning.
    const remaining = order
      .slice(index)
      .map((g) => ({
        g,
        options: candidates.get(g)!.filter((r) => !usedReceivers.has(r)),
      }))
      .sort((a, b) => a.options.length - b.options.length);

    const { g: giver, options } = remaining[0];
    // Move chosen giver to current position.
    const pos = order.indexOf(giver, index);
    [order[index], order[pos]] = [order[pos], order[index]];

    for (const receiver of shuffle(options, rng)) {
      if (usedReceivers.has(receiver)) continue;
      assignment.set(giver, receiver);
      usedReceivers.add(receiver);
      if (backtrack(index + 1)) return true;
      usedReceivers.delete(receiver);
      assignment.delete(giver);
    }

    // restore order
    [order[index], order[pos]] = [order[pos], order[index]];
    return false;
  }

  const ok = backtrack(0);
  if (!ok || assignment.size !== ids.length) {
    throw new DrawError(
      "NO_VALID_MATCH",
      "Unable to generate a valid Secret Santa arrangement with the current exclusion rules. Please review your exclusions or participant list.",
    );
  }

  // Final validation (defensive): complete permutation, no self-match, no exclusions.
  const receivers = new Set<ParticipantId>();
  for (const [giver, receiver] of assignment) {
    if (giver === receiver) throw new DrawError("NO_VALID_MATCH", "Invalid self-assignment generated.");
    if (blocked.get(giver)!.has(receiver)) {
      throw new DrawError("NO_VALID_MATCH", "Invalid excluded assignment generated.");
    }
    if (receivers.has(receiver)) throw new DrawError("NO_VALID_MATCH", "Duplicate receiver generated.");
    receivers.add(receiver);
  }
  if (receivers.size !== ids.length) throw new DrawError("NO_VALID_MATCH", "Incomplete assignment.");

  return { assignments: assignment };
}
