export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function ensure(condition: unknown, error: AppError): asserts condition {
  if (!condition) {
    throw error;
  }
}
