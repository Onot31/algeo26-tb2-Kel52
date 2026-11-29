export type ApiError = {
  code?: string;
  message?: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readApiError(body: unknown): ApiError {
  if (!isRecord(body) || !isRecord(body.error)) {
    return {};
  }

  return {
    code: typeof body.error.code === "string" ? body.error.code : undefined,
    message:
      typeof body.error.message === "string" ? body.error.message : undefined,
  };
}
