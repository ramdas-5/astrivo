'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  Loader2,
  Pencil,
  Reply,
  Send,
  SmilePlus,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { MessageDto, ReactionDto, RoomDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { cn, formatDay, formatTime, newNonce } from '@/lib/utils';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import {
  SelectField,
  TextAreaField,
} from '@/components/ui/field';
import { EmptyState } from '@/components/ui/empty-state';

export interface RoomPermissions {
  read: boolean;
  send: boolean;
  react: boolean;
  editOwn: boolean;
  deleteOwn: boolean;
  manage: boolean;
  report: boolean;
}

interface PendingMessage {
  nonce: string;
  body: string;
  replyTo: MessageDto | null;
  createdAt: string;
  error?: string;
}

interface RoomViewProps {
  room: RoomDto;
  hub: { id: string; name: string };
  me: { id: string; displayName: string; username: string; color: string };
  permissions: RoomPermissions;
  initialMessages: MessageDto[];
  initialCursor: string | null;
  initialHasMore: boolean;
  timeoutUntil: string | null;
  compact: boolean;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '👀'];

function mergeMessages(current: MessageDto[], incoming: MessageDto[]): MessageDto[] {
  if (incoming.length === 0) return current;
  const map = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) map.set(message.id, message);
  return [...map.values()].sort((a, b) => a.seq - b.seq);
}

function sameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function applyReaction(message: MessageDto, reactions: ReactionDto[]): MessageDto {
  return { ...message, reactions };
}

export function RoomView({
  room,
  hub,
  me,
  permissions,
  initialMessages,
  initialCursor,
  initialHasMore,
  timeoutUntil,
  compact,
}: RoomViewProps) {
  const realtime = useRealtime();
  const { status: connectionStatus, epoch, send: realtimeSend, subscribe: realtimeSubscribe } = realtime;
  const toast = useToast();
  const [messages, setMessages] = useState<MessageDto[]>(initialMessages);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [replyTo, setReplyTo] = useState<MessageDto | null>(null);
  const [editing, setEditing] = useState<MessageDto | null>(null);
  const [editBody, setEditBody] = useState('');
  const [reactionTarget, setReactionTarget] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MessageDto | null>(null);
  const [reportTarget, setReportTarget] = useState<MessageDto | null>(null);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());
  const [showJump, setShowJump] = useState(false);
  const [draft, setDraft] = useState('');
  const [sendingHttp, setSendingHttp] = useState(false);

  const listRef = useRef<HTMLOListElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLLIElement>(null);
  const nearBottomRef = useRef(true);
  const typingSentRef = useRef(0);
  const typingStopRef = useRef<number | null>(null);
  const restoredScrollRef = useRef<number | null>(null);

  const timeoutActive = timeoutUntil ? new Date(timeoutUntil).getTime() > Date.now() : false;
  const canSend = permissions.send && !timeoutActive;
  const latestSeq = messages.at(-1)?.seq ?? 0;

  const typingLabel = useMemo(() => {
    const names = [...typingUsers.values()];
    if (names.length === 0) return null;
    if (names.length === 1) return `${names[0]} is typing…`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
    return `${names.length} people are typing…`;
  }, [typingUsers]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
    nearBottomRef.current = true;
    setShowJump(false);
  }, []);

  useEffect(() => {
    if (nearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ block: 'end' });
    }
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
      if (!permissions.read || seq <= 0) return;
      void realtimeSend('read:update', { roomId: room.id, messageSeq: seq }).catch(() => {
        // Read cursors are best effort; an HTTP fallback keeps them correct.
        void apiFetch(`/rooms/${room.id}/read`, {
          method: 'POST',
          body: JSON.stringify({ messageSeq: seq }),
        }).catch(() => undefined);
      });
    },
    [permissions.read, realtimeSend, room.id],
  );

  // Initial subscription + re-subscription after reconnect, with catch-up.
  useEffect(() => {
    if (connectionStatus !== 'online') return;
    let cancelled = false;

    void realtimeSend('room:subscribe', { roomId: room.id })
      .then(() => {
        if (cancelled) return;
        return apiFetch<{ messages: MessageDto[]; nextCursor: string | null; hasMore: boolean }>(
          `/rooms/${room.id}/messages?limit=50`,
        ).then((page) => {
          if (cancelled) return;
          setMessages((current) => mergeMessages(current, page.messages));
          setHasMore((current) => current || page.hasMore);
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(errorMessage(error));
        }
      });

    return () => {
      cancelled = true;
      void realtimeSend('room:unsubscribe', { roomId: room.id }).catch(() => undefined);
    };
  }, [connectionStatus, epoch, realtimeSend, room.id, toast]);

  useEffect(() => {
    if (connectionStatus === 'online' && latestSeq > 0 && nearBottomRef.current) {
      markRead(latestSeq);
    }
  }, [latestSeq, markRead, connectionStatus]);

  useEffect(() => {
    const unsubscribeCreated = realtimeSubscribe('message:created', (event) => {
      const message = event.payload as MessageDto;
      if (message?.roomId !== room.id) return;
      setMessages((current) => mergeMessages(current, [message]));
    });

    const unsubscribeUpdated = realtimeSubscribe('message:updated', (event) => {
      const message = event.payload as MessageDto;
      if (message?.roomId !== room.id) return;
      setMessages((current) => mergeMessages(current, [message]));
    });

    const unsubscribeDeleted = realtimeSubscribe('message:deleted', (event) => {
      const message = event.payload as MessageDto;
      if (message?.roomId !== room.id) return;
      setMessages((current) => mergeMessages(current, [message]));
    });

    const unsubscribeReaction = realtimeSubscribe('reaction:changed', (event) => {
      const payload = event.payload as {
        messageId: string;
        roomId: string;
        reactions: ReactionDto[];
      };
      if (payload?.roomId !== room.id) return;
      setMessages((current) =>
        current.map((message) =>
          message.id === payload.messageId
            ? applyReaction(message, payload.reactions)
            : message,
        ),
      );
    });

    const unsubscribeTyping = realtimeSubscribe('typing:changed', (event) => {
      const payload = event.payload as {
        roomId: string;
        userId: string;
        displayName: string;
        active: boolean;
      };
      if (payload?.roomId !== room.id || payload.userId === me.id) return;
      setTypingUsers((current) => {
        const next = new Map(current);
        if (payload.active) next.set(payload.userId, payload.displayName);
        else next.delete(payload.userId);
        return next;
      });
    });

    const unsubscribeRevoked = realtimeSubscribe('subscription:revoked', (event) => {
      const payload = event.payload as { roomId?: string; reason?: string };
      if (payload?.roomId === room.id) {
        toast.error('Your access to this room changed. Rejoin from the room list.');
      }
    });

    return () => {
      unsubscribeCreated();
      unsubscribeUpdated();
      unsubscribeDeleted();
      unsubscribeReaction();
      unsubscribeTyping();
      unsubscribeRevoked();
    };
  }, [realtimeSubscribe, room.id, me.id, toast]);

  async function loadEarlier() {
    if (!cursor || loadingHistory) return;
    setLoadingHistory(true);
    const list = listRef.current;
    const previousHeight = list?.scrollHeight ?? 0;
    try {
      const page = await apiFetch<{
        messages: MessageDto[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(`/rooms/${room.id}/messages?cursor=${encodeURIComponent(cursor)}&limit=50`);
      if (list) restoredScrollRef.current = previousHeight;
      setMessages((current) => mergeMessages(page.messages, current));
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoadingHistory(false);
    }
  }

  function onDraftChange(value: string) {
    setDraft(value);
    if (!canSend) return;
    const now = Date.now();
    if (now - typingSentRef.current > 2500 && value.trim().length > 0) {
      typingSentRef.current = now;
      void realtime.send('typing:set', { roomId: room.id, active: true }).catch(() => undefined);
    }
    if (typingStopRef.current) window.clearTimeout(typingStopRef.current);
    typingStopRef.current = window.setTimeout(() => {
      typingSentRef.current = 0;
      void realtime.send('typing:set', { roomId: room.id, active: false }).catch(() => undefined);
    }, 3500);
  }

  async function dispatchMessage(body: string, reply: MessageDto | null, nonce: string) {
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: MessageDto; duplicate: boolean }>(
          'message:create',
          {
            roomId: room.id,
            clientNonce: nonce,
            body,
            replyToId: reply?.id ?? null,
          },
        );
        setMessages((current) => mergeMessages(current, [data.message]));
      } else {
        const data = await apiFetch<{ message: MessageDto }>(`/rooms/${room.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ clientNonce: nonce, body, replyToId: reply?.id ?? null }),
        });
        setMessages((current) => mergeMessages(current, [data.message]));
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

  async function sendMessage() {
    const body = draft.trim();
    if (!body || !canSend || sendingHttp) return;
    const nonce = newNonce();
    const reply = replyTo;
    setDraft('');
    setReplyTo(null);
    setPending((current) => [
      ...current,
      { nonce, body, replyTo: reply, createdAt: new Date().toISOString() },
    ]);
    scrollToBottom('auto');
    setSendingHttp(true);
    await dispatchMessage(body, reply, nonce);
    setSendingHttp(false);
    if (typingStopRef.current) window.clearTimeout(typingStopRef.current);
    typingSentRef.current = 0;
    void realtime.send('typing:set', { roomId: room.id, active: false }).catch(() => undefined);
    textareaRef.current?.focus();
  }

  function retryPending(item: PendingMessage) {
    setPending((current) =>
      current.map((entry) =>
        entry.nonce === item.nonce ? { ...entry, error: undefined } : entry,
      ),
    );
    void dispatchMessage(item.body, item.replyTo, item.nonce);
  }

  async function toggleReaction(message: MessageDto, key: string) {
    const existing = message.reactions.find((reaction) => reaction.key === key);
    setReactionTarget(null);
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: MessageDto }>('reaction:set', {
          messageId: message.id,
          key,
          enabled: !existing?.mine,
        });
        setMessages((current) => mergeMessages(current, [data.message]));
      } else {
        const updated = await apiFetch<MessageDto>(`/messages/${message.id}/reactions`, {
          method: 'POST',
          body: JSON.stringify({ key, enabled: !existing?.mine }),
        });
        setMessages((current) => mergeMessages(current, [updated]));
      }
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const body = editBody.trim();
    if (!body) return;
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: MessageDto }>('message:edit', {
          messageId: editing.id,
          body,
        });
        setMessages((current) => mergeMessages(current, [data.message]));
      } else {
        const updated = await apiFetch<MessageDto>(`/messages/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ body }),
        });
        setMessages((current) => mergeMessages(current, [updated]));
      }
      setEditing(null);
      setEditBody('');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: MessageDto }>('message:delete', {
          messageId: deleteTarget.id,
        });
        setMessages((current) => mergeMessages(current, [data.message]));
      } else {
        const updated = await apiFetch<MessageDto>(`/messages/${deleteTarget.id}`, {
          method: 'DELETE',
        });
        setMessages((current) => mergeMessages(current, [updated]));
      }
      setDeleteTarget(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  async function submitReport() {
    if (!reportTarget) return;
    setReporting(true);
    try {
      await apiFetch('/reports', {
        method: 'POST',
        body: JSON.stringify({
          hubId: hub.id,
          targetType: 'message',
          targetId: reportTarget.id,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      toast.success('Report submitted. Hub moderators can review it.');
      setReportTarget(null);
      setReportDetails('');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setReporting(false);
    }
  }

  return (
    <section
      aria-label={`#${room.name}`}
      className="flex min-h-0 flex-1 flex-col bg-canvas"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/30 bg-canvas/95 px-4 py-2.5">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-body-strong font-semibold">
            <span className="text-muted" aria-hidden="true">#</span>
            <span className="truncate">{room.name}</span>
          </h1>
          {room.topic ? <p className="truncate text-caption text-muted">{room.topic}</p> : null}
        </div>
        <div className="flex items-center gap-2 text-caption text-muted">
          <span
            className={cn(
              'size-2 rounded-full',
              realtime.status === 'online' ? 'bg-success' : 'bg-warning',
            )}
            aria-hidden="true"
          />
          {realtime.status === 'online' ? 'Live' : 'Reconnecting'}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <ol
          ref={listRef}
          onScroll={onScroll}
          tabIndex={0}
          aria-label="Message history"
          className="scroll-contained h-full px-2 py-4 sm:px-4"
          data-density={compact ? 'compact' : 'comfortable'}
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
              This is the beginning of #{room.name}.
            </li>
          )}

          {messages.length === 0 && pending.length === 0 ? (
            <li>
              <EmptyState
                title={`Welcome to #${room.name}`}
                description={
                  permissions.send
                    ? 'No messages yet. Say something worth keeping.'
                    : 'No messages yet, and your role cannot send here.'
                }
              />
            </li>
          ) : null}

          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const grouped =
              previous &&
              previous.author.id === message.author.id &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < 5 * 60_000 &&
              sameDay(previous.createdAt, message.createdAt);
            const mine = message.author.id === me.id;
            const canEdit = mine && permissions.editOwn && !message.deletedAt;
            const canDelete =
              !message.deletedAt && (permissions.manage || (mine && permissions.deleteOwn));

            return (
              <li key={message.id} className="message-row">
                {!previous || !sameDay(previous.createdAt, message.createdAt) ? (
                  <div className="flex items-center gap-3 py-3" role="separator" aria-label={formatDay(message.createdAt)}>
                    <span className="h-px flex-1 bg-line/25" />
                    <span className="text-caption font-medium text-muted">{formatDay(message.createdAt)}</span>
                    <span className="h-px flex-1 bg-line/25" />
                  </div>
                ) : null}

                <article
                  className={cn(
                    'group relative flex gap-3 rounded-sm px-2 py-1.5 transition-colors hover:bg-surface/50',
                    grouped ? 'mt-0' : 'mt-3',
                    message.body.includes(`@${me.username}`) && !mine && 'bg-mention/40',
                  )}
                >
                  <div className="w-10 shrink-0">
                    {!grouped ? (
                      <Avatar name={message.author.displayName} color={message.author.color} size="sm" />
                    ) : (
                      <span className="block pt-1 text-center text-caption text-transparent group-hover:text-muted">
                        {formatTime(message.createdAt).replace(/\s?[AP]M/, '')}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {!grouped ? (
                      <p className="flex flex-wrap items-baseline gap-2">
                        <span className="text-meta font-semibold">{message.author.displayName}</span>
                        <span className="text-caption text-muted">@{message.author.username}</span>
                        <time dateTime={message.createdAt} className="text-caption text-muted">
                          {formatTime(message.createdAt)}
                        </time>
                      </p>
                    ) : null}

                    {message.replyTo ? (
                      <p className="mb-1 flex items-center gap-1.5 truncate border-l-2 border-line/50 pl-2 text-caption text-muted">
                        <Reply className="size-3 shrink-0" aria-hidden="true" />
                        <span className="font-medium text-ink-secondary">{message.replyTo.authorName}</span>
                        <span className="truncate">
                          {message.replyTo.deleted ? 'message deleted' : message.replyTo.body}
                        </span>
                      </p>
                    ) : null}

                    {editing?.id === message.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          value={editBody}
                          onChange={(event) => setEditBody(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              setEditing(null);
                            }
                            if (event.key === 'Enter' && !event.shiftKey) {
                              event.preventDefault();
                              void saveEdit();
                            }
                          }}
                          aria-label="Edit message"
                          maxLength={4000}
                          rows={3}
                          className="w-full rounded-sm border border-line/45 bg-canvas px-3 py-2 text-body"
                          autoFocus
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => void saveEdit()}>
                            <Check className="size-4" aria-hidden="true" /> Save
                          </Button>
                          <Button size="sm" variant="quiet" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="pretty-text whitespace-pre-wrap text-body">
                        {message.deletedAt ? (
                          <span className="italic text-muted">This message was deleted.</span>
                        ) : (
                          <MessageBody body={message.body} highlight={me.username} />
                        )}
                        {message.editedAt && !message.deletedAt ? (
                          <span className="ml-2 text-caption text-muted">(edited)</span>
                        ) : null}
                      </div>
                    )}

                    {message.reactions.length > 0 ? (
                      <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Reactions">
                        {message.reactions.map((reaction) => (
                          <li key={reaction.key}>
                            <button
                              type="button"
                              onClick={() => void toggleReaction(message, reaction.key)}
                              disabled={!permissions.react}
                              aria-pressed={reaction.mine}
                              aria-label={`${reaction.key} ${reaction.count}${reaction.mine ? ', including you' : ''}`}
                              className={cn(
                                'tabular flex items-center gap-1 rounded-pill border px-2 py-0.5 text-caption transition-colors',
                                reaction.mine
                                  ? 'border-focus bg-raised text-ink'
                                  : 'border-line/40 bg-surface text-ink-secondary hover:bg-hover',
                              )}
                            >
                              <span aria-hidden="true">{reaction.key}</span>
                              <span aria-hidden="true">{reaction.count}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {reactionTarget === message.id ? (
                      <div className="mt-1.5 flex items-center gap-1 rounded-sm border border-line/40 bg-surface p-1">
                        {QUICK_REACTIONS.map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void toggleReaction(message, key)}
                            className="rounded-xs px-1.5 py-1 text-meta hover:bg-hover"
                            aria-label={`React with ${key}`}
                          >
                            {key}
                          </button>
                        ))}
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7"
                          onClick={() => setReactionTarget(null)}
                          aria-label="Close reaction picker"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {!message.deletedAt ? (
                    <div className="absolute right-2 top-0 hidden items-center gap-0.5 rounded-sm border border-line/40 bg-surface px-0.5 py-0.5 shadow-raised group-focus-within:flex group-hover:flex">
                      {permissions.react ? (
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7"
                          onClick={() => setReactionTarget(message.id)}
                          aria-label={`Add reaction to ${message.author.displayName}'s message`}
                        >
                          <SmilePlus className="size-3.5" />
                        </Button>
                      ) : null}
                      {permissions.send ? (
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7"
                          onClick={() => {
                            setReplyTo(message);
                            setEditing(null);
                            textareaRef.current?.focus();
                          }}
                          aria-label={`Reply to ${message.author.displayName}`}
                        >
                          <Reply className="size-3.5" />
                        </Button>
                      ) : null}
                      {canEdit ? (
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7"
                          onClick={() => {
                            setEditing(message);
                            setEditBody(message.body);
                          }}
                          aria-label="Edit your message"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7 text-danger"
                          onClick={() => setDeleteTarget(message)}
                          aria-label="Delete message"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                      {permissions.report && !mine ? (
                        <Button
                          variant="quiet"
                          size="icon"
                          className="size-7"
                          onClick={() => setReportTarget(message)}
                          aria-label={`Report ${message.author.displayName}'s message`}
                        >
                          <TriangleAlert className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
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
                  {item.replyTo ? (
                    <p className="mb-1 border-l-2 border-line/50 pl-2 text-caption text-muted">
                      Replying to {item.replyTo.author.displayName}
                    </p>
                  ) : null}
                  <p className="pretty-text whitespace-pre-wrap text-body text-ink-secondary">{item.body}</p>
                  {item.error ? (
                    <div role="alert" className="mt-1 flex flex-wrap items-center gap-2 text-caption text-danger">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      {item.error}
                      <button
                        type="button"
                        onClick={() => retryPending(item)}
                        className="text-link text-caption"
                      >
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
                      <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Awaiting server
                      confirmation
                    </p>
                  )}
                </div>
              </article>
            </li>
          ))}

          <li aria-hidden="true" ref={bottomRef} className="h-2" />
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

      <div aria-live="polite" className="min-h-6 px-4 text-caption text-muted">
        {typingLabel}
      </div>

      <div className="border-t border-line/30 bg-sidebar/60 p-3">
        {timeoutActive ? (
          <p role="status" className="mb-2 rounded-sm border border-warning/50 bg-warning/10 px-3 py-2 text-meta text-warning">
            You are timed out in this Hub until {new Date(timeoutUntil as string).toLocaleString()}.
          </p>
        ) : null}

        {replyTo ? (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-sm border border-line/40 bg-surface px-3 py-1.5 text-caption">
            <span className="truncate">
              Replying to <span className="font-medium">{replyTo.author.displayName}</span>:{' '}
              <span className="text-muted">{replyTo.body.slice(0, 120)}</span>
            </span>
            <Button variant="quiet" size="icon" className="size-7" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X className="size-3.5" />
            </Button>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
          className="flex items-end gap-2"
        >
          <label htmlFor="composer" className="sr-only">
            Message #{room.name}
          </label>
          <textarea
            id="composer"
            ref={textareaRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value.slice(0, 4000))}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
              if (event.key === 'Escape' && replyTo) setReplyTo(null);
            }}
            rows={1}
            maxLength={4000}
            disabled={!canSend}
            placeholder={
              canSend
                ? `Message #${room.name}`
                : permissions.send
                  ? 'You cannot send while timed out.'
                  : 'Your role is read-only in this room.'
            }
            className="scroll-contained min-h-11 max-h-40 flex-1 resize-none rounded-sm border border-line/45 bg-canvas px-3 py-2 text-body placeholder:text-muted focus-visible:border-focus disabled:opacity-60"
          />
          <div className="flex flex-col items-end gap-1">
            <Button
              type="submit"
              size="icon"
              disabled={!canSend || draft.trim().length === 0 || sendingHttp}
              aria-label="Send message"
            >
              <Send className="size-4" aria-hidden="true" />
            </Button>
            <span className="tabular text-caption text-muted">{draft.length}/4000</span>
          </div>
        </form>
        <p className="mt-1 text-caption text-muted">
          Enter to send · Shift + Enter for a new line
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title="Delete this message?"
        description="The message will be replaced with a deletion notice. This cannot be undone."
        confirmLabel="Delete message"
        loading={deleting}
      />

      <Dialog
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Report a message"
        description="Hub moderators review reports. False reports can affect your standing."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReportTarget(null)} disabled={reporting}>
              Cancel
            </Button>
            <Button onClick={() => void submitReport()} loading={reporting}>
              Submit report
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            id="report-reason"
            label="Reason"
            value={reportReason}
            onChange={(event) => setReportReason(event.target.value)}
          >
            <option value="spam">Spam</option>
            <option value="harassment">Harassment</option>
            <option value="hate">Hate</option>
            <option value="nsfw">Explicit content</option>
            <option value="other">Other</option>
          </SelectField>
          <TextAreaField
            id="report-details"
            label="Details"
            hint="Optional, 1000 characters"
            maxLength={1000}
            value={reportDetails}
            onChange={(event) => setReportDetails(event.target.value)}
          />
          {reportTarget ? (
            <blockquote className="rounded-sm border border-line/40 bg-canvas px-3 py-2 text-meta text-muted">
              <span className="font-medium text-ink-secondary">{reportTarget.author.displayName}: </span>
              {reportTarget.body.slice(0, 200)}
            </blockquote>
          ) : null}
        </div>
      </Dialog>
    </section>
  );
}

const URL_PATTERN = /(https?:\/\/[^\s<>()]+)/g;
const MENTION_PATTERN = /(@[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,31})/g;

/** Renders plain text with safe links and mention emphasis; never injects HTML. */
function MessageBody({ body, highlight }: { body: string; highlight: string }) {
  const tokens = body.split(URL_PATTERN);
  return (
    <>
      {tokens.map((token, index) => {
        if (index % 2 === 1) {
          return (
            <a
              key={`url-${index}`}
              href={token}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-link"
            >
              {token}
            </a>
          );
        }
        const parts = token.split(MENTION_PATTERN);
        return (
          <span key={`text-${index}`}>
            {parts.map((part, partIndex) =>
              partIndex % 2 === 1 ? (
                <span
                  key={`mention-${index}-${partIndex}`}
                  className={cn(
                    'rounded-xs px-0.5 font-medium',
                    part.slice(1) === highlight ? 'bg-accent/20 text-ink' : 'text-ink-secondary',
                  )}
                >
                  {part}
                </span>
              ) : (
                <span key={`span-${index}-${partIndex}`}>{part}</span>
              ),
            )}
          </span>
        );
      })}
    </>
  );
}
