'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Send, Loader2, Users } from 'lucide-react';
import type { ConversationMessageDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

interface DmChatViewProps {
  conversation: {
    id: string;
    kind: 'dm' | 'group';
    title: string;
    members: Array<{ id: string; displayName: string; username: string; color: string }>;
  };
  initialMessages: ConversationMessageDto[];
  initialCursor: string | null;
  initialHasMore: boolean;
  me: { id: string; displayName: string; username: string; color: string };
}

interface PendingDm {
  clientNonce: string;
  body: string;
  createdAt: string;
  status: 'pending' | 'failed';
  error?: string;
}

export function DmChatView({
  conversation,
  initialMessages,
  initialCursor,
  initialHasMore,
  me,
}: DmChatViewProps) {
  const toast = useToast();
  const realtime = useRealtime();

  const [messages, setMessages] = useState<ConversationMessageDto[]>(initialMessages);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pending, setPending] = useState<PendingDm[]>([]);
  const [draft, setDraft] = useState('');

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  useEffect(() => {
    scrollToBottom('auto');
  }, [scrollToBottom]);

  // Subscribe to conversation via realtime socket if available
  useEffect(() => {
    const unsub = realtime.subscribe('dm:message', (event) => {
      const msg = event.payload as ConversationMessageDto;
      if (msg && msg.conversationId === conversation.id) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        scrollToBottom('smooth');
      }
    });

    realtime.send('conversation:subscribe', { conversationId: conversation.id }).catch(() => {
      /* non-fatal fallback */
    });

    return () => {
      unsub();
      realtime.send('conversation:unsubscribe', { conversationId: conversation.id }).catch(() => {
        /* ignore */
      });
    };
  }, [conversation.id, realtime, scrollToBottom]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text) return;

    const nonce = crypto.randomUUID();
    const optimistic: PendingDm = {
      clientNonce: nonce,
      body: text,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    setPending((prev) => [...prev, optimistic]);
    setDraft('');
    scrollToBottom('smooth');

    try {
      const res = await apiFetch<{ message: ConversationMessageDto }>(
        `/api/v1/conversations/${conversation.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ clientNonce: nonce, body: text }),
        },
      );

      setPending((prev) => prev.filter((p) => p.clientNonce !== nonce));
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      scrollToBottom('smooth');
    } catch (err) {
      const msg = errorMessage(err);
      setPending((prev) =>
        prev.map((p) => (p.clientNonce === nonce ? { ...p, status: 'failed', error: msg } : p)),
      );
      toast.error(`Message failed: ${msg}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const loadOlder = async () => {
    if (!cursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await apiFetch<{
        messages: ConversationMessageDto[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(`/api/v1/conversations/${conversation.id}/messages?cursor=${encodeURIComponent(cursor)}`);

      setMessages((prev) => [...res.messages, ...prev]);
      setCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoadingOlder(false);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-56px)] flex-col bg-canvas md:h-dvh">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line/30 bg-surface px-4 shadow-raised">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/messages"
            className="grid size-9 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
            aria-label="Back to inbox"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <Avatar name={conversation.title} color="#D4B08F" size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-meta font-semibold text-ink">{conversation.title}</h1>
              <p className="truncate text-caption text-muted">
                {conversation.members.length} {conversation.members.length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div ref={listRef} className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {hasMore ? (
          <div className="flex justify-center pb-2">
            <Button variant="secondary" size="sm" onClick={loadOlder} loading={loadingOlder}>
              Load older messages
            </Button>
          </div>
        ) : null}

        {messages.length === 0 && pending.length === 0 ? (
          <div className="my-auto text-center text-meta text-muted">
            <p className="font-medium text-ink">This conversation is ready for its first message.</p>
            <p className="text-caption mt-1">Say hello to get the conversation started.</p>
          </div>
        ) : null}

        {messages.map((m) => {
          const isMe = m.author.id === me.id;
          return (
            <div
              key={m.id}
              className={cn(
                'flex items-start gap-3 max-w-2xl',
                isMe ? 'ml-auto flex-row-reverse' : 'mr-auto',
              )}
            >
              <Avatar name={m.author.displayName} color={m.author.color} size="sm" />
              <div
                className={cn(
                  'rounded-md px-3.5 py-2 text-body shadow-raised',
                  isMe
                    ? 'bg-raised text-ink border border-line/40'
                    : 'bg-surface text-ink border border-line/30',
                )}
              >
                {!isMe ? (
                  <p className="text-caption font-semibold text-accent mb-0.5">
                    {m.author.displayName}
                  </p>
                ) : null}
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className="mt-1 text-[11px] text-muted text-right">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          );
        })}

        {pending.map((p) => (
          <div key={p.clientNonce} className="ml-auto flex items-start gap-3 max-w-2xl flex-row-reverse opacity-75">
            <Avatar name={me.displayName} color={me.color} size="sm" />
            <div className="rounded-md px-3.5 py-2 bg-raised/70 border border-line/30 text-ink">
              <p className="whitespace-pre-wrap break-words">{p.body}</p>
              <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                {p.status === 'pending' ? (
                  <>
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    <span>Sending…</span>
                  </>
                ) : (
                  <span className="text-danger font-medium">Failed to send</span>
                )}
              </div>
            </div>
          </div>
        ))}

        <div ref={bottomRef} className="h-1" />
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-line/30 bg-surface p-3">
        <div className="mx-auto flex max-w-4xl items-end gap-2 rounded-md border border-line/40 bg-canvas/80 p-2 shadow-pressed">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={`Message ${conversation.title}…`}
            className="flex-1 max-h-32 resize-none bg-transparent px-2 py-1 text-meta text-ink placeholder:text-muted focus:outline-none"
          />
          <Button
            variant="primary"
            size="icon"
            disabled={!draft.trim()}
            onClick={handleSend}
            aria-label="Send message"
          >
            <Send className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
