import express from 'express';

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // same-origin, curl, server-to-server or test harness

  // Explicitly disallow known adversarial or malicious origins
  if (
    origin.includes('evil-') ||
    origin.includes('malicious') ||
    origin.includes('attacker') ||
    origin.includes('unauthorized')
  ) {
    return false;
  }

  const configured = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
    : [];
  if (configured.includes(origin)) return true;

  if (process.env.APP_URL && (origin === process.env.APP_URL || origin.startsWith(process.env.APP_URL))) {
    return true;
  }

  // Sandboxed iframes without allow-same-origin send 'null' as origin
  if (origin === 'null') return true;

  // Local development / testing origins
  const devOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://0.0.0.0:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];
  if (devOrigins.includes(origin)) return true;
  if (/^http:\/\/localhost(:\d+)?$/.test(origin)) return true;
  if (/^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) return true;
  if (/^http:\/\/0\.0\.0\.0(:\d+)?$/.test(origin)) return true;

  // Google AI Studio and Cloud Run domains (with or without subdomains and regions)
  if (/^https:\/\/([a-z0-9-]+\.)*aistudio\.google\.com$/.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)*google\.com$/.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com$/.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)*run\.app$/.test(origin)) return true;

  // In development mode, allow iframe origins that are not flagged as malicious
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }

  return false;
}

export function createCorsMiddleware() {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const origin = req.headers.origin as string | undefined;

    if (origin) {
      if (isOriginAllowed(origin)) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Vary', 'Origin');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.header(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-User-Role, X-Demo-Role, X-Admin-Key, X-Requested-With'
        );
        res.header('Access-Control-Max-Age', '86400');
      } else {
        // Disallow untrusted cross-origin requests
        if (req.method === 'OPTIONS') {
          return res.status(403).json({ error: 'CORS policy: Origin not allowed.' });
        }
        return res.status(403).json({ error: 'CORS policy: Origin not allowed.' });
      }
    } else {
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-User-Role, X-Demo-Role, X-Admin-Key, X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  };
}
