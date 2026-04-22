import { describe, expect, it } from "vitest";
import { DAB_SCHEMA_VERSION, validateDabDataset, validateRawInput } from "../src";

describe("@dabrush/schema", () => {
  it("accepts valid raw input", () => {
    expect(
      validateRawInput({
        hd: [
          [0, 1],
          [1, 0]
        ],
        ld: [
          [0, 0],
          [1, 1]
        ],
        labels: ["a", "b"],
        features: ["x", "y"]
      }).ok
    ).toBe(true);
  });

  it("rejects row count mismatches", () => {
    const result = validateRawInput({ hd: [[0], [1]], ld: [[0, 0]] });
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toContain("row count");
  });

  it("accepts a minimal CSR dataset", () => {
    const result = validateDabDataset({
      schemaVersion: DAB_SCHEMA_VERSION,
      hd: [
        [0, 1],
        [1, 0]
      ],
      ld: [
        [0, 0],
        [1, 1]
      ],
      similarity: {
        format: "csr",
        metric: "snn",
        data: [1],
        indices: [1],
        indptr: [0, 1, 1],
        shape: [2, 2]
      },
      knn: [[1], [0]]
    });
    expect(result.ok).toBe(true);
  });
});
