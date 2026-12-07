import { useEffect, useState } from 'react';
import {
  BoardGame,
  ForumThread,
  ServerWsEvent,
  ThreadTag,
} from '../types/boardgame';

interface AuthorContext {
  authorName: string;
  authorRankTitle: string;
  authorElo: number;
}

export function useCommunityThreads(author: AuthorContext) {
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [onlineClientsCount, setOnlineClientsCount] = useState<number>(1);
  const [wsConnected, setWsConnected] = useState<boolean>(true);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let isUnmounted = false;

    const connectWebSocket = () => {
      if (isUnmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;

      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          if (!isUnmounted) setWsConnected(true);
        };
        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data) as ServerWsEvent;
            if (parsed.type === 'init:state') {
              setOnlineClientsCount(parsed.payload.onlineClients);
              if (Array.isArray(parsed.payload.threads)) {
                setThreads(parsed.payload.threads);
              }
            } else if (parsed.type === 'presence:count') {
              setOnlineClientsCount(parsed.payload.onlineClients);
            } else if (parsed.type === 'thread:created') {
              setThreads((prev) =>
                prev.some((t) => t.id === parsed.payload.id)
                  ? prev
                  : [parsed.payload, ...prev]
              );
            } else if (parsed.type === 'thread:liked') {
              setThreads((prev) =>
                prev.map((t) =>
                  t.id === parsed.payload.threadId
                    ? { ...t, likes: parsed.payload.likes }
                    : t
                )
              );
            } else if (parsed.type === 'comment:created') {
              setThreads((prev) =>
                prev.map((t) => {
                  if (
                    t.id !== parsed.payload.threadId ||
                    t.comments.some((c) => c.id === parsed.payload.comment.id)
                  ) {
                    return t;
                  }
                  return { ...t, comments: [...t.comments, parsed.payload.comment] };
                })
              );
            }
          } catch {
            // Ignore malformed socket message
          }
        };
        ws.onclose = () => {
          if (!isUnmounted) {
            setWsConnected(false);
            reconnectTimer = window.setTimeout(connectWebSocket, 3000);
          }
        };
      } catch {
        // Fallback if WebSocket unavailable
      }
    };

    connectWebSocket();
    return () => {
      isUnmounted = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const handleCreateThread = async (payload: {
    gameId: BoardGame['slug'];
    gameTitleTh: string;
    tag: Exclude<ThreadTag, 'ทั้งหมด'>;
    title: string;
    content: string;
  }) => {
    try {
      const res = await fetch('/api/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          authorName: author.authorName,
          authorRankTitle: author.authorRankTitle,
          authorElo: author.authorElo,
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as ForumThread;
        setThreads((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
        );
      }
    } catch {
      // Ignore error
    }
  };

  const handleAddComment = async (threadId: string, content: string) => {
    try {
      const res = await fetch(`/api/threads/${threadId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          authorName: author.authorName,
          authorRankTitle: author.authorRankTitle,
          authorElo: author.authorElo,
        }),
      });
      if (res.ok) {
        const comment = await res.json();
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId || t.comments.some((c) => c.id === comment.id)) {
              return t;
            }
            return { ...t, comments: [...t.comments, comment] };
          })
        );
      }
    } catch {
      // Ignore error
    }
  };

  const handleLikeThread = async (threadId: string) => {
    try {
      const res = await fetch(`/api/threads/${threadId}/like`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId ? { ...t, likes: data.likes } : t
          )
        );
      }
    } catch {
      // Ignore error
    }
  };

  return {
    threads,
    onlineClientsCount,
    wsConnected,
    handleCreateThread,
    handleAddComment,
    handleLikeThread,
  };
}
