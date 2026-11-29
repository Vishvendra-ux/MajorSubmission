import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { assertProductionSecurityConfig, getCorsOrigins, settings } from './config/index.js';
import { mongoDb } from './db/mongo.js';
import { ensureSystemRolesAndPermissions, seedDemoData } from './db/seed.js';
import { authRouter } from './routes/authRoutes.js';
import { documentRouter } from './routes/documentRoutes.js';
import { chatRouter, searchRouter } from './routes/searchChatRoutes.js';
import { userAdminRouter } from './routes/userAdminRoutes.js';
import { apiRateLimiter, authRateLimiter } from './security/rateLimit.js';
import { HttpError } from './utils/errors.js';
import { initWorkerQueue } from './workers/queue.js';

export async function initializeBackendRuntime(seedDemo = true): Promise<void> {
  assertProductionSecurityConfig();
  await mongoDb.init();
  await initWorkerQueue();
  ensureSystemRolesAndPermissions();
  if (seedDemo && settings.APP_ENV !== 'production') {
    await seedDemoData();
  }
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Security headers middleware
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path !== '/api/docs') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
      );
    }
    if (settings.APP_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(
    cors({
      origin: getCorsOrigins(),
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-ID'],
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/', (_req, res) => {
    res.json({
      name: settings.APP_NAME,
      version: '1.0.0',
      runtime: 'Node.js + Express.js',
      database: 'MongoDB + Atlas Vector Search',
      api_v1: settings.API_V1_PREFIX,
      docs: '/api/docs',
    });
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'SUMIND-IQ — Enterprise AI Knowledge Management Platform API (Node.js + Express.js)',
        version: '1.0.0',
        description:
          'Role-aware organisational knowledge management and grounded RAG platform built with Node.js, Express.js, MongoDB Atlas Vector Search, JWT + bcrypt, PDF.js, Mammoth.js, SheetJS, Tesseract.js, AWS S3, and BullMQ + Redis.',
      },
      paths: {
        '/api/v1/health': { get: { summary: 'System & service health check (MongoDB, S3, BullMQ, AI)' } },
        '/api/v1/auth/register': { post: { summary: 'Register user and organisation' } },
        '/api/v1/auth/login': { post: { summary: 'Authenticate with email & password (bcrypt + JWT)' } },
        '/api/v1/auth/refresh': { post: { summary: 'Rotate refresh session token and issue fresh JWT' } },
        '/api/v1/auth/logout': { post: { summary: 'Revoke active refresh session' } },
        '/api/v1/auth/forgot-password': { post: { summary: 'Request time-limited password reset token' } },
        '/api/v1/auth/reset-password': { post: { summary: 'Complete password reset and revoke sessions' } },
        '/api/v1/auth/me': {
          get: { summary: 'Get current authenticated user profile & permissions' },
          patch: { summary: 'Update current user profile or password' },
        },
        '/api/v1/documents': {
          get: { summary: 'List RBAC-authorised documents with filters & pagination' },
          post: { summary: 'Upload and ingest PDF, DOCX, PPTX, XLSX, TXT, or OCR image (PNG/JPG/WEBP)' },
        },
        '/api/v1/documents/{documentId}': {
          get: { summary: 'Get document metadata, ACL policies, extraction telemetry, and suggested topics' },
          patch: { summary: 'Update document title, description, visibility, roles, or tags' },
          delete: { summary: 'Delete document, stored file, chunks, summaries, and policies' },
        },
        '/api/v1/documents/{documentId}/status': { get: { summary: 'Poll live ingestion progress and stage' } },
        '/api/v1/documents/{documentId}/reprocess': { post: { summary: 'Idempotently re-extract and re-embed document' } },
        '/api/v1/documents/{documentId}/signed-download-url': { get: { summary: 'Generate short-lived S3 presigned or JWT download URL' } },
        '/api/v1/documents/{documentId}/preview': { get: { summary: 'Inspect extracted sections and indexed chunks' } },
        '/api/v1/documents/{documentId}/summary': {
          get: { summary: 'Retrieve or generate whole-document or specific-topic summary (?mode=whole|topic&topic=...)' },
          post: { summary: 'Generate whole-document or specific-topic grounded summary ({ mode, topic })' },
        },
        '/api/v1/documents/{documentId}/policies': {
          get: { summary: 'List explicit document allow/deny access policies' },
          post: { summary: 'Add user, workspace, or role allow/deny override policy' },
        },
        '/api/v1/search': { post: { summary: 'Execute pre-filtered MongoDB Atlas Vector Search + lexical hybrid search' } },
        '/api/v1/search/query': { post: { summary: 'Alias for /api/v1/search' } },
        '/api/v1/search/suggestions': { get: { summary: 'Context-aware query suggestions and matching authorised documents' } },
        '/api/v1/chat/conversations': {
          get: { summary: 'List user conversations' },
          post: { summary: 'Create grounded RAG conversation with optional initial question' },
        },
        '/api/v1/chat/conversations/{conversationId}/messages': {
          post: { summary: 'Ask a grounded follow-up question with inline [Source N] citation verification' },
        },
        '/api/v1/chat/messages/{messageId}/feedback': {
          post: { summary: 'Record positive/negative grounding quality feedback' },
        },
        '/api/v1/users': {
          get: { summary: 'List organisation users (Admin / Manager)' },
          post: { summary: 'Provision/invite a new user directly into the organisation (Admin)' },
        },
        '/api/v1/workspaces': {
          get: { summary: 'List organisation workspaces' },
          post: { summary: 'Create a new workspace (Admin)' },
        },
        '/api/v1/admin/dashboard': { get: { summary: 'Admin governance metrics and infrastructure telemetry' } },
        '/api/v1/admin/analytics': { get: { summary: 'Grounding ratios, latency, and daily activity analytics' } },
        '/api/v1/admin/audit-logs': { get: { summary: 'Filterable immutable security audit logs' } },
        '/api/v1/admin/audit-logs/export': { get: { summary: 'Download filtered security audit logs as CSV' } },
        '/api/v1/admin/jobs': { get: { summary: 'Inspect BullMQ & ingestion processing jobs' } },
        '/api/v1/admin/system-config': {
          get: { summary: 'Inspect runtime chunking, RAG, and rate-limit configuration' },
          patch: { summary: 'Tune non-secret runtime chunking and RAG parameters' },
        },
      },
    });
  });

  app.get('/api/docs', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SUMIND-IQ API Docs — Node.js + Express.js</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui' });
    };
  </script>
</body>
</html>`);
  });

  const prefix = settings.API_V1_PREFIX;
  app.use(`${prefix}/auth`, authRateLimiter, authRouter);
  app.use(prefix, apiRateLimiter);
  app.use(`${prefix}/documents`, documentRouter);
  app.use(`${prefix}/search`, searchRouter);
  app.use(`${prefix}/chat`, chatRouter);
  app.use(prefix, userAdminRouter);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      detail: `Endpoint ${req.method} ${req.originalUrl} not found.`,
      error: {
        code: 'HTTP_404',
        message: `Endpoint ${req.method} ${req.originalUrl} not found.`,
      },
    });
  });

  // Global error handler compatible with frontend ApiClientError
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? `Uploaded file exceeds the maximum allowed size of ${settings.MAX_UPLOAD_SIZE_MB} MB.`
          : `Upload error: ${err.message}`;
      res.status(status).json({
        detail: msg,
        error: {
          code: err.code,
          message: msg,
        },
      });
      return;
    }

    if (err instanceof HttpError) {
      res.status(err.status).json({
        detail: err.message,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
      return;
    }

    const rawMessage = err instanceof Error ? err.message : 'Internal server error';
    const safeMessage =
      settings.APP_ENV === 'production' ? 'Internal server error' : rawMessage;
    res.status(500).json({
      detail: safeMessage,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: safeMessage,
      },
    });
  });

  return app;
}
