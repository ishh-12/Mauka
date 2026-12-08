import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import toast from 'react-hot-toast';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [liveEvents, setLiveEvents] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      socketRef.current?.disconnect();
      return;
    }

    const token = localStorage.getItem('accessToken');
    if (!token) return;

    const socket = io(import.meta.env.VITE_SOCKET_URL || window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => { setConnected(true); });
    socket.on('disconnect', () => { setConnected(false); });

    socket.on('notification', (notification) => {
      setUnreadCount((n) => n + 1);
      setLiveEvents((prev) => [notification, ...prev.slice(0, 99)]);

      // Show toast for high-priority notifications
      if (notification.severity === 'success') {
        toast.success(notification.title, { duration: 5000 });
      } else if (notification.severity === 'error') {
        toast.error(notification.title);
      }
    });

    socket.on('agent:event', (event) => {
      setLiveEvents((prev) => [{ ...event, isAgentEvent: true }, ...prev.slice(0, 99)]);
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
    };
  }, [user]);

  const clearLiveEvents = () => setLiveEvents([]);
  const resetUnread = () => setUnreadCount(0);

  return (
    <SocketContext.Provider value={{
      socket: socketRef.current,
      connected,
      liveEvents,
      unreadCount,
      clearLiveEvents,
      resetUnread,
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
