import type { IncomingMessage, ServerResponse } from 'node:http';
import { getGeminiHealthStatus } from './_shared.ts';

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  const result = getGeminiHealthStatus();
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(result.body));
}
