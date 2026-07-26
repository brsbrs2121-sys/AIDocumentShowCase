export type ErrorMetadata = Readonly<Record<string, string | number | boolean | undefined>>;

export class AppError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly userMessage: string;
  readonly metadata?: ErrorMetadata;

  constructor(options: {
    code: string;
    userMessage: string;
    statusCode: number;
    cause?: unknown;
    metadata?: ErrorMetadata;
  }) {
    super(options.userMessage, { cause: options.cause });
    this.name = "AppError";
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.userMessage = options.userMessage;
    this.metadata = options.metadata;
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  return new AppError({
    code: "INTERNAL_ERROR",
    userMessage: "The request could not be completed.",
    statusCode: 500,
    cause: error,
  });
}
