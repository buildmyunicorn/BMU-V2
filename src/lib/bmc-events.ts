import { EventEmitter } from 'events';

const globalForBmcEvents = globalThis as unknown as {
  bmcEmitter: EventEmitter | undefined;
};

export const bmcEventEmitter =
  globalForBmcEvents.bmcEmitter ?? new EventEmitter();

bmcEventEmitter.setMaxListeners(200);

if (process.env.NODE_ENV !== 'production') {
  globalForBmcEvents.bmcEmitter = bmcEventEmitter;
}

export function broadcastBmcBoardUpdate(shareToken: string): void {
  if (!shareToken) return;
  bmcEventEmitter.emit(`bmc:${shareToken}`, { ts: Date.now() });
}
