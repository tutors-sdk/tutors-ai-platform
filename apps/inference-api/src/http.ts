import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { createPlatformHandler, type Services } from '@tutors-ai/contract/http';

/** The contract's own HTTP handler, on Node's server. */
export function createHandler(services: Services): RequestListener {
  const handle = createPlatformHandler(services);
  return (req, res) => {
    handle(toRequest(req))
      .then((response) => send(res, response))
      .catch(() => res.destroy());
  };
}

function toRequest(req: IncomingMessage): Request {
  const method = req.method ?? 'GET';
  const headers = Object.entries(req.headers).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]]));
  const body = method === 'GET' || method === 'HEAD' ? {} : { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' as const };
  // The path is the caller's; joined to an address rather than resolved, so "//host/path" stays a path.
  return new Request(`http://localhost${req.url ?? '/'}`, { method, headers, ...body });
}

async function send(res: ServerResponse, response: Response): Promise<void> {
  const payload = Buffer.from(await response.arrayBuffer());
  res.writeHead(response.status, { ...Object.fromEntries(response.headers), 'content-length': payload.length });
  res.end(payload);
}
