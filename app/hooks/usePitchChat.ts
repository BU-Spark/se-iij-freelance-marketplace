'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Message } from '../types/messages.types';

/** How often an open thread checks for replies */
const POLL_MS = 10_000;

/** `unavailable` means the messages API is not live yet (404), so the chat stays closed */
export type ChatStatus = 'loading' | 'ready' | 'unavailable' | 'error';

const messagesUrl = (pitchId: string) => `/api/pitches/${encodeURIComponent(pitchId)}/messages`;

const toMessage = (message: Message): Message => ({ ...message, createdAt: new Date(message.createdAt) });

/**
 * The chat between the freelancer and the editor on an accepted pitch, used by both sides.
 * The backend routes are not built yet; until they are, GET returns 404 and the chat stays closed.
 * GET  /api/pitches/:id/messages -> { messages: Message[] } (oldest first)
 * POST /api/pitches/:id/messages { body } -> { message: Message }
 */
export function usePitchChat(pitchId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<ChatStatus>('loading');
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      try {
        const response = await fetch(messagesUrl(pitchId));
        if (cancelled) return;
        if (response.status === 404) return setStatus('unavailable');
        if (!response.ok) throw new Error();
        const body = (await response.json()) as { messages?: Message[] };
        if (cancelled) return;
        setMessages((body.messages ?? []).map(toMessage));
        setStatus('ready');
        timer = setTimeout(load, POLL_MS);
      } catch {
        if (!cancelled) setStatus('error');
      }
    };

    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pitchId]);

  /** Resolves true once the server has stored the message */
  const send = useCallback(
    async (body: string): Promise<boolean> => {
      const text = body.trim();
      if (!text) return false;
      setSendError(null);
      try {
        const response = await fetch(messagesUrl(pitchId), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: text }),
        });
        if (!response.ok) throw new Error();
        const { message } = (await response.json()) as { message: Message };
        setMessages((current) => [...current, toMessage(message)]);
        return true;
      } catch {
        setSendError('Your message was not sent. Try again.');
        return false;
      }
    },
    [pitchId]
  );

  return { messages, status, send, sendError };
}
