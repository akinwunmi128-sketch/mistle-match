import { describe, expect, it } from "vitest";
import { generateAssignments, DrawError } from "@/lib/matching/draw";

function seqRng(values: number[]) {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i++;
    return v;
  };
}

describe("generateAssignments", () => {
  it("creates a valid derangement for a simple group", () => {
    const ids = ["a", "b", "c", "d"];
    const { assignments } = generateAssignments({ participantIds: ids, exclusions: [], rng: seqRng([0.1, 0.9, 0.2, 0.3]) });
    expect(assignments.size).toBe(4);
    for (const id of ids) {
      expect(assignments.get(id)).toBeTruthy();
      expect(assignments.get(id)).not.toBe(id);
    }
    // uniqueness of receivers
    expect(new Set(assignments.values()).size).toBe(4);
  });

  it("respects exclusions", () => {
    const ids = ["a", "b", "c", "d"];
    const { assignments } = generateAssignments({
      participantIds: ids,
      exclusions: [["a", "b"], ["c", "d"]],
      rng: seqRng([0.0, 0.1, 0.2, 0.3, 0.4]),
    });
    expect(assignments.get("a")).not.toBe("b");
    expect(assignments.get("b")).not.toBe("a");
    expect(assignments.get("c")).not.toBe("d");
    expect(assignments.get("d")).not.toBe("c");
    for (const id of ids) {
      expect(assignments.get(id)).not.toBe(id);
    }
    expect(new Set(assignments.values()).size).toBe(4);
  });

  it("supports odd participant counts", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const { assignments } = generateAssignments({ participantIds: ids, exclusions: [], rng: seqRng([0.2, 0.7, 0.1, 0.4]) });
    expect(assignments.size).toBe(5);
    expect(new Set(assignments.values()).size).toBe(5);
  });

  it("throws when matching is impossible", () => {
    const ids = ["a", "b", "c"];
    expect(() =>
      generateAssignments({
        participantIds: ids,
        exclusions: [
          ["a", "b"],
          ["a", "c"],
        ],
      }),
    ).toThrowError(DrawError);
  });

  it("requires at least two participants", () => {
    expect(() => generateAssignments({ participantIds: ["a"], exclusions: [] })).toThrowError(DrawError);
  });
});
