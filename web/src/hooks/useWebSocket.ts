'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { OptionsContract } from '@/types';

interface WebSocketMessage {
  type: 'update' | 'snapshot' | 'error';
  data: OptionsContract | OptionsContract[] | { message: string };
}

interface UseWebSocketOptions {
  url?: string;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

interface UseWebSocketReturn {
  isConnected: boolean;
  lastUpdate: Date | null;
  updates: Map<string, OptionsContract>;
  error: string | null;
  subscribe: (tickers: string[]) => void;
  unsubscribe: (tickers: string[]) => void;
}

export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const {
    url = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3000/api/ws',
    reconnectInterval = 3000,
    maxReconnectAttempts = 10,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [updates, setUpdates] = useState<Map<string, OptionsContract>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      const ws = new WebSocket(url);

      ws.onopen = () => {
        setIsConnected(true);
        setError(null);
        reconnectAttemptsRef.current = 0;
        console.log('WebSocket connected');
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          setLastUpdate(new Date());

          if (message.type === 'update' && !Array.isArray(message.data)) {
            const contract = message.data as OptionsContract;
            setUpdates((prev) => new Map(prev).set(contract.ticker, contract));
          } else if (message.type === 'snapshot' && Array.isArray(message.data)) {
            const contracts = message.data as OptionsContract[];
            setUpdates((prev) => {
              const next = new Map(prev);
              contracts.forEach((c) => next.set(c.ticker, c));
              return next;
            });
          } else if (message.type === 'error') {
            setError((message.data as { message: string }).message);
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e);
        }
      };

      ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        setError('WebSocket connection error');
      };

      ws.onclose = () => {
        setIsConnected(false);
        wsRef.current = null;

        // Attempt to reconnect
        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          reconnectAttemptsRef.current += 1;
          const delay = reconnectInterval * Math.pow(2, reconnectAttemptsRef.current - 1);
          console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current})`);

          reconnectTimeoutRef.current = setTimeout(connect, delay);
        } else {
          setError('Max reconnection attempts reached');
        }
      };

      wsRef.current = ws;
    } catch (e) {
      console.error('Failed to create WebSocket:', e);
      setError('Failed to connect to WebSocket');
    }
  }, [url, reconnectInterval, maxReconnectAttempts]);

  const subscribe = useCallback((tickers: string[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          action: 'subscribe',
          tickers,
        })
      );
    }
  }, []);

  const unsubscribe = useCallback((tickers: string[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          action: 'unsubscribe',
          tickers,
        })
      );
    }
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  return {
    isConnected,
    lastUpdate,
    updates,
    error,
    subscribe,
    unsubscribe,
  };
}
