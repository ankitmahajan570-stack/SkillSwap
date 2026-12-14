import express from 'express';
import type { Request, Response } from 'express';
import { spawn } from 'child_process';
import type { ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && process.argv[idx + 1]) {
    const parsed = Number(process.argv[idx + 1]);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT || 3000);
}

const PORT = resolvePort();
const PYTHON_PORT = Number(process.env.PYTHON_PORT || 8001);
const PYTHON_ORIGIN = `http://127.0.0.1:${PYTHON_PORT}`;

let pythonProcess: ChildProcess | null = null;

async function isPythonHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${PYTHON_ORIGIN}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensurePythonBackend(): Promise<void> {
  if (await isPythonHealthy()) {
    return;
  }

  const backendDir = path.join(__dirname, 'backend');
  pythonProcess = spawn(
    'python3',
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(PYTHON_PORT)],
    {
      cwd: backendDir,
      stdio: 'inherit',
      env: { ...process.env },
    }
  );

  pythonProcess.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`Python FastAPI server exited with code ${code}`);
    }
    pythonProcess = null;
  });

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (await isPythonHealthy()) {
      console.log(`Python FastAPI backend ready on ${PYTHON_ORIGIN}`);
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Timed out waiting for Python FastAPI backend to start.');
}

async function proxyToPython(req: Request, res: Response): Promise<void> {
  try {
    const targetUrl = `${PYTHON_ORIGIN}${req.originalUrl}`;
    const headers: Record<string, string> = {};

    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'content-length' || lower === 'connection') {
        continue;
      }
      if (typeof value === 'string') {
        headers[key] = value;
      } else if (Array.isArray(value)) {
        headers[key] = value.join(', ');
      }
    }

    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
    const bodyBuffer =
      hasBody && Buffer.isBuffer(req.body) && req.body.length > 0
        ? new Uint8Array(req.body)
        : undefined;

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: bodyBuffer,
    });

    res.status(upstream.status);
    upstream.headers.forEach((val, key) => {
      const lower = key.toLowerCase();
      if (lower === 'transfer-encoding' || lower === 'content-encoding' || lower === 'content-length') {
        return;
      }
      res.setHeader(key, val);
    });

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    console.error('Proxy error forwarding to Python FastAPI:', err);
    res.status(502).json({
      detail: 'Backend service is temporarily unavailable.',
      code: 'BACKEND_UNAVAILABLE',
    });
  }
}

async function startServer(): Promise<void> {
  await ensurePythonBackend();

  const app = express();

  // Raw body parser only for API routes so Vite handles frontend cleanly
  app.use('/api', express.raw({ type: '*/*', limit: '2mb' }), proxyToPython);
  app.use('/docs', proxyToPython);
  app.use('/openapi.json', proxyToPython);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillSwap server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      if (pythonProcess) {
        pythonProcess.kill('SIGTERM');
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start SkillSwap server:', err);
  if (pythonProcess) {
    pythonProcess.kill('SIGTERM');
  }
  process.exit(1);
});
