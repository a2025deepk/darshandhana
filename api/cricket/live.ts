import type { IncomingMessage, ServerResponse } from 'node:http';

type VercelReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (body: unknown) => void;
};

function sendJson(res: VercelRes, statusCode: number, body: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(body);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(body));
}

/**
 * Copyrighted broadcast cricket feeds (IPL, ICC, Cricket Australia, Sports Tak, etc.)
 * have been completely removed to keep DarshanDhana 100% copyright-free.
 */
export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  sendJson(res, 200, {
    matches: [],
    provider: 'copyright-free-disabled',
    filter: 'all',
    keyConfigured: Boolean((process.env.YOUTUBE_API_KEY || '').trim()),
    notice: 'Copyrighted broadcast match feeds have been removed for 100% copyright safety.',
  });
}
