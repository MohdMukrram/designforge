import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { config } from './config.js';
import { store } from './services/store.js';

async function bootstrap() {
  await store.init();
  const app = createApp();
  const server = http.createServer(app);

  // Real-time collaboration rooms via Socket.IO
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, cb) => {
        if (!origin || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:') || origin === config.clientUrl) {
          cb(null, true);
        } else {
          cb(new Error('Not allowed by CORS'));
        }
      },
      methods: ['GET', 'POST'],
    },
  });

  const roomUsers = new Map<string, Map<string, string>>();

  io.on('connection', (socket) => {
    let activeRoom: string | null = null;

    socket.on('join-room', (payload: { roomId?: unknown; userName?: unknown }) => {
      const roomId = typeof payload?.roomId === 'string' ? payload.roomId.trim().slice(0, 80) : '';
      if (!roomId) return;
      const userName = typeof payload?.userName === 'string' ? payload.userName.trim().slice(0, 40) : 'Engineer';
      if (activeRoom) {
        socket.leave(activeRoom);
        roomUsers.get(activeRoom)?.delete(socket.id);
      }
      activeRoom = roomId;
      socket.join(roomId);
      if (!roomUsers.has(roomId)) roomUsers.set(roomId, new Map());
      roomUsers.get(roomId)!.set(socket.id, userName || 'Engineer');
      io.to(roomId).emit('room-presence', {
        roomId,
        users: Array.from(roomUsers.get(roomId)!.values()),
      });
    });

    socket.on('diagram-update', (payload: { roomId?: unknown; nodes?: unknown; edges?: unknown }) => {
      const roomId = typeof payload?.roomId === 'string' ? payload.roomId.trim().slice(0, 80) : '';
      if (!roomId || activeRoom !== roomId || !Array.isArray(payload.nodes) || !Array.isArray(payload.edges)) return;
      socket.to(roomId).emit('diagram-sync', { nodes: payload.nodes, edges: payload.edges, from: socket.id });
    });

    socket.on('disconnect', () => {
      if (activeRoom && roomUsers.has(activeRoom)) {
        roomUsers.get(activeRoom)!.delete(socket.id);
        io.to(activeRoom).emit('room-presence', {
          roomId: activeRoom,
          users: Array.from(roomUsers.get(activeRoom)!.values()),
        });
      }
    });
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `\n[DesignForge API] Port ${config.port} is already in use (EADDRINUSE).\n` +
        `Stop the existing process using port ${config.port}, or set a different PORT in .env (e.g. PORT=4001) ` +
        `and keep CLIENT_PORT / VITE_DEV_PROXY_TARGET synchronized.\n`
      );
      process.exit(1);
    }
    if (err.code === 'EACCES') {
      console.error(`[DesignForge API] Permission denied binding to port ${config.port} (EACCES). Try a port >= 1024.`);
      process.exit(1);
    }
    console.error('[DesignForge API] Server error:', err);
    process.exit(1);
  });

  server.listen(config.port, () => {
    console.log(`DesignForge API & Socket.IO listening on http://localhost:${config.port}`);
    console.log(`Allowed client origin: ${config.clientUrl}`);
    console.log(`Storage backend: ${store.storageBackend}`);
  });

  // Graceful shutdown releases port immediately on Ctrl+C or tsx watch reload
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[DesignForge API] Received ${signal}. Flushing database & closing server...`);
    await store.flush().catch(() => {});
    io.close(() => {
      server.close(() => {
        console.log('[DesignForge API] Server closed cleanly.');
        process.exit(0);
      });
    });
    // Force exit fallback if keep-alive sockets linger
    setTimeout(() => process.exit(0), 3000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
