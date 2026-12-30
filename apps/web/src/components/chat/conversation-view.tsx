'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Loader2,
  Paperclip,
  Send,
  TriangleAlert,
} from 'lucide-react';
import type {
  AttachmentDto,
  ConversationDetailDto,
  ConversationMessageDto,
} from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { cn, formatDay, formatTime, newNonce } from '@/lib/utils';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { DraftAttachments, MessageAttachments } from './message-attachments';
import { useAttachmentDrafts } from './use-attachment-drafts';
import { notifySocialChanged } from '@/lib/social-events';

interface PendingDm {
  nonce: string;
  body: string;
  attachments: AttachmentDto[];
  error?: string;
}

function mergeDmMessages(
  current: ConversationMessageDto[],
  incoming: ConversationMessageDto[],
): ConversationMessageDto[] {
  if (incoming.length === 0) return current;
  const map = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) map.set(message.id, message);
  return [...map.values()].sort((a, b) => a.seq - b.seq);
}

function sameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function lastSeenLabel(lastSeenAt: string | null): string {
  if (!lastSeenAt) return 'Offline';
  try {
    return `Last seen ${new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(lastSeenAt))}`;
  } catch {
    return 'Offline';
  }
}

export function ConversationView({
  conversation,
  me,
  initialMessages,
  initialCursor,
  initialHasMore,
}: {
  conversation: ConversationDetailDto;
  me: { id: string; displayName: string; username: string; color: string };
  initialMessages: ConversationMessageDto[];
  initialCursor: string | null;
  initialHasMore: boolean;
}) {
  const realtime = useRealtime();
  const toast = useToast();
  const other = conversation.otherUser;
  const [messages, setMessages] = useState<ConversationMessageDto[]>(initialMessages);
  const [pending, setPending] = useState<PendingDm[]>([]);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [otherOnline, setOtherOnline] = useState(other?.online ?? false);
  const [otherLastSeen, setOtherLastSeen] = useState(other?.lastSeenAt ?? null);
  const [revoked, setRevoked] = useState(false);
  const [showJump, setShowJump] = useState(false);

  const {
    attachments: draftAttachments,
    uploading: uploadingAttachments,
    error: attachmentError,
    addFiles: addAttachmentFiles,
    remove: removeAttachment,
    clear: clearAttachments,
  } = useAttachmentDrafts();

  const listRef = useRef<HTMLOListElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nearBottomRef = useRef(true);
  const restoredScrollRef = useRef<number | null>(null);

  const latestSeq = messages.at(-1)?.seq ?? 0;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
    nearBottomRef.current = true;
    setShowJump(false);
  }, []);

  useEffect(() => {
    if (nearBottomRef.current) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, pending.length]);

  useEffect(() => {
    if (restoredScrollRef.current !== null) {
      const list = listRef.current;
      if (list) list.scrollTop = list.scrollHeight - restoredScrollRef.current;
      restoredScrollRef.current = null;
    }
  }, [messages]);

  function onScroll() {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    nearBottomRef.current = distance < 120;
    setShowJump(distance > 320);
  }

  const markRead = useCallback(
    (seq: number) => {
      if (seq <= 0) return;
      void realtime
        .send('conversation:read:update', { conversationId: conversation.id, messageSeq: seq })
        .then(() => notifySocialChanged())
        .catch(() => {
          void apiFetch(`/conversations/${conversation.id}/read`, {
            method: 'POST',
            body: JSON.stringify({ messageSeq: seq }),
          })
            .then(() => notifySocialChanged())
            .catch(() => undefined);
        });
    },
    [realtime, conversation.id],
  );

  useEffect(() => {
    if (realtime.status !== 'online' || revoked) return;
    let cancelled = false;

    void realtime
      .send('conversation:subscribe', { conversationId: conversation.id })
      .then(() => {
        if (cancelled) return;
        return apiFetch<{
          messages: ConversationMessageDto[];
          nextCursor: string | null;
          hasMore: boolean;
        }>(`/conversations/${conversation.id}/messages?limit=50`).then((page) => {
          if (cancelled) return;
          setMessages((current) => mergeDmMessages(current, page.messages));
          setHasMore((current) => current || page.hasMore);
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) toast.error(errorMessage(error));
      });

    return () => {
      cancelled = true;
      void realtime
        .send('conversation:unsubscribe', { conversationId: conversation.id })
        .catch(() => undefined);
    };
  }, [realtime.status, realtime.epoch, realtime, conversation.id, toast, revoked]);

  useEffect(() => {
    if (realtime.status === 'online' && latestSeq > 0 && nearBottomRef.current && !revoked) {
      markRead(latestSeq);
    }
  }, [latestSeq, markRead, realtime.status, revoked]);

  useEffect(() => {
    const unsubscribeCreated = realtime.subscribe('conversation:message:created', (event) => {
      const message = event.payload as ConversationMessageDto;
      if (message?.conversationId !== conversation.id) return;
      setMessages((current) => mergeDmMessages(current, [message]));
    });

    const unsubscribePresence = realtime.subscribe('presence:changed', (event) => {
      const payload = event.payload as {
        userId?: string;
        online?: boolean;
        lastSeenAt?: string | null;
      };
      if (!other || payload?.userId !== other.id) return;
      setOtherOnline(Boolean(payload.online));
      if (payload.lastSeenAt) setOtherLastSeen(payload.lastSeenAt);
    });

    const unsubscribeRevoked = realtime.subscribe('subscription:revoked', (event) => {
      const payload = event.payload as { conversationId?: string; reason?: string };
      if (payload?.conversationId !== conversation.id) return;
      setRevoked(true);
      toast.error('This conversation is no longer available. Only accepted friends can message.');
    });

    return () => {
      unsubscribeCreated();
      unsubscribePresence();
      unsubscribeRevoked();
    };
  }, [realtime, conversation.id, other, toast]);

  async function loadEarlier() {
    if (!cursor || loadingHistory) return;
    setLoadingHistory(true);
    const list = listRef.current;
    const previousHeight = list?.scrollHeight ?? 0;
    try {
      const page = await apiFetch<{
        messages: ConversationMessageDto[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(
        `/conversations/${conversation.id}/messages?cursor=${encodeURIComponent(cursor)}&limit=50`,
      );
      if (list) restoredScrollRef.current = previousHeight;
      setMessages((current) => mergeDmMessages(page.messages, current));
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoadingHistory(false);
    }
  }

  async function dispatch(nonce: string, body: string, attachmentIds: string[]) {
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: ConversationMessageDto }>(
          'conversation:message:create',
          { conversationId: conversation.id, clientNonce: nonce, body, attachmentIds },
        );
        setMessages((current) => mergeDmMessages(current, [data.message]));
      } else {
        const data = await apiFetch<{ message: ConversationMessageDto }>(
          `/conversations/${conversation.id}/messages`,
          {
            method: 'POST',
            body: JSON.stringify({ clientNonce: nonce, body, attachmentIds }),
          },
        );
        setMessages((current) => mergeDmMessages(current, [data.message]));
      }
      setPending((current) => current.filter((item) => item.nonce !== nonce));
      scrollToBottom();
    } catch (error) {
      setPending((current) =>
        current.map((item) =>
          item.nonce === nonce ? { ...item, error: errorMessage(error) } : item,
        ),
      );
    }
  }

  async function sendDm() {
    const body = draft.trim();
    if ((body.length === 0 && draftAttachments.length === 0) || sending || uploadingAttachments) {
      return;
    }
    const nonce = newNonce();
    const attached = draftAttachments;
    const attachmentIds = attached.map((attachment) => attachment.id);
    setDraft('');
    clearAttachments();
    setPending((current) => [...current, { nonce, body, attachments: attached }]);
    scrollToBottom('auto');
    setSending(true);
    await dispatch(nonce, body, attachmentIds);
    setSending(false);
    textareaRef.current?.focus();
  }

  function retryPending(item: PendingDm) {
    setPending((current) =>
      current.map((entry) =>
        entry.nonce === item.nonce ? { ...entry, error: undefined } : entry,
      ),
    );
    void dispatch(
      item.nonce,
      item.body,
      item.attachments.map((attachment) => attachment.id),
    );
  }

  const statusLabel = useMemo(
    () => (otherOnline ? 'Online' : lastSeenLabel(otherLastSeen)),
    [otherOnline, otherLastSeen],
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-canvas" aria-label="Direct message">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/30 bg-surface px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/messages" className={buttonClass('quiet', 'sm')} aria-label="Back to messages">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
          {other ? (
            <div className="relative">
              <Avatar name={other.displayName} color={other.color} size="sm" />
              <span
                className={cn(
                  'absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface',
                  otherOnline ? 'bg-success' : 'bg-muted',
                )}
                aria-hidden="true"
              />
            </div>
          ) : null}
          <div className="min-w-0">
            <h1 className="truncate text-body-strong font-semibold">
              {other?.displayName ?? 'Direct message'}
            </h1>
            <p className="truncate text-caption text-muted" suppressHydrationWarning>
              {other ? `@${other.username} · ${statusLabel}` : statusLabel}
            </p>
          </div>
        </div>
        <Link href="/friends" className="text-caption text-muted hover:text-ink">
          Friends
        </Link>
      </header>

      <div className="relative min-h-0 flex-1">
        <ol
          ref={listRef}
          onScroll={onScroll}
          tabIndex={0}
          aria-label="Direct message history"
          className="scroll-contained h-full px-2 py-4 sm:px-4"
        >
          {hasMore ? (
            <li className="flex justify-center pb-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadEarlier()}
                loading={loadingHistory}
                loadingLabel="Loading…"
              >
                Load earlier messages
              </Button>
            </li>
          ) : (
            <li className="pb-4 text-center text-caption text-muted">
              This is the beginning of your private conversation{other ? ` with ${other.displayName}` : ''}.
            </li>
          )}

          {messages.length === 0 && pending.length === 0 ? (
            <li>
              <EmptyState
                title="Say hello"
                description="You are friends now, so this private chat is unlocked. Send a message or share a small file."
              />
            </li>
          ) : null}

          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const grouped =
              previous &&
              previous.author.id === message.author.id &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() <
                5 * 60_000 &&
              sameDay(previous.createdAt, message.createdAt);
            return (
              <li key={message.id} className="message-row">
                {!previous || !sameDay(previous.createdAt, message.createdAt) ? (
                  <div
                    className="flex items-center gap-3 py-3"
                    role="separator"
                    aria-label={formatDay(message.createdAt)}
                  >
                    <span className="h-px flex-1 bg-line/25" />
                    <span className="text-caption font-medium text-muted" suppressHydrationWarning>
                      {formatDay(message.createdAt)}
                    </span>
                    <span className="h-px flex-1 bg-line/25" />
                  </div>
                ) : null}
                <article
                  className={cn(
                    'group relative flex gap-3 rounded-sm px-2 py-1.5 transition-colors hover:bg-hover',
                    grouped ? 'mt-0' : 'mt-3',
                  )}
                >
                  <div className="w-10 shrink-0">
                    {!grouped ? (
                      <Avatar name={message.author.displayName} color={message.author.color} size="sm" />
                    ) : (
                      <span
                        className="block pt-1 text-center text-caption text-transparent group-hover:text-muted"
                        suppressHydrationWarning
                      >
                        {formatTime(message.createdAt).replace(/\s?[AP]M/, '')}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {!grouped ? (
                      <p className="flex flex-wrap items-baseline gap-2">
                        <span className="text-meta font-semibold">{message.author.displayName}</span>
                        <span className="text-caption text-muted">@{message.author.username}</span>
                        <time
                          dateTime={message.createdAt}
                          className="text-caption text-muted"
                          suppressHydrationWarning
                        >
                          {formatTime(message.createdAt)}
                        </time>
                      </p>
                    ) : null}
                    {message.deletedAt ? (
                      <p className="italic text-muted">This message was deleted.</p>
                    ) : (
                      <>
                        {message.body ? (
                          <p className="pretty-text whitespace-pre-wrap text-body">{message.body}</p>
                        ) : null}
                        <MessageAttachments attachments={message.attachments} />
                      </>
                    )}
                  </div>
                </article>
              </li>
            );
          })}

          {pending.map((item) => (
            <li key={item.nonce} className="message-row">
              <article className="mt-3 flex gap-3 rounded-sm px-2 py-1.5">
                <div className="w-10 shrink-0">
                  <Avatar name={me.displayName} color={me.color} size="sm" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-2">
                    <span className="text-meta font-semibold">{me.displayName}</span>
                    <span className="text-caption text-muted">sending…</span>
                  </p>
                  {item.body ? (
                    <p className="pretty-text whitespace-pre-wrap text-body text-ink-secondary">
                      {item.body}
                    </p>
                  ) : null}
                  <MessageAttachments attachments={item.attachments} />
                  {item.error ? (
                    <div role="alert" className="mt-1 flex flex-wrap items-center gap-2 text-caption text-danger">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      {item.error}
                      <button type="button" onClick={() => retryPending(item)} className="text-link text-caption">
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPending((current) => current.filter((entry) => entry.nonce !== item.nonce))
                        }
                        className="text-caption text-muted hover:text-ink"
                      >
                        Discard
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-caption text-muted">
                      <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Awaiting server confirmation
                    </p>
                  )}
                </div>
              </article>
            </li>
          ))}

          <li aria-hidden="true" className="h-2">
            <div ref={bottomRef} />
          </li>
        </ol>

        {showJump ? (
          <Button
            variant="secondary"
            size="sm"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-overlay"
            onClick={() => scrollToBottom()}
          >
            <ArrowDown className="size-4" aria-hidden="true" /> Jump to latest
          </Button>
        ) : null}
      </div>

      <div className="border-t border-line/30 bg-surface p-3">
        {revoked ? (
          <p role="alert" className="text-caption text-danger">
            This conversation is no longer available because you are no longer friends.
          </p>
        ) : (
          <>
            <DraftAttachments
              attachments={draftAttachments}
              onRemove={removeAttachment}
              disabled={sending}
            />
            {attachmentError ? (
              <p role="alert" className="mb-2 text-caption text-danger">
                {attachmentError}
              </p>
            ) : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendDm();
              }}
              className="flex items-end gap-2"
            >
              <label htmlFor="dm-composer" className="sr-only">
                Message {other?.displayName ?? 'friend'}
              </label>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="sr-only"
                aria-label="Attach files"
                accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/csv,application/zip,.txt,.csv,.zip,.pdf,.png,.jpg,.jpeg,.webp,.gif"
                onChange={(event) => {
                  const files = event.target.files;
                  if (files && files.length > 0) void addAttachmentFiles(files);
                  event.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                disabled={sending || uploadingAttachments}
                onClick={() => fileInputRef.current?.click()}
                aria-label={uploadingAttachments ? 'Uploading attachment' : 'Attach a file or image'}
                title="Attach a file or image"
              >
                {uploadingAttachments ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Paperclip className="size-4" aria-hidden="true" />
                )}
              </Button>
              <textarea
                id="dm-composer"
                ref={textareaRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value.slice(0, 4000))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void sendDm();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={
                  realtime.status === 'online'
                    ? `Message ${other?.displayName ?? 'friend'}`
                    : 'Reconnecting — you can still send when back online'
                }
                className="scroll-contained min-h-11 max-h-40 flex-1 resize-none rounded-sm border border-line bg-canvas px-3 py-2 text-body placeholder:text-muted transition-colors duration-200 hover:border-ink-secondary focus-visible:border-focus"
              />
              <div className="flex flex-col items-end gap-1">
                <Button
                  type="submit"
                  size="icon"
                  disabled={
                    sending ||
                    uploadingAttachments ||
                    (draft.trim().length === 0 && draftAttachments.length === 0)
                  }
                  aria-label="Send message"
                >
                  <Send className="size-4" aria-hidden="true" />
                </Button>
                <span className="tabular text-caption text-muted">{draft.length}/4000</span>
              </div>
            </form>
            <p className="mt-1 text-caption text-muted">
              Enter to send · Shift + Enter for a new line · Files up to 2 MB
            </p>
          </>
        )}
      </div>
    </section>
  );
}
