import type { IncomingMessage, ServerResponse } from 'node:http';
import { getGeminiHealthStatus } from './_shared.ts';

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  const result = await getGeminiHealthStatus();
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(result.body));
}
