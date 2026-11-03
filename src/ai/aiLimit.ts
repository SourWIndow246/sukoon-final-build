// The smart chat's daily-limit error, on its own so the chat can recognise it without loading the
// network client (tests replace that client wholesale).

/** The account has used today's smart-chat replies; the chat offers the practice chat instead. */
export class AiLimitError extends Error {
  constructor() {
    super("The smart chat has reached today's limit.");
    this.name = 'AiLimitError';
  }
}

export function isAiLimitError(error: unknown): error is AiLimitError {
  return error instanceof AiLimitError;
}
