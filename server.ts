import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const DATA_DIR = path.resolve(process.cwd(), 'data');

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function resolveUploadSecret(): string {
  if (process.env.SESSION_SECRET?.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const secretFile = path.resolve(DATA_DIR, '.upload-secret');
  try {
    ensureDir(DATA_DIR);
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

function readFirebaseApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    return raw.apiKey?.trim() ?? '';
  } catch {
    return '';
  }
}

const UPLOAD_SECRET = resolveUploadSecret();
const FIREBASE_API_KEY = readFirebaseApiKey();

function signFilename(filename: string): string {
  return crypto.createHmac('sha256', UPLOAD_SECRET).update(filename).digest('base64url');
}

function verifyFilenameSig(filename: string, sig: string): boolean {
  const expected = signFilename(filename);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Faqat PDF, DOC/DOCX yoki rasm (PNG/JPG/WEBP) yuklash mumkin.'));
    }
  },
});

async function verifyFirebaseUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avval Google orqali tizimga kiring.' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !FIREBASE_API_KEY) {
    res.status(401).json({ error: 'Autentifikatsiya kaliti topilmadi.' });
    return;
  }
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Sessiya yaroqsiz yoki muddati tugagan.' });
      return;
    }
    const data = (await lookupRes.json()) as { users?: { localId?: string }[] };
    if (!data.users?.[0]?.localId) {
      res.status(401).json({ error: 'Foydalanuvchi tasdiqlanmadi.' });
      return;
    }
    next();
  } catch {
    res.status(500).json({ error: 'Tokenni tekshirishda xatolik.' });
  }
}

async function startServer() {
  ensureDir(UPLOAD_DIR);

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post(
    '/api/uploads',
    verifyFirebaseUser,
    upload.single('file'),
    (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Fayl tanlanmadi.' });
        return;
      }
      const safeExt = path
        .extname(req.file.originalname)
        .replace(/[^a-zA-Z0-9.]/g, '')
        .slice(0, 12);
      const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
      const targetPath = path.resolve(UPLOAD_DIR, storedName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Noto‘g‘ri fayl nomi.' });
        return;
      }
      fs.writeFileSync(targetPath, req.file.buffer);
      const sig = signFilename(storedName);
      res.status(201).json({
        url: `/api/uploads/${encodeURIComponent(storedName)}?sig=${encodeURIComponent(sig)}`,
        name: req.file.originalname.slice(0, 255),
      });
    },
  );

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const safeName = path.basename(req.params.filename);
    const sig = String(req.query.sig ?? '');
    if (!sig || !verifyFilenameSig(safeName, sig)) {
      res.status(403).json({ error: 'Faylga kirish ruxsati yo‘q.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, safeName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Fayl topilmadi.' });
      return;
    }
    res.sendFile(resolved);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apex SAT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Apex SAT server:', err);
  process.exit(1);
});
