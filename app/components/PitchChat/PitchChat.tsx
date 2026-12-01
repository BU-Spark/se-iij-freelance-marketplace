'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { usePitchChat, type ChatStatus } from '../../hooks/usePitchChat';
import styles from './PitchChat.module.css';

type PitchChatProps = {
  pitchId: string;
  /** The signed-in user, so their own messages sit on the right */
  viewerId: string;
  /** Who is on the other side, e.g. "Editor" or "Freelancer" */
  partnerLabel: string;
};

const timeLabel = (date: Date) =>
  date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** What the thread area says when there are no messages to show */
const notice = (status: ChatStatus, partner: string) =>
  ({
    loading: 'Loading messages…',
    unavailable: "Chat isn't available yet.",
    error: 'Unable to load messages right now.',
    ready: `No messages yet. Say hello to the ${partner} and settle the details here.`,
  })[status];

/** Chat between the freelancer and the editor on an accepted pitch, shared by both sides */
export default function PitchChat({ pitchId, viewerId, partnerLabel }: PitchChatProps) {
  const partner = partnerLabel.toLowerCase();
  const { messages, status, send, sendError } = usePitchChat(pitchId);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const closed = status !== 'ready';

  // keep the newest message in view
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    // the draft stays put if the send fails, so nothing is lost
    if (await send(draft)) setDraft('');
    setSending(false);
  };

  // Enter sends, Shift+Enter starts a new line
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) void submit(event);
  };

  return (
    <div className={styles.chat}>
      {messages.length ? (
        <ol ref={listRef} className={styles.list} aria-label="Messages" aria-live="polite">
          {messages.map((message) => {
            const mine = message.senderId === viewerId;
            return (
              <li key={message.id} className={`${styles.row} ${mine ? styles.mine : ''}`}>
                <span className={styles.author}>{mine ? 'You' : partnerLabel}</span>
                <p className={styles.bubble}>{message.body}</p>
                <time className={styles.time} dateTime={message.createdAt.toISOString()}>
                  {timeLabel(message.createdAt)}
                </time>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={styles.empty}>{notice(status, partner)}</p>
      )}

      <form className={styles.composer} onSubmit={submit}>
        <textarea
          aria-label={`Message the ${partner}`}
          className={styles.input}
          rows={2}
          maxLength={2000}
          placeholder="Write a message… (Shift+Enter for a new line)"
          value={draft}
          disabled={closed}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className={styles.send} disabled={closed || sending || !draft.trim()}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </form>
      {sendError && (
        <p role="alert" className={styles.error}>
          {sendError}
        </p>
      )}
    </div>
  );
}
