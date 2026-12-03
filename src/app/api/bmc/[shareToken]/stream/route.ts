import { NextRequest } from 'next/server';
import { bmcEventEmitter } from '@/lib/bmc-events';
import { checkRateLimit } from '@/lib/auth/server-auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await context.params;
  const cleanToken = (shareToken || '').trim().slice(0, 80);
  if (!cleanToken || !/^[A-Za-z0-9_-]{8,80}$/.test(cleanToken)) {
    return new Response('Invalid shareToken', { status: 400 });
  }

  const xff = request.headers.get('x-forwarded-for');
  const hops = xff ? xff.split(',').map((h) => h.trim()).filter(Boolean) : [];
  const clientIp =
    (process.env.TRUST_CLOUDFLARE_HEADERS === 'true'
      ? request.headers.get('cf-connecting-ip')?.trim()
      : '') ||
    (hops.length > 0 ? hops[hops.length - 1] : 'anon');
  const rl = checkRateLimit(`sse:bmc:${clientIp}`, 30, 60_000);
  if (!rl.allowed) {
    return new Response('Too many stream connections', { status: 429 });
  }

  const encoder = new TextEncoder();
  const channel = `bmc:${cleanToken}`;

  let cleanupFn: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (payload: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      // Initial connected ping
      sendEvent({ type: 'connected', ts: Date.now() });

      const onUpdate = (ev: { ts: number }) => {
        sendEvent({ type: 'board_updated', ts: ev.ts });
      };

      bmcEventEmitter.on(channel, onUpdate);

      // Keepalive comment every 20s so proxies/browsers keep the SSE connection open
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20_000);

      cleanupFn = () => {
        clearInterval(heartbeat);
        bmcEventEmitter.off(channel, onUpdate);
      };

      request.signal.addEventListener('abort', () => {
        if (cleanupFn) {
          cleanupFn();
          cleanupFn = null;
        }
        try {
          controller.close();
        } catch {
          // Ignore already closed
        }
      });
    },
    cancel() {
      if (cleanupFn) {
        cleanupFn();
        cleanupFn = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
