export function runAiDirector(
  body: Record<string, unknown>,
  apiKey: string
): Promise<{ status: number; payload: Record<string, unknown> }>;
