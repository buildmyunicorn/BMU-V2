'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  acquireOrRenewFieldLockAction,
  getModuleFieldLocksAction,
  releaseFieldLockAction,
  type ActiveFieldLock,
} from '@/app/actions/field-locks';

const POLL_INTERVAL_MS = 4_000;
const RENEW_INTERVAL_MS = 10_000;

type LockableInput = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isLockableElement(target: EventTarget | null): target is LockableInput {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target instanceof HTMLInputElement &&
    ['hidden', 'submit', 'button', 'reset'].includes(target.type)
  ) {
    return false;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

function deriveFieldKey(el: LockableInput, container: HTMLElement): string {
  const explicit = el.dataset.fieldKey?.trim();
  if (explicit) return explicit;
  if (el.id?.trim()) return `id:${el.id.trim()}`;
  if (el.name?.trim()) return `name:${el.name.trim()}`;
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return `aria:${aria.slice(0, 60)}`;
  const placeholder = el.getAttribute('placeholder')?.trim();
  if (placeholder) return `ph:${placeholder.slice(0, 60)}`;
  const all = Array.from(
    container.querySelectorAll('input, textarea, select')
  );
  const idx = all.indexOf(el);
  return `idx:${el.tagName.toLowerCase()}:${idx}`;
}

export interface FocusFieldLockSurfaceProps {
  planId: string;
  moduleCode: string;
  /** Only polls & locks when the venture has collaborators (zero overhead for solo founders). */
  enabled: boolean;
  onRemoteUnlock?: () => void;
  children: React.ReactNode;
}

/**
 * Automatic field-level locking surface for collaborative ventures.
 * Wraps any module view, acquires a 30s renewable lease on focus, releases on blur,
 * marks fields locked by co-founders as read-only, and refreshes when remote edits finish.
 */
export function FocusFieldLockSurface({
  planId,
  moduleCode,
  enabled,
  onRemoteUnlock,
  children,
}: FocusFieldLockSurfaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeFieldKeyRef = useRef<string | null>(null);
  const renewTimerRef = useRef<number | null>(null);
  const prevRemoteKeysRef = useRef<Set<string>>(new Set());

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [locks, setLocks] = useState<ActiveFieldLock[]>([]);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);

  const remoteLocks = locks.filter(
    (l) => !currentUserId || l.lockedByUserId !== currentUserId
  );

  // Sync visual readOnly state onto any DOM inputs locked by another co-founder
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const remoteMap = new Map<string, ActiveFieldLock>();
    for (const lock of remoteLocks) {
      remoteMap.set(lock.fieldKey, lock);
    }

    const inputs = Array.from(
      container.querySelectorAll('input, textarea, select')
    ).filter((el): el is LockableInput => isLockableElement(el));

    for (const el of inputs) {
      const key = deriveFieldKey(el, container);
      const remoteLock = remoteMap.get(key);
      if (enabled && remoteLock) {
        if (!el.dataset.spfFieldLocked) {
          el.dataset.spfFieldLocked = '1';
          if (el instanceof HTMLSelectElement) {
            el.dataset.spfPrevDisabled = el.disabled ? '1' : '0';
            el.disabled = true;
          } else {
            el.dataset.spfPrevReadonly = el.readOnly ? '1' : '0';
            el.readOnly = true;
          }
          el.dataset.spfPrevTitle = el.title || '';
        }
        el.title = `Locked — ${remoteLock.lockedByName} is currently editing this field`;
        el.classList.add('ring-2', 'ring-amber-400/70', 'bg-amber-50/40');
      } else if (el.dataset.spfFieldLocked) {
        delete el.dataset.spfFieldLocked;
        if (el instanceof HTMLSelectElement) {
          el.disabled = el.dataset.spfPrevDisabled === '1';
          delete el.dataset.spfPrevDisabled;
        } else {
          el.readOnly = el.dataset.spfPrevReadonly === '1';
          delete el.dataset.spfPrevReadonly;
        }
        el.title = el.dataset.spfPrevTitle || '';
        delete el.dataset.spfPrevTitle;
        el.classList.remove('ring-2', 'ring-amber-400/70', 'bg-amber-50/40');
      }
    }
  }, [enabled, remoteLocks]);

  // Poll active module locks while collaboration is active
  useEffect(() => {
    if (!enabled || !planId || !moduleCode) {
      setLocks([]);
      return;
    }

    let cancelled = false;

    const poll = async () => {
      const res = await getModuleFieldLocksAction({ planId, moduleCode });
      if (cancelled || !res.ok) return;
      if (res.currentUserId) {
        setCurrentUserId(res.currentUserId);
      }
      const nextRemoteKeys = new Set(
        res.locks
          .filter((l) => !res.currentUserId || l.lockedByUserId !== res.currentUserId)
          .map((l) => l.fieldKey)
      );

      // If a remote co-founder just finished editing a field, trigger a quiet data refresh
      let releasedAny = false;
      for (const prevKey of prevRemoteKeysRef.current) {
        if (!nextRemoteKeys.has(prevKey)) {
          releasedAny = true;
          break;
        }
      }
      prevRemoteKeysRef.current = nextRemoteKeys;
      setLocks(res.locks);

      if (releasedAny) {
        onRemoteUnlock?.();
      }
    };

    void poll();
    const intervalId = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [enabled, planId, moduleCode, onRemoteUnlock]);

  const stopRenewal = useCallback(() => {
    if (renewTimerRef.current !== null) {
      window.clearInterval(renewTimerRef.current);
      renewTimerRef.current = null;
    }
  }, []);

  const releaseCurrentLock = useCallback(async () => {
    stopRenewal();
    const key = activeFieldKeyRef.current;
    activeFieldKeyRef.current = null;
    if (!key || !enabled) return;
    await releaseFieldLockAction({ planId, moduleCode, fieldKey: key });
  }, [enabled, planId, moduleCode, stopRenewal]);

  // Release any held lock when switching modules or unmounting
  useEffect(() => {
    return () => {
      void releaseCurrentLock();
    };
  }, [releaseCurrentLock]);

  const handleFocusCapture = async (e: React.FocusEvent<HTMLDivElement>) => {
    if (!enabled || !containerRef.current) return;
    if (!isLockableElement(e.target)) return;

    const targetEl = e.target;
    const fieldKey = deriveFieldKey(targetEl, containerRef.current);

    // Release previous field lock if moving between fields
    if (activeFieldKeyRef.current && activeFieldKeyRef.current !== fieldKey) {
      const prevKey = activeFieldKeyRef.current;
      activeFieldKeyRef.current = null;
      stopRenewal();
      void releaseFieldLockAction({ planId, moduleCode, fieldKey: prevKey });
    }

    const res = await acquireOrRenewFieldLockAction({
      planId,
      moduleCode,
      fieldKey,
    });

    if (!res.ok && res.lockedByOther) {
      targetEl.blur();
      setBlockedNotice(
        `${res.lockedByName || 'A co-founder'} is currently editing that field. It will unlock automatically when they finish.`
      );
      window.setTimeout(() => setBlockedNotice(null), 4500);
      return;
    }

    activeFieldKeyRef.current = fieldKey;
    stopRenewal();
    renewTimerRef.current = window.setInterval(() => {
      if (activeFieldKeyRef.current === fieldKey) {
        void acquireOrRenewFieldLockAction({ planId, moduleCode, fieldKey });
      }
    }, RENEW_INTERVAL_MS);
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!enabled || !containerRef.current) return;
    if (!isLockableElement(e.target)) return;
    const fieldKey = deriveFieldKey(e.target, containerRef.current);
    if (activeFieldKeyRef.current === fieldKey) {
      void releaseCurrentLock();
    }
  };

  const uniqueRemoteEditors = Array.from(
    new Set(remoteLocks.map((l) => l.lockedByName))
  );

  return (
    <div
      ref={containerRef}
      onFocusCapture={(e) => void handleFocusCapture(e)}
      onBlurCapture={handleBlurCapture}
      className="relative"
    >
      {enabled && (uniqueRemoteEditors.length > 0 || blockedNotice) ? (
        <div className="sticky top-2 z-20 mx-auto mb-3 max-w-3xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/95 px-3.5 py-2 text-xs text-amber-950 shadow-xs backdrop-blur-xs">
            <div className="flex items-center gap-2 font-medium">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>
                {blockedNotice ||
                  `${uniqueRemoteEditors.join(', ')} ${
                    uniqueRemoteEditors.length === 1 ? 'is' : 'are'
                  } currently editing ${remoteLocks.length} field${
                    remoteLocks.length === 1 ? '' : 's'
                  } in this module (locked while typing).`}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {children}
    </div>
  );
}
