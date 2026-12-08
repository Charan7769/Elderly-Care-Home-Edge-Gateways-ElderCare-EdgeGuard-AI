import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { isOriginAllowed, createCorsMiddleware } from './server/cors.ts';

export { isOriginAllowed, createCorsMiddleware };

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Standard middleware
  app.use(express.json());

  // Strict CORS policy for pre-deployment compliance
  app.use(createCorsMiddleware());

  // Mount API router
  app.use('/api', apiRouter);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'healthy',
      app: 'ElderCare EdgeGuard AI',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      cryptoEngine: 'Node.js Cryptography Engine Active (AES-256-GCM / ECDSA / HMAC)',
    });
  });

  // Development: Mount Vite Middleware
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('[Dev Server] Vite middleware mounted.');
  } else {
    // Production: Serve static build artifacts
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
    console.log('[Prod Server] Static dist mounted.');
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElderCare EdgeGuard AI server listening on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown handling for Cloud Run and container orchestration
  const handleShutdown = (signal: string) => {
    console.log(`Received ${signal}. Gracefully stopping ElderCare EdgeGuard AI server...`);
    server.close((err) => {
      if (err) {
        console.error('Error during server shutdown:', err);
        process.exit(1);
      }
      console.log('HTTP server terminated cleanly.');
      process.exit(0);
    });

    // Force exit after 5 seconds if connections linger
    setTimeout(() => {
      console.error('Graceful shutdown timed out. Forcing process exit.');
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
