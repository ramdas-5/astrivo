'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  Loader2,
  Paperclip,
  Pencil,
  Send,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import type { AttachmentDto, MessageDto, RoomDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { cn, formatDay, formatTime, newNonce } from '@/lib/utils';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { DraftAttachments, MessageAttachments } from './message-attachments';
import { useAttachmentDrafts } from './use-attachment-drafts';

export interface RoomPermissions {
  read: boolean;
  send: boolean;
  editOwn: boolean;
  deleteOwn: boolean;
  manage: boolean;
}

interface PendingMessage {
  nonce: string;
  body: string;
  attachments: AttachmentDto[];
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
  compact: boolean;
}

function mergeMessages(current: MessageDto[], incoming: MessageDto[]): MessageDto[] {
  if (incoming.length === 0) return current;
  const map = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) map.set(message.id, message);
  return [...map.values()].sort((a, b) => a.seq - b.seq);
}

function sameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function RoomView({
  room,
  me,
  permissions,
  initialMessages,
  initialCursor,
  initialHasMore,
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
  const [editing, setEditing] = useState<MessageDto | null>(null);
  const [editBody, setEditBody] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MessageDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());
  const [showJump, setShowJump] = useState(false);
  const [draft, setDraft] = useState('');
  const [sendingHttp, setSendingHttp] = useState(false);
  const {
    attachments: draftAttachments,
    uploading: uploadingAttachments,
    error: attachmentError,
    addFiles: addAttachmentFiles,
    remove: removeAttachment,
    clear: clearAttachments,
  } = useAttachmentDrafts();

  const listRef = useRef<HTMLOListElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLLIElement>(null);
  const nearBottomRef = useRef(true);
  const typingSentRef = useRef(0);
  const typingStopRef = useRef<number | null>(null);
  const restoredScrollRef = useRef<number | null>(null);

  const canSend = permissions.send;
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

  async function dispatchMessage(body: string, nonce: string, attachmentIds: string[]) {
    try {
      if (realtime.status === 'online') {
        const data = await realtime.send<{ message: MessageDto; duplicate: boolean }>(
          'message:create',
          {
            roomId: room.id,
            clientNonce: nonce,
            body,
            attachmentIds,
          },
        );
        setMessages((current) => mergeMessages(current, [data.message]));
      } else {
        const data = await apiFetch<{ message: MessageDto }>(`/rooms/${room.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ clientNonce: nonce, body, attachmentIds }),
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
    const hasDraft = body.length > 0 || draftAttachments.length > 0;
    if (!hasDraft || !canSend || sendingHttp || uploadingAttachments) return;
    const nonce = newNonce();
    const pendingAttachments = draftAttachments;
    const attachmentIds = pendingAttachments.map((attachment) => attachment.id);
    setDraft('');
    clearAttachments();
    setPending((current) => [
      ...current,
      { nonce, body, attachments: pendingAttachments, createdAt: new Date().toISOString() },
    ]);
    scrollToBottom('auto');
    setSendingHttp(true);
    await dispatchMessage(body, nonce, attachmentIds);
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
    void dispatchMessage(
      item.body,
      item.nonce,
      item.attachments.map((attachment) => attachment.id),
    );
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

  return (
    <section
      aria-label={`#${room.name}`}
      className="flex min-h-0 flex-1 flex-col bg-canvas"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/30 bg-surface px-4 py-2.5">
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
                    message.body.includes(`@${me.username}`) && !mine && 'bg-mention',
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
                          className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-body"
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
                          <>
                            {message.body ? (
                              <MessageBody body={message.body} highlight={me.username} />
                            ) : null}
                            {message.attachments?.length ? (
                              <MessageAttachments attachments={message.attachments} />
                            ) : null}
                          </>
                        )}
                        {message.editedAt && !message.deletedAt ? (
                          <span className="ml-2 text-caption text-muted">(edited)</span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {!message.deletedAt && (canEdit || canDelete) ? (
                    <div className="absolute right-2 top-0 hidden items-center gap-0.5 rounded-sm border border-line/40 bg-surface px-0.5 py-0.5 shadow-raised group-focus-within:flex group-hover:flex">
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
                  {item.body ? (
                    <p className="pretty-text whitespace-pre-wrap text-body text-ink-secondary">{item.body}</p>
                  ) : null}
                  <MessageAttachments attachments={item.attachments} />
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

      <div className="border-t border-line/30 bg-surface p-3">
        <DraftAttachments
          attachments={draftAttachments}
          onRemove={removeAttachment}
          disabled={sendingHttp}
        />
        {attachmentError ? (
          <p role="alert" className="mb-2 text-caption text-danger">
            {attachmentError}
          </p>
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
            disabled={!canSend || sendingHttp || uploadingAttachments}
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
            id="composer"
            ref={textareaRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value.slice(0, 4000))}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
            }}
            rows={1}
            maxLength={4000}
            disabled={!canSend}
            placeholder={
              canSend ? `Message #${room.name}` : 'Your role is read-only in this room.'
            }
            className="scroll-contained min-h-11 max-h-40 flex-1 resize-none rounded-sm border border-line bg-canvas px-3 py-2 text-body placeholder:text-muted transition-colors duration-200 hover:border-ink-secondary focus-visible:border-focus disabled:opacity-60"
          />
          <div className="flex flex-col items-end gap-1">
            <Button
              type="submit"
              size="icon"
              disabled={
                !canSend ||
                sendingHttp ||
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
