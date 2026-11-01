"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { SERVER_EVENTS } from "@astrivo/contracts";
import { useToast } from "@/components/ui/toast";
import { newNonce } from "@/lib/utils";

export type ConnectionStatus =
  "connecting" | "online" | "reconnecting" | "offline";

export interface RealtimeEvent<T = unknown> {
  event: string;
  occurredAt: string;
  payload: T;
}

type Handler = (event: RealtimeEvent) => void;

export interface SendResult<T = unknown> {
  requestId: string;
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

interface RealtimeApi {
  status: ConnectionStatus;
  /** Increments after every successful reconnection; views refetch missed history. */
  epoch: number;
  unseen: number;
  setUnseen: (value: number | ((current: number) => number)) => void;
  send: <T = unknown>(
    event: string,
    payload: unknown,
    timeoutMs?: number,
  ) => Promise<T>;
  subscribe: (event: string, handler: Handler) => () => void;
}

const RealtimeContext = createContext<RealtimeApi | null>(null);

export function useRealtime(): RealtimeApi {
  const context = useContext(RealtimeContext);
  if (!context)
    throw new Error("useRealtime must be used inside <RealtimeProvider>");
  return context;
}

export function RealtimeProvider({
  children,
  initialUnseen = 0,
  presence = "online",
}: {
  children: ReactNode;
  initialUnseen?: number;
  presence?: "online" | "away" | "invisible";
}) {
  const toast = useToast();
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [epoch, setEpoch] = useState(0);
  const [unseen, setUnseen] = useState(initialUnseen);
  const socketRef = useRef<Socket | null>(null);
  const handlersRef = useRef(new Map<string, Set<Handler>>());
  const connectedOnce = useRef(false);
  const pendingRef = useRef(
    new Map<
      string,
      {
        resolve: (value: SendResult) => void;
        reject: (error: Error) => void;
        timer: number;
      }
    >(),
  );

  const dispatch = useCallback((name: string, raw: unknown) => {
    const envelope = raw as {
      v?: number;
      event?: string;
      occurredAt?: string;
      payload?: unknown;
    };
    const event: RealtimeEvent = {
      event: envelope?.event ?? name,
      occurredAt: envelope?.occurredAt ?? new Date().toISOString(),
      payload: envelope?.payload,
    };
    handlersRef.current.get(name)?.forEach((handler) => handler(event));
  }, []);

  useEffect(() => {
    // Empty in the supported single-host deployment: the browser then opens the
    // socket against its own origin, which is where the gateway is proxied.
    const url = process.env.NEXT_PUBLIC_REALTIME_URL?.trim() || undefined;
    const socket = io(url, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 8000,
      timeout: 10_000,
    });
    socketRef.current = socket;

    const onConnect = () => {
      setStatus("online");
      if (connectedOnce.current) {
        setEpoch((value) => value + 1);
        toast.show("Reconnected. Catch-up will fetch anything you missed.");
      }
      connectedOnce.current = true;
      socket.emit("astrivo:event", {
        v: 1,
        event: "presence:set",
        requestId: newNonce(),
        occurredAt: new Date().toISOString(),
        payload: { state: presence },
      });
    };

    const onDisconnect = (reason: string) => {
      setStatus(reason === "io client disconnect" ? "offline" : "reconnecting");
      for (const [, pending] of pendingRef.current) {
        pending.reject(
          new Error(
            "The realtime connection closed before the action completed.",
          ),
        );
        window.clearTimeout(pending.timer);
      }
      pendingRef.current.clear();
    };

    const onConnectError = () => {
      setStatus((current) =>
        current === "online" ? "reconnecting" : "offline",
      );
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    for (const name of SERVER_EVENTS) {
      socket.on(name, (payload: unknown) => {
        dispatch(name, payload);
        if (name === "notification:created") {
          setUnseen((value) => value + 1);
        }
      });
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
    // presence is intentionally captured once at mount; changing it goes through settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, toast]);

  const send = useCallback(
    <T,>(event: string, payload: unknown, timeoutMs = 12_000): Promise<T> => {
      const socket = socketRef.current;
      if (!socket?.connected) {
        return Promise.reject(
          new Error("You are offline. Reconnect and try again."),
        );
      }
      const requestId = newNonce();
      return new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          pendingRef.current.delete(requestId);
          reject(new Error("The server did not confirm that action in time."));
        }, timeoutMs);

        pendingRef.current.set(requestId, {
          resolve: (result) => resolve(result.data as T),
          reject,
          timer,
        });

        socket.emit(
          "astrivo:event",
          {
            v: 1,
            event,
            requestId,
            occurredAt: new Date().toISOString(),
            payload,
          },
          (ack: SendResult) => {
            const pending = pendingRef.current.get(requestId);
            if (!pending) return;
            window.clearTimeout(pending.timer);
            pendingRef.current.delete(requestId);
            if (!ack?.ok) {
              pending.reject(
                new Error(ack?.error?.message ?? "The action was rejected."),
              );
              return;
            }
            pending.resolve(ack);
          },
        );
      });
    },
    [],
  );

  const subscribe = useCallback((event: string, handler: Handler) => {
    const set = handlersRef.current.get(event) ?? new Set<Handler>();
    set.add(handler);
    handlersRef.current.set(event, set);
    return () => {
      set.delete(handler);
      if (set.size === 0) handlersRef.current.delete(event);
    };
  }, []);

  const api = useMemo<RealtimeApi>(
    () => ({ status, epoch, unseen, setUnseen, send, subscribe }),
    [status, epoch, unseen, send, subscribe],
  );

  return (
    <RealtimeContext.Provider value={api}>{children}</RealtimeContext.Provider>
  );
}
