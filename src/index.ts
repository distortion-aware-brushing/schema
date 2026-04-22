export const DAB_SCHEMA_VERSION = "1.0" as const;

export type NumericMatrix = number[][];

export type CsrSimilarity = {
  format: "csr";
  metric: "snn";
  data: number[];
  indices: number[];
  indptr: number[];
  shape: [number, number];
  params?: {
    k?: number;
  };
};

export type DabRawInput = {
  hd: NumericMatrix;
  ld: NumericMatrix;
  labels?: Array<string | number>;
  features?: string[];
  metadata?: Record<string, unknown>;
};

export type DabDataset = {
  schemaVersion: typeof DAB_SCHEMA_VERSION;
  hd: NumericMatrix;
  ld: NumericMatrix;
  similarity: CsrSimilarity;
  knn: number[][];
  labels?: Array<string | number>;
  features?: string[];
  metadata?: Record<string, unknown>;
};

export type DabValidationResult = {
  ok: boolean;
  errors: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateFiniteMatrix(
  value: unknown,
  name: string,
  expectedColumns?: number
): { matrix?: NumericMatrix; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(value)) {
    return { errors: [`${name} must be a 2D numeric array.`] };
  }
  if (value.length === 0) {
    return { errors: [`${name} must contain at least one row.`] };
  }

  let columns: number | undefined = expectedColumns;
  value.forEach((row, rowIndex) => {
    if (!Array.isArray(row)) {
      errors.push(`${name}[${rowIndex}] must be an array.`);
      return;
    }
    if (row.length === 0) {
      errors.push(`${name}[${rowIndex}] must contain at least one value.`);
      return;
    }
    if (columns === undefined) {
      columns = row.length;
    }
    if (row.length !== columns) {
      errors.push(`${name}[${rowIndex}] has ${row.length} columns; expected ${columns}.`);
    }
    row.forEach((cell, columnIndex) => {
      if (typeof cell !== "number" || !Number.isFinite(cell)) {
        errors.push(`${name}[${rowIndex}][${columnIndex}] must be a finite number.`);
      }
    });
  });

  return { matrix: errors.length === 0 ? (value as NumericMatrix) : undefined, errors };
}

export function validateRawInput(input: unknown): DabValidationResult {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ["input must be an object."] };
  }

  const hd = validateFiniteMatrix(input.hd, "hd");
  const ld = validateFiniteMatrix(input.ld, "ld", 2);
  errors.push(...hd.errors, ...ld.errors);

  const rowCount = hd.matrix?.length;
  if (rowCount !== undefined && ld.matrix !== undefined && ld.matrix.length !== rowCount) {
    errors.push(`ld row count ${ld.matrix.length} must match hd row count ${rowCount}.`);
  }

  if (input.labels !== undefined) {
    if (!Array.isArray(input.labels)) {
      errors.push("labels must be an array when provided.");
    } else if (rowCount !== undefined && input.labels.length !== rowCount) {
      errors.push(`labels length ${input.labels.length} must match hd row count ${rowCount}.`);
    } else if (input.labels.some((label) => !["string", "number"].includes(typeof label))) {
      errors.push("labels may only contain strings or numbers.");
    }
  }

  if (input.features !== undefined) {
    if (!Array.isArray(input.features) || input.features.some((feature) => typeof feature !== "string")) {
      errors.push("features must be an array of strings when provided.");
    } else if (hd.matrix !== undefined && input.features.length !== hd.matrix[0].length) {
      errors.push(`features length ${input.features.length} must match hd column count ${hd.matrix[0].length}.`);
    }
  }

  if (input.metadata !== undefined && !isRecord(input.metadata)) {
    errors.push("metadata must be an object when provided.");
  }

  return { ok: errors.length === 0, errors };
}

export function assertRawInput(input: unknown): asserts input is DabRawInput {
  const result = validateRawInput(input);
  if (!result.ok) {
    throw new Error(result.errors.join("\n"));
  }
}

export function validateDabDataset(dataset: unknown): DabValidationResult {
  const errors: string[] = [];
  const rawResult = validateRawInput(dataset);
  errors.push(...rawResult.errors);

  if (!isRecord(dataset)) {
    return { ok: false, errors };
  }

  if (dataset.schemaVersion !== DAB_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be "${DAB_SCHEMA_VERSION}".`);
  }

  const n = Array.isArray(dataset.hd) ? dataset.hd.length : undefined;
  const similarity = dataset.similarity;
  if (!isRecord(similarity)) {
    errors.push("similarity must be an object.");
  } else {
    if (similarity.format !== "csr") errors.push('similarity.format must be "csr".');
    if (similarity.metric !== "snn") errors.push('similarity.metric must be "snn".');
    if (!Array.isArray(similarity.data) || similarity.data.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
      errors.push("similarity.data must be an array of finite numbers.");
    }
    if (!Array.isArray(similarity.indices) || similarity.indices.some((v) => !Number.isInteger(v) || v < 0)) {
      errors.push("similarity.indices must be an array of non-negative integers.");
    }
    if (!Array.isArray(similarity.indptr) || similarity.indptr.some((v) => !Number.isInteger(v) || v < 0)) {
      errors.push("similarity.indptr must be an array of non-negative integers.");
    }
    if (
      !Array.isArray(similarity.shape) ||
      similarity.shape.length !== 2 ||
      !similarity.shape.every((v) => Number.isInteger(v) && v >= 0)
    ) {
      errors.push("similarity.shape must be a [rows, columns] integer tuple.");
    } else if (n !== undefined && (similarity.shape[0] !== n || similarity.shape[1] !== n)) {
      errors.push(`similarity.shape must be [${n}, ${n}].`);
    }
    if (
      Array.isArray(similarity.data) &&
      Array.isArray(similarity.indices) &&
      similarity.data.length !== similarity.indices.length
    ) {
      errors.push("similarity.data length must match similarity.indices length.");
    }
    if (Array.isArray(similarity.indptr) && n !== undefined && similarity.indptr.length !== n + 1) {
      errors.push(`similarity.indptr length must be ${n + 1}.`);
    }
  }

  if (!Array.isArray(dataset.knn)) {
    errors.push("knn must be a 2D integer array.");
  } else if (n !== undefined && dataset.knn.length !== n) {
    errors.push(`knn row count ${dataset.knn.length} must match hd row count ${n}.`);
  } else {
    dataset.knn.forEach((row, rowIndex) => {
      if (!Array.isArray(row) || row.some((value) => !Number.isInteger(value) || value < 0 || (n !== undefined && value >= n))) {
        errors.push(`knn[${rowIndex}] must contain valid point indices.`);
      }
    });
  }

  return { ok: errors.length === 0, errors };
}

export function assertDabDataset(dataset: unknown): asserts dataset is DabDataset {
  const result = validateDabDataset(dataset);
  if (!result.ok) {
    throw new Error(result.errors.join("\n"));
  }
}
