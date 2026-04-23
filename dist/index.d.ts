export declare const DAB_SCHEMA_VERSION: "1.0";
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
export declare function validateRawInput(input: unknown): DabValidationResult;
export declare function assertRawInput(input: unknown): asserts input is DabRawInput;
export declare function validateDabDataset(dataset: unknown): DabValidationResult;
export declare function assertDabDataset(dataset: unknown): asserts dataset is DabDataset;
