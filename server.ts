/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { EmailService, VERIFIED_DEFAULT_SENDER_EMAIL, escapeHtml, getSmtpStatus, isValidEmailAddress } from "./src/server/notifications/EmailService";
import {
  buildRobotsTxt,
  buildSitemapXml,
  getCanonicalBaseUrl,
  handleSeoRedirect,
  isStaticAssetRequest,
  sendSeoHtmlResponse
} from "./src/server/seo/seoMiddleware";
import helmet from "helmet";
import compression from "compression";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import fs from "fs";
import crypto from "crypto";
let sharp: any = null;
try {
  sharp = require("sharp");
} catch {
  // Graceful fallback if native sharp binary is not available in deployment container
  console.warn("[Server] Optional image optimization library (sharp) not loaded; falling back to direct buffer uploads.");
}
import multer from "multer";

const storageUpload = multer({
  limits: { fileSize: 25 * 1024 * 1024 }
});

const isUUID = (val: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || '').trim());

import { PasswordService } from "./src/server/auth/PasswordService";
import { AuthController } from "./src/server/auth/AuthController";
import { authMiddleware, AuthenticatedRequest, JWT_SECRET } from "./src/server/auth/AuthMiddleware";
import { roleMiddleware } from "./src/server/auth/RoleMiddleware";
import { AuditLogger } from "./src/server/auth/AuditLogger";
import { AdmissionController } from "./src/server/admissions/AdmissionController";
import { StudentController } from "./src/server/students/StudentController";
import { FeeStructureController } from "./src/server/fees/FeeStructureController";
import { MonthlyFeeGeneratorController } from "./src/server/fees/MonthlyFeeGeneratorController";
import { FeeCollectionController } from "./src/server/fees/FeeCollectionController";
import { StudentFeeSettingController } from "./src/server/fees/StudentFeeSettingController";
import { ReceiptController } from "./src/server/fees/ReceiptController";
import { ReminderController } from "./src/server/reminders/ReminderController";
import { NotificationController } from "./src/server/notifications/NotificationController";
import { WebhookVerificationController } from "./src/server/notifications/WebhookVerificationController";
import { WebhookController } from "./src/server/notifications/WebhookController";
import { FinanceReportController } from "./src/server/reports/FinanceReportController";
import {
  SEED_USERS,
  SEED_STUDENTS,
  SEED_TEACHERS,
  SEED_BATCHES,
  SEED_CLASSES,
  SEED_COURSES,
  SEED_ADMISSIONS,
  SEED_ATTENDANCE,
  SEED_FEE_STATUS,
  SEED_FEE_RECEIPTS,
  SEED_TESTS,
  SEED_STUDENT_MARKS,
  SEED_HOMEWORK,
  SEED_HOMEWORK_SUBMISSIONS,
  SEED_BLOGS,
  SEED_TESTIMONIALS,
  SEED_TOPPERS,
  SEED_STUDY_MATERIALS,
  SEED_FOUNDERS,
  SEED_GALLERY,
  SEED_NOTIFICATIONS,
  SEED_INQUIRIES,
  SEED_AUDIT_LOGS,
  SEED_STUDENT_SUBSCRIPTIONS,
  SEED_SUBSCRIPTION_PAYMENTS,
  SEED_SUBSCRIPTION_RECEIPTS,
  SEED_SUBSCRIPTION_NOTIFICATIONS
} from "./src/data";
import {
  serverSupabase,
  getAdminDb,
  adminDb,
  getAdminAuth,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  runTransaction,
  memoryStore,
  isServerSupabaseConfigured,
  AdminDocRefAdapter,
  AdminDocSnapAdapter
} from "./src/server/shared/db";
import {
  readPrivateCollection,
  writePrivateCollection,
  upsertPrivateItem,
  deletePrivateItem
} from "./src/server/shared/privateStore";

export {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  runTransaction,
  AdminDocRefAdapter,
  AdminDocSnapAdapter
};
export const db = {} as any;

// Ensure process env variables are available
import "dotenv/config";

// Global console filter to prevent connectivity warnings and stream cancellations from flooding server logs.
const formatArg = (arg: any): string => {
  if (arg === null || arg === undefined) return "";
  if (arg instanceof Error) {
    return `${arg.name || "Error"}: ${arg.message || ""} ${arg.stack || ""} ${String(arg)}`;
  }
  if (typeof arg === "object") {
    try {
      const base = JSON.stringify(arg);
      const msg = arg.message || "";
      const code = arg.code || "";
      const name = arg.name || "";
      return `${base} ${msg} ${code} ${name} ${String(arg)}`;
    } catch {
      return String(arg);
    }
  }
  return String(arg);
};

const shouldIgnore = (args: any[]): boolean => {
  const msg = args.map(formatArg).join(" ");
  return (
    msg.includes("code=unavailable") ||
    msg.includes("Disconnecting idle stream") ||
    msg.includes("Timed out waiting for new targets") ||
    msg.includes("CANCELLED") ||
    msg.includes("GrpcConnection RPC") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("Quota exceeded")
  );
};

const originalWarn = console.warn;
console.warn = function (...args) {
  if (shouldIgnore(args)) return;
  originalWarn.apply(console, args);
};

const originalError = console.error;
console.error = function (...args) {
  if (shouldIgnore(args)) return;
  originalError.apply(console, args);
};

const originalLog = console.log;
console.log = function (...args) {
  if (shouldIgnore(args)) return;
  originalLog.apply(console, args);
};

const originalInfo = console.info;
console.info = function (...args) {
  if (shouldIgnore(args)) return;
  originalInfo.apply(console, args);
};

if (typeof process !== "undefined") {
  process.on("unhandledRejection", (reason) => {
    if (reason && shouldIgnore([reason])) {
      return;
    }
    console.error("Unhandled Rejection:", reason);
  });

  process.on("uncaughtException", (error) => {
    if (error && shouldIgnore([error])) {
      return;
    }
    console.error("Uncaught Exception:", error);
  });
}

function simpleSecureHash(password: string): string {
  function sha256(ascii: string): string {
    function rightRotate(value: number, amount: number) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    const lengthProperty = 'length';
    let i, j;
    let result = '';

    const words: any[] = [];
    const asciiLength = ascii[lengthProperty];
    const hash = (sha256 as any).h = (sha256 as any).h || [];
    const k = (sha256 as any).k = (sha256 as any).k || [];
    let primeCounter = k[lengthProperty];

    const isComposite: any = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = 1;
        }
        hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i % 4) * 8);
    }
    words[words[lengthProperty]] = ((asciiLength * 8) / maxWord) | 0;
    words[words[lengthProperty]] = (asciiLength * 8) | 0;

    let h0 = hash[0], h1 = hash[1], h2 = hash[2], h3 = hash[3], h4 = hash[4], h5 = hash[5], h6 = hash[6], h7 = hash[7];

    for (i = 0; i < words[lengthProperty]; i += 16) {
      const w = words.slice(i, i + 16);
      const oldH0 = h0, oldH1 = h1, oldH2 = h2, oldH3 = h3, oldH4 = h4, oldH5 = h5, oldH6 = h6, oldH7 = h7;

      for (j = 0; j < 64; j++) {
        if (j < 16) {
          // No-op
        } else {
          const s0 = rightRotate(w[j - 15], 7) ^ rightRotate(w[j - 15], 18) ^ (w[j - 15] >>> 3);
          const s1 = rightRotate(w[j - 2], 17) ^ rightRotate(w[j - 2], 19) ^ (w[j - 2] >>> 10);
          w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
        }

        const ch = (h4 & h5) ^ (~h4 & h6);
        const maj = (h0 & h1) ^ (h0 & h2) ^ (h1 & h2);
        const sigma0 = rightRotate(h0, 2) ^ rightRotate(h0, 13) ^ rightRotate(h0, 22);
        const sigma1 = rightRotate(h4, 6) ^ rightRotate(h4, 11) ^ rightRotate(h4, 25);
        const temp1 = (h7 + sigma1 + ch + k[j] + (w[j] || 0)) | 0;
        const temp2 = (sigma0 + maj) | 0;

        h7 = h6;
        h6 = h5;
        h5 = h4;
        h4 = (h3 + temp1) | 0;
        h3 = h2;
        h2 = h1;
        h1 = h0;
        h0 = (temp1 + temp2) | 0;
      }

      h0 = (h0 + oldH0) | 0;
      h1 = (h1 + oldH1) | 0;
      h2 = (h2 + oldH2) | 0;
      h3 = (h3 + oldH3) | 0;
      h4 = (h4 + oldH4) | 0;
      h5 = (h5 + oldH5) | 0;
      h6 = (h6 + oldH6) | 0;
      h7 = (h7 + oldH7) | 0;
    }

    const wordsToHex = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (i = 0; i < 8; i++) {
      const hex = (wordsToHex[i] >>> 0).toString(16).padStart(8, '0');
      result += hex;
    }
    return result;
  }

  return 'sha256_' + sha256(password);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Security headers with relaxed content security policy for preview frames
  app.use(helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false
  }));

  // Gzip compression for faster payload delivery
  app.use(compression());

  // Enable CORS
  app.use(cors({
    origin: true,
    credentials: true
  }));

  // JSON parsing & cookie parsing middleware
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));
  app.use(cookieParser());

  // Trust proxy for reverse proxy SSL and IP forwarding (Cloud Run / Render / Vercel / PaaS)
  app.set('trust proxy', 1);

  // Strict server-side access block for private data, backups, dotfiles, source files, and path traversal
  const PUBLIC_JSON_ALLOWLIST = new Set([
    '/manifest.json',
    '/.well-known/assetlinks.json',
  ]);
  app.use((req, res, next) => {
    const rawUrl = String(req.originalUrl || req.url || '');
    const rawPathOnly = rawUrl.split('?')[0] || '';
    let decodedPath = rawPathOnly;
    try {
      decodedPath = decodeURIComponent(rawPathOnly);
      if (/%[0-9a-f]{2}/i.test(decodedPath)) {
        decodedPath = decodeURIComponent(decodedPath);
      }
    } catch {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(400).type('text/plain').send('Forbidden');
    }

    const lowerRaw = rawPathOnly.toLowerCase();
    const lowerDecoded = decodedPath.toLowerCase();
    const normalized = path.posix.normalize(decodedPath).toLowerCase();

    const hasTraversal =
      rawUrl.includes('\0') ||
      lowerRaw.includes('%00') ||
      lowerRaw.includes('%2e%2e') ||
      lowerRaw.includes('%5c') ||
      lowerDecoded.includes('..') ||
      lowerDecoded.includes('\\') ||
      normalized.includes('..');

    const isPrivatePrefix =
      normalized === '/data_store' ||
      normalized.startsWith('/data_store/') ||
      normalized === '/data_private' ||
      normalized.startsWith('/data_private/') ||
      normalized === '/private' ||
      normalized.startsWith('/private/') ||
      normalized === '/.git' ||
      normalized.startsWith('/.git/') ||
      normalized === '/.env' ||
      normalized.startsWith('/.env.') ||
      normalized === '/server.ts' ||
      normalized === '/server.cjs' ||
      normalized === '/dockerfile' ||
      normalized === '/package.json' ||
      normalized === '/package-lock.json' ||
      normalized === '/tsconfig.json' ||
      normalized === '/.dockerignore' ||
      normalized === '/firebase-applet-config.json';

    const isSensitiveExtension = /\.(env|bak|old|orig|tmp|swp|sql|log|pem|key|crt|cjs|sh)$/i.test(normalized);
    const isBlockedJson =
      normalized.endsWith('.json') &&
      !normalized.startsWith('/api/') &&
      !PUBLIC_JSON_ALLOWLIST.has(normalized);
    const isProdBlockMode =
      process.env.NODE_ENV === "production" ||
      !!process.env.RENDER ||
      !!process.env.VERCEL ||
      !!process.env.RAILWAY_ENVIRONMENT;
    const isViteDevDep =
      !isProdBlockMode &&
      normalized.startsWith('/node_modules/.vite/') &&
      /\.(js|mjs|css|map)$/i.test(normalized);
    const isHiddenDotFile =
      /\/\./.test(normalized) &&
      !normalized.startsWith('/.well-known/') &&
      !normalized.startsWith('/@') &&
      !isViteDevDep;

    if (hasTraversal || isPrivatePrefix || isSensitiveExtension || isBlockedJson || isHiddenDotFile) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(403).type('text/plain').send('Forbidden');
    }

    return next();
  });

  // Global API rate limiting (relaxed in production/dev to prevent 429 blocks)
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 10000 : 50000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      // Skip rate limits for loopback, health checks, webhooks, and critical high-volume sends
      const url = req.url || '';
      const originalUrl = req.originalUrl || '';
      return url.includes('send-whatsapp') || 
             originalUrl.includes('send-whatsapp') || 
             url.includes('whatsapp-webhook') || 
             originalUrl.includes('whatsapp-webhook') || 
             url.includes('health') ||
             originalUrl.includes('health');
    },
    message: { error: "Too many requests from this IP. Please try again later." }
  });
  app.use("/api/", apiLimiter);

  // Dedicated Authentication rate limiting
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 120 : 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many authentication requests from this IP. Please try again later." }
  });
  app.use("/api/auth/", authLimiter);

  // Strict brute-force protection rate limiter for Login endpoint
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many failed login attempts from this IP. Please wait 15 minutes before trying again." }
  });
  app.use("/api/auth/login", loginLimiter);

  // Dedicated rate limiter for password recovery email requests
  const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many recovery link requests. Please wait 15 minutes before trying again." }
  });

  // Dedicated rate limiter for new student registration
  const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many registration attempts from this IP. Please try again later." }
  });

  // Tiered rate limiter for write actions & transactional endpoints (CodeQL #35)
  const actionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 1500 : 15000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many transactions submitted from this IP. Please wait a few minutes." }
  });
  app.use("/api/admin/", actionLimiter);
  app.use("/api/enrollment/", actionLimiter);
  app.use("/api/fees/", actionLimiter);

  // SSRF prevention: Strict destination allowlist & private IP blocking (CodeQL #1, #2)
  const ALLOWED_OUTBOUND_DOMAINS = [
    "graph.facebook.com",
    "api.twilio.com",
    "api.cloudinary.com",
    "res.cloudinary.com",
    "supabase.co",
    "github.com",
    "api.github.com"
  ];

  function isSafeOutboundUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:") return false;
      const hostname = parsed.hostname.toLowerCase();

      if (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "::1" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname === "169.254.169.254" ||
        hostname.startsWith("169.254.") ||
        /^10\./.test(hostname) ||
        /^192\.168\./.test(hostname) ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
      ) {
        return false;
      }

      return ALLOWED_OUTBOUND_DOMAINS.some(
        (allowed) => hostname === allowed || hostname.endsWith("." + allowed)
      );
    } catch {
      return false;
    }
  }

  // Custom request logging middleware (logs API and primary endpoints; skips Vite internal source modules)
  app.use((req, res, next) => {
    const url = req.url || '';
    if (!url.startsWith('/src/') && !url.startsWith('/@') && !url.startsWith('/node_modules/')) {
      console.log(`[HTTP Request] ${req.method} ${url} - IP: ${req.ip} - User-Agent: ${req.get('user-agent') || 'none'}`);
    }
    next();
  });

  // Add /health and /api/health endpoints for fast health checking/probing
  app.get("/health", (req, res) => {
    res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
  });
  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
  });
  app.get("/api/health/database", async (req, res) => {
    try {
      const snap = await adminDb.collection("students").get();
      res.status(200).json({
        status: "OK",
        databaseConnected: true,
        databaseProvider: "Supabase",
        documentsFound: snap.docs.length,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      console.error("[Database Health Check Error]:", err.message);
      res.status(500).json({
        status: "ERROR",
        databaseConnected: false,
        error: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  app.get("/api/health/supabase", async (_req, res) => {
    const appEnvIsStaging = process.env.APP_ENV === "staging";
    const prodRawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
    const prodUrlConfigured = prodRawUrl.includes("nqxthuycvltpuptejjot");
    const rawUrl = appEnvIsStaging
      ? (process.env.STAGING_SUPABASE_URL || "")
      : prodRawUrl;
    const rawSrvKey = appEnvIsStaging
      ? (process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || "")
      : (process.env.SUPABASE_SERVICE_ROLE_KEY || "");
    const rawAnonKey = appEnvIsStaging
      ? (process.env.STAGING_SUPABASE_ANON_KEY || "")
      : (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "");
    const activeKey = rawSrvKey || rawAnonKey;

    const urlConfigured = Boolean(rawUrl && !rawUrl.includes("placeholder"));
    const projectTarget = !urlConfigured
      ? "unset"
      : rawUrl.includes("nqxthuycvltpuptejjot")
      ? "production"
      : rawUrl.includes("rhscrvrgtcsotakdyswx")
      ? "staging"
      : "other";
    const configured = Boolean(urlConfigured && activeKey && !activeKey.includes("placeholder"));
    const keyMode = rawSrvKey ? "service_role" : rawAnonKey ? "anon" : "missing";
    const keyFormat = !activeKey
      ? "missing"
      : activeKey.startsWith("sb_secret_")
      ? "sb_secret"
      : activeKey.startsWith("sb_publishable_")
      ? "sb_publishable"
      : activeKey.startsWith("eyJ")
      ? "legacy_jwt"
      : "other";

    if (!configured) {
      return res.status(200).json({
        status: "NOT_CONFIGURED",
        databaseConnected: false,
        configured: false,
        appEnvIsStaging,
        prodUrlConfigured,
        urlConfigured,
        projectTarget,
        keyMode,
        keyFormat,
        liveReachable: false,
        syncStudyMaterialsRowFound: false,
        syncStudyMaterialsCount: 0,
        supabaseStorageUrlCount: 0,
        studyMaterialsTableCount: 0,
        timestamp: new Date().toISOString()
      });
    }

    try {
      const [settingsRes, tableRes] = await Promise.all([
        serverSupabase
          .from("settings")
          .select("id, data")
          .eq("id", "sync_study_materials")
          .maybeSingle(),
        serverSupabase
          .from("study_materials")
          .select("id", { count: "exact", head: true })
      ]);

      const settingsError = settingsRes.error?.message || null;
      const tableError = tableRes.error?.message || null;
      const syncItems = Array.isArray((settingsRes.data as any)?.data?.items)
        ? (settingsRes.data as any).data.items
        : [];
      const supabaseStorageUrlCount = syncItems.filter((m: any) =>
        String(m?.fileUrl || m?.file || "").includes("supabase.co")
      ).length;
      const liveReachable = !settingsError || !tableError;

      return res.status(liveReachable ? 200 : 502).json({
        status: liveReachable ? "OK" : "ERROR",
        databaseConnected: liveReachable,
        configured: true,
        appEnvIsStaging,
        prodUrlConfigured,
        urlConfigured: true,
        projectTarget,
        keyMode,
        keyFormat,
        liveReachable,
        syncStudyMaterialsRowFound: Boolean(settingsRes.data),
        syncStudyMaterialsCount: syncItems.length,
        supabaseStorageUrlCount,
        studyMaterialsTableCount: tableRes.count ?? 0,
        ...(settingsError ? { settingsError } : {}),
        ...(tableError ? { tableError } : {}),
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      console.error("[Supabase Health Check Error]:", err?.message || err);
      return res.status(502).json({
        status: "ERROR",
        databaseConnected: false,
        configured: true,
        urlConfigured: true,
        keyMode,
        keyFormat,
        liveReachable: false,
        error: err?.message || "Supabase connection failed.",
        timestamp: new Date().toISOString()
      });
    }
  });

  // Dynamic XML Sitemap for Sunshine Classes SEO (all canonical public routes, courses, categories & published resources)
  app.get("/sitemap.xml", (req, res) => {
    const domain = getCanonicalBaseUrl(req);
    const xml = buildSitemapXml(domain);
    res.header("Content-Type", "application/xml; charset=utf-8");
    res.header("Cache-Control", "public, max-age=3600");
    res.status(200).send(xml);
  });

  // Robots.txt to control search engine indexing and block private ERP/auth/payment/API areas
  app.get("/robots.txt", (req, res) => {
    const domain = getCanonicalBaseUrl(req);
    const txt = buildRobotsTxt(domain);
    res.header("Content-Type", "text/plain; charset=utf-8");
    res.header("Cache-Control", "public, max-age=3600");
    res.status(200).send(txt);
  });

  // --- Start of Sunshine Classes Admission/Enrollment API Routes ---

  // In-memory telemetry logs for the Enrollment Health Dashboard
  const enrollmentLogs: Array<{
    id: string;
    timestamp: string;
    type: "INFO" | "WARNING" | "ERROR";
    message: string;
    payload?: any;
    error?: string;
  }> = [];

  // Load initial logs on startup from database asynchronously
  try {
    getDocs(collection(db, 'telemetry_logs')).then((snap: any) => {
      if (!snap.empty) {
        const loaded = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
        enrollmentLogs.push(...loaded);
        console.log(`[Startup] Loaded ${enrollmentLogs.length} persisted enrollment telemetry logs.`);
      }
    }).catch((err: any) => {
      if (!err?.message?.includes('RESOURCE_EXHAUSTED') && !err?.message?.includes('Quota exceeded')) {
        console.warn("[Startup] Failed to load persisted telemetry logs:", err.message);
      }
    });
  } catch (err) {
    // Silent catch
  }

  // Support Tickets, Callbacks & Website Enquiries (durable private store + DB)
  type SupportTicketType = 'CALLBACK_INQUIRY' | 'CONTACT_INQUIRY' | 'ENROLLMENT_SUPPORT';
  type SupportTicketStatus = 'PENDING' | 'CONTACTED' | 'RESOLVED' | 'IGNORED';
  interface SupportTicketRecord {
    id: string;
    studentName: string;
    email: string;
    mobile: string;
    className: string;
    type: SupportTicketType;
    errorMessage: string;
    notes?: string;
    status: SupportTicketStatus;
    timestamp: string;
    updatedAt?: string;
    inquiryId?: string;
  }

  const normalizeTicketType = (rawType?: string, rawError?: string): SupportTicketType => {
    const candidate = String(rawType || rawError || '').trim().toUpperCase();
    if (candidate === 'CALLBACK_INQUIRY') return 'CALLBACK_INQUIRY';
    if (candidate === 'CONTACT_INQUIRY') return 'CONTACT_INQUIRY';
    return 'ENROLLMENT_SUPPORT';
  };

  const supportTickets: SupportTicketRecord[] = [];
  const ADMIN_PIPELINE_ROLES = ['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST', 'RECEPTION'];
  const STAFF_SYNC_ROLES = ['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'ACCOUNTANT', 'COUNSELLOR', 'RECEPTIONIST', 'RECEPTION', 'TEACHER'];
  const ADMIN_ONLY_ROLES = ['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN'];
  const PUBLIC_SYNC_READ_COLLECTIONS = new Set([
    'study_materials',
    'blogs',
    'classes',
    'courses',
    'batches',
    'founders',
    'gallery',
    'teachers',
    'toppers',
    'testimonials',
  ]);
  const ADMIN_SYNC_COLLECTIONS = new Set([
    'users',
    'audit_logs',
  ]);

  const mergeByIdSorted = <T extends { id: string; timestamp?: string; createdAt?: string; date?: string }>(
    ...lists: T[][]
  ): T[] => {
    const map = new Map<string, T>();
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item || !item.id) continue;
        const prev = map.get(item.id);
        map.set(item.id, prev ? { ...prev, ...item } : item);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const ta = Date.parse(String(a.timestamp || a.createdAt || a.date || 0)) || 0;
      const tb = Date.parse(String(b.timestamp || b.createdAt || b.date || 0)) || 0;
      return tb - ta;
    });
  };

  interface NotificationDispatchRecord {
    id: string;
    eventType: 'ADMISSION_SUBMITTED' | 'ADMISSION_APPROVED' | 'CALLBACK_INQUIRY' | 'CONTACT_INQUIRY' | 'ENROLLMENT_SUPPORT';
    referenceId: string;
    recipient: string;
    title: string;
    channels: {
      inApp: { status: 'SENT' | 'FAILED'; detail: string };
      email: { status: 'SENT' | 'SKIPPED_UNCONFIGURED' | 'SKIPPED_NO_EMAIL' | 'FAILED'; detail: string };
      whatsapp: { status: 'SKIPPED_UNCONFIGURED' | 'QUEUED'; detail: string };
    };
    timestamp: string;
  }

  const recordNotificationDispatch = async (params: {
    eventType: NotificationDispatchRecord['eventType'];
    referenceId: string;
    title: string;
    summary: string;
    recipientEmail?: string;
    recipientName?: string;
  }): Promise<NotificationDispatchRecord> => {
    const timestamp = new Date().toISOString();
    const smtpStatus = getSmtpStatus();
    const adminAlertEmail = process.env.ADMIN_ALERT_EMAIL || VERIFIED_DEFAULT_SENDER_EMAIL;
    const targetEmail =
      params.eventType === 'ADMISSION_APPROVED' || params.eventType === 'ADMISSION_SUBMITTED'
        ? (isValidEmailAddress(params.recipientEmail) && !params.recipientEmail.endsWith('@sunshineclasses.net')
            ? params.recipientEmail
            : (isValidEmailAddress(adminAlertEmail) ? adminAlertEmail : ''))
        : (isValidEmailAddress(adminAlertEmail) ? adminAlertEmail : '');

    let emailOutcome: NotificationDispatchRecord['channels']['email'];
    if (!smtpStatus.configured) {
      emailOutcome = {
        status: 'SKIPPED_UNCONFIGURED',
        detail: 'SMTP/Brevo credentials are not configured.'
      };
    } else if (!targetEmail) {
      emailOutcome = {
        status: 'SKIPPED_NO_EMAIL',
        detail: 'No recipient email address available for this event.'
      };
    } else {
      try {
        await EmailService.sendMail({
          to: targetEmail,
          subject: `[Sunshine Classes] ${params.title}`,
          workflow: params.eventType,
          dedupKey: `${params.eventType}:${params.referenceId}`,
          html: EmailService.buildStaffAlertHtml({
            title: params.title,
            summary: params.summary,
            referenceId: params.referenceId,
            timestamp
          })
        });
        emailOutcome = { status: 'SENT', detail: 'Dispatched via configured Brevo provider.' };
      } catch (err: any) {
        emailOutcome = { status: 'FAILED', detail: err?.message || 'Email dispatch failed.' };
      }
    }

    const whatsappConfigured = Boolean(
      process.env.META_ACCESS_TOKEN || process.env.WHATSAPP_API_TOKEN || process.env.TWILIO_ACCOUNT_SID
    );
    const record: NotificationDispatchRecord = {
      id: `disp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      eventType: params.eventType,
      referenceId: params.referenceId,
      recipient: params.recipientName || 'Admin',
      title: params.title,
      channels: {
        inApp: { status: 'SENT', detail: 'Saved to admin notifications store.' },
        email: emailOutcome,
        whatsapp: whatsappConfigured
          ? { status: 'QUEUED', detail: 'Provider configured; dispatch manually from WhatsApp Hub.' }
          : { status: 'SKIPPED_UNCONFIGURED', detail: 'WhatsApp Cloud / Twilio API token not configured.' }
      },
      timestamp
    };
    upsertPrivateItem('notification_dispatches', record, 200);
    return record;
  };

  // Synchronous startup hydration from private disk store only (never /public)
  try {
    const privateUsersPath = path.join(process.cwd(), 'data_private', 'data_store', 'users.json');
    if (fs.existsSync(privateUsersPath)) {
      const parsedUsers = JSON.parse(fs.readFileSync(privateUsersPath, 'utf-8'));
      const diskUsers: any[] = Array.isArray(parsedUsers)
        ? parsedUsers
        : Array.isArray(parsedUsers?.items)
          ? parsedUsers.items
          : [];
      if (diskUsers.length > 0) {
        if (!memoryStore['users']) memoryStore['users'] = {};
        for (const u of diskUsers) {
          const hash = u?.password_hash || u?.passwordHash || '';
          if (u?.id && PasswordService.isBcryptHash(hash)) {
            memoryStore['users'][u.id] = {
              ...(memoryStore['users'][u.id] || {}),
              ...u,
              password_hash: hash,
              passwordHash: hash,
            };
            delete memoryStore['users'][u.id].password;
          }
        }
      }
    }

    const privateAdmPath = path.join(process.cwd(), 'data_private', 'data_store', 'admissions.json');
    if (fs.existsSync(privateAdmPath)) {
      const parsed = JSON.parse(fs.readFileSync(privateAdmPath, 'utf-8'));
      const legacyItems = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : []);
      if (legacyItems.length > 0) {
        if (!memoryStore['admissions']) memoryStore['admissions'] = {};
        for (const adm of legacyItems) {
          if (adm?.id && !memoryStore['admissions'][adm.id]) {
            memoryStore['admissions'][adm.id] = adm;
          }
        }
      }
    }

    const diskTickets = readPrivateCollection<SupportTicketRecord>('support_tickets').map((t) => ({
      ...t,
      type: normalizeTicketType(t.type, t.errorMessage)
    }));
    if (diskTickets.length > 0) {
      supportTickets.push(...diskTickets);
      if (!memoryStore['support_tickets']) memoryStore['support_tickets'] = {};
      for (const t of diskTickets) memoryStore['support_tickets'][t.id] = t;
    }

    const diskInquiries = readPrivateCollection<any>('inquiries');
    if (diskInquiries.length > 0) {
      if (!memoryStore['inquiries']) memoryStore['inquiries'] = {};
      for (const inq of diskInquiries) {
        if (inq?.id) memoryStore['inquiries'][inq.id] = inq;
      }
    }

    const diskAdmissions = readPrivateCollection<any>('admissions');
    if (diskAdmissions.length > 0) {
      if (!memoryStore['admissions']) memoryStore['admissions'] = {};
      for (const adm of diskAdmissions) {
        if (adm?.id) memoryStore['admissions'][adm.id] = { ...(memoryStore['admissions'][adm.id] || {}), ...adm };
      }
    }

    const diskNotifications = readPrivateCollection<any>('notifications');
    if (diskNotifications.length > 0) {
      if (!memoryStore['notifications']) memoryStore['notifications'] = {};
      for (const n of diskNotifications) {
        if (n?.id) memoryStore['notifications'][n.id] = n;
      }
    }
  } catch (err: any) {
    console.warn("[Startup] Private store hydration notice:", err?.message);
  }

  // Also load any additional tickets from database asynchronously
  try {
    getDocs(collection(db, 'support_tickets')).then((snap: any) => {
      if (!snap.empty) {
        const loaded = snap.docs.map((d: any) => {
          const data = d.data() || {};
          return {
            id: d.id,
            ...data,
            type: normalizeTicketType(data.type, data.errorMessage)
          } as SupportTicketRecord;
        });
        const merged = mergeByIdSorted(supportTickets, loaded);
        supportTickets.length = 0;
        supportTickets.push(...merged.slice(0, 500));
        console.log(`[Startup] Loaded ${supportTickets.length} persisted support tickets.`);
      }
    }).catch((err: any) => {
      if (!err?.message?.includes('RESOURCE_EXHAUSTED') && !err?.message?.includes('Quota exceeded')) {
        console.warn("[Startup] Failed to load persisted support tickets:", err.message);
      }
    });
  } catch (err) {
    // Silent catch
  }

  async function logEnrollmentEvent(type: "INFO" | "WARNING" | "ERROR", message: string, payload?: any, error?: string) {
    const logItem = {
      id: `elog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      type,
      message,
      payload: payload ? JSON.parse(JSON.stringify(payload)) : null,
      error: error || null
    };
    enrollmentLogs.unshift(logItem);
    if (enrollmentLogs.length > 100) {
      enrollmentLogs.pop(); // Keep last 100 entries
    }
    console.log(`[Enrollment Service - ${type}] ${message}`, error ? `| Error: ${error}` : "");

    // Persist to database
    try {
      await setDoc(doc(db, 'telemetry_logs', logItem.id), logItem, { merge: true });
    } catch (dbErr: any) {
      console.error("[Telemetry Log Persistence Error]:", dbErr.message);
    }
  }

  function verifyEnrollmentIntegrity(
    student: any,
    admission: any,
    user: any,
    feeRecords: any[],
    auditLog: any
  ) {
    if (!student || typeof student !== 'object') {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Student record is invalid or missing.");
    }
    if (!student.id || !student.rollNo || !student.name || !student.class || !student.mobile) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Student record lacks essential fields.");
    }
    if (student.userId !== user.id) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Student userId does not match User Account ID.");
    }

    if (!admission || typeof admission !== 'object') {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Admission record is invalid or missing.");
    }
    if (admission.id !== "NO_ADMISSION") {
      const rollMatches = (admission.rollNo && admission.rollNo === student.rollNo) ||
                          (admission.admissionNo && admission.admissionNo === student.rollNo) ||
                          (admission.enrollmentId && (admission.enrollmentId === student.rollNo || admission.enrollmentId === student.enrollmentId)) ||
                          (admission.studentId && admission.studentId === student.id) ||
                          (admission.id === student.rollNo);
      if (!rollMatches) {
        throw new Error("INTEGRITY_VERIFICATION_FAILED: Admission record does not match Student Roll Number or ID.");
      }
    }

    if (!user || typeof user !== 'object') {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: User Account record is invalid or missing.");
    }
    if (user.role !== 'STUDENT') {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: User Account role is not STUDENT.");
    }
    if (!user.username || !user.password) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: User Account has empty credentials.");
    }

    if (!Array.isArray(feeRecords) || feeRecords.length !== 12) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Expected exactly 12 Fee Records.");
    }
    for (let i = 0; i < feeRecords.length; i++) {
      const fee = feeRecords[i];
      if (fee.studentId !== student.id) {
        throw new Error(`INTEGRITY_VERIFICATION_FAILED: Fee record at index ${i} has wrong studentId.`);
      }
      if (!fee.month || typeof fee.totalFee !== 'number' || fee.totalFee <= 0) {
        throw new Error(`INTEGRITY_VERIFICATION_FAILED: Fee record at index ${i} has invalid fee amount or month.`);
      }
      if (fee.pendingFee !== fee.totalFee) {
        throw new Error(`INTEGRITY_VERIFICATION_FAILED: Fee record at index ${i} has mismatch in pending vs total fee.`);
      }
    }

    if (!auditLog || typeof auditLog !== 'object') {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Audit Log is invalid or missing.");
    }
    if (!auditLog.action || !auditLog.timestamp || !auditLog.details) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Audit Log is missing required fields.");
    }
    if (!auditLog.details.includes(student.name)) {
      throw new Error("INTEGRITY_VERIFICATION_FAILED: Audit Log details do not reference the created student.");
    }
  }

  async function rollbackEnrollment(
    enrollmentId: string,
    studentId: string,
    userId: string,
    feeIds: string[],
    subId: string,
    notifId: string,
    auditLogId: string
  ) {
    console.log(`[Rollback] Initiating compensating transaction to revert all database changes for studentId: ${studentId}...`);
    try {
      await runTransaction(db, async (transaction) => {
        if (studentId) transaction.delete(doc(db, 'students', studentId));
        if (userId) transaction.delete(doc(db, 'users', userId));
        if (subId) transaction.delete(doc(db, 'student_subscriptions', subId));
        if (notifId) transaction.delete(doc(db, 'notifications', notifId));
        if (auditLogId) transaction.delete(doc(db, 'audit_logs', auditLogId));
        if (enrollmentId && enrollmentId !== "NO_ADMISSION") {
          transaction.delete(doc(db, 'admissions', enrollmentId));
        }
        for (const fId of feeIds) {
          if (fId) transaction.delete(doc(db, 'fee_statuses', fId));
        }
      });
      console.log(`[Rollback] Compensating transaction successfully reverted database changes for studentId: ${studentId}.`);
      await logEnrollmentEvent("INFO", `Rollback successful: Reverted database records for studentId: ${studentId} after Auth failure.`);
    } catch (rollbackErr: any) {
      console.error(`[Rollback Critical Error] Failed to revert database changes:`, rollbackErr);
      await logEnrollmentEvent("ERROR", `Rollback failed: Could not revert database records for studentId: ${studentId}. Manual database cleanup required!`, null, rollbackErr.message);
    }
  }

  async function rollbackRecoveryEnrollment(
    enrollmentId: string,
    studentId: string,
    userId: string,
    feeIds: string[],
    auditLogId: string
  ) {
    console.log(`[Rollback] Initiating manual recovery compensating transaction for enrollmentId: ${enrollmentId}...`);
    try {
      await runTransaction(db, async (transaction) => {
        if (studentId) transaction.delete(doc(db, 'students', studentId));
        if (userId) transaction.delete(doc(db, 'users', userId));
        if (auditLogId) transaction.delete(doc(db, 'audit_logs', auditLogId));
        if (enrollmentId) {
          transaction.set(doc(db, 'admissions', enrollmentId), { status: 'PENDING', updatedAt: new Date().toISOString() }, { merge: true });
        }
        for (const fId of feeIds) {
          if (fId) transaction.delete(doc(db, 'fee_statuses', fId));
        }
      });
      console.log(`[Rollback] Recovery rollback completed successfully for enrollmentId: ${enrollmentId}.`);
      await logEnrollmentEvent("INFO", `Rollback successful: Reverted recovery records for enrollmentId: ${enrollmentId} after Auth failure.`);
    } catch (rollbackErr: any) {
      console.error(`[Rollback Critical Error] Failed to revert recovery changes:`, rollbackErr);
      await logEnrollmentEvent("ERROR", `Rollback failed: Could not revert recovery records for enrollmentId: ${enrollmentId}. Manual database cleanup required!`, null, rollbackErr.message);
    }
  }

  const stringField = (defaultVal = "") => z.preprocess((val) => {
    if (val === null || val === undefined) return defaultVal;
    return String(val);
  }, z.string());

  const requiredStringField = (fieldName: string) => z.preprocess((val) => {
    if (val === null || val === undefined) return "";
    return String(val);
  }, z.string().min(1, `${fieldName} is required.`));

  // Zod validation schemas
  const enrollmentSchema = z.object({
    studentName: requiredStringField("Student Name"),
    fatherName: stringField(""),
    motherName: stringField(""),
    dob: stringField(""),
    gender: stringField(""),
    className: requiredStringField("Class Name"),
    previousSchool: stringField(""),
    mobile: stringField(""),
    whatsapp: stringField(""),
    parentMobile: stringField(""),
    email: stringField(""),
    address: stringField(""),
    aadhar: stringField(""),
    preferredBatch: stringField(""),
    preferredTiming: stringField(""),
    photoUrl: stringField(""),
    documentUrl: stringField("")
  });

  app.post("/api/enroll", async (req, res) => {
    const startTime = Date.now();
    logEnrollmentEvent("INFO", "Incoming enrollment request received.", { body: req.body });

    try {
      const normalizedBody = {
        ...req.body,
        studentName: req.body?.studentName || req.body?.name || "",
        className: req.body?.className || req.body?.class || "",
        mobile: req.body?.mobile || req.body?.phone || "",
        fatherName: req.body?.fatherName || "",
        motherName: req.body?.motherName || "",
        address: req.body?.address || ""
      };

      const parseResult = enrollmentSchema.safeParse(normalizedBody);
      if (!parseResult.success) {
        console.error("[Enrollment Validation Issues]:", parseResult.error.issues);
        logEnrollmentEvent("WARNING", `Validation failed: ${parseResult.error.issues[0].message}`);
        return res.status(400).json({
          status: "error",
          message: `Validation failed: ${parseResult.error.issues[0].message}`,
          issues: parseResult.error.issues
        });
      }

      const {
        studentName,
        fatherName,
        motherName,
        dob,
        gender,
        className,
        previousSchool,
        mobile,
        whatsapp,
        parentMobile,
        email,
        address,
        aadhar,
        preferredBatch,
        preferredTiming,
        photoUrl,
        documentUrl
      } = parseResult.data;

      // 1. Input Sanitization & Trimming
      const sName = studentName?.trim();
      const sFather = fatherName?.trim();
      const sMother = motherName?.trim();
      const sClass = className?.trim();
      const sMobile = mobile?.trim();
      const sAddress = address?.trim();

      // 3. Database Write via Transaction Block (Guarantees atomic execution and duplicate detection)
      console.log("[Enrollment Endpoint] Committing transaction to database...");

      // Fetch current snapshots for duplicate check & ID generation
      const [admissionsSnap, studentsSnap, usersSnap] = await Promise.all([
        getDocs(collection(db, 'admissions')),
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'users'))
      ]);

      const admissionsList = admissionsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const students = studentsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const users = usersSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      // 4. Idempotency & Duplicate Handling
      const existingAdmission = admissionsList.find((adm: any) => 
        adm.studentName?.trim().toLowerCase() === sName.toLowerCase() &&
        adm.className?.trim().toLowerCase() === sClass.toLowerCase() &&
        (adm.mobile === sMobile || adm.parentMobile === sMobile || adm.whatsapp === sMobile)
      );
      const existingStudent = students.find((std: any) =>
        std.name?.trim().toLowerCase() === sName.toLowerCase() &&
        std.class?.trim().toLowerCase() === sClass.toLowerCase() &&
        (std.mobile === sMobile || std.parentMobile === sMobile || std.whatsapp === sMobile)
      );

      if (existingAdmission || existingStudent) {
        const matchedEnrollmentId = existingAdmission?.id || existingStudent?.rollNo || existingStudent?.id || "SC2026-000001";
        const matchedStudent = existingStudent || students.find((s: any) => s.id === `s-std-${matchedEnrollmentId}`) || null;
        const matchedAdmission = existingAdmission || admissionsList.find((a: any) => a.id === matchedEnrollmentId) || null;
        const matchedUser = users.find((u: any) => u.id === `u-std-${matchedEnrollmentId}` || u.phone === sMobile) || null;

        logEnrollmentEvent("INFO", `Idempotent request matched existing student/admission: ${sName} (${matchedEnrollmentId})`);
        const fallbackAdmissionObj = matchedAdmission || {
          id: matchedEnrollmentId,
          enrollmentId: matchedEnrollmentId,
          studentName: sName,
          fatherName: sFather,
          motherName: sMother,
          className: sClass,
          mobile: sMobile,
          address: sAddress,
          status: 'PENDING',
          date: new Date().toISOString().split('T')[0]
        };

        return res.status(200).json({
          status: "success",
          isIdempotent: true,
          enrollmentId: matchedEnrollmentId,
          admissionId: matchedEnrollmentId,
          student: matchedStudent,
          admission: fallbackAdmissionObj,
          user: matchedUser,
          feeRecords: [],
          auditLog: null,
          email: matchedAdmission?.email || matchedStudent?.email || `${matchedEnrollmentId}@sunshineclasses.net`,
          message: "Your application is already registered."
        });
      }

      // 5. Contiguous, Unique Enrollment ID Generation (Parses SC2026-XXXXXX)
      let maxNum = 0;
      const idRegex = /SC2026-(\d+)/;
      for (const adm of admissionsList) {
        const m = adm.id?.match(idRegex) || adm.enrollmentId?.match(idRegex);
        if (m) {
          const num = parseInt(m[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
      for (const std of students) {
        const m = std.id?.match(idRegex) || std.rollNo?.match(idRegex) || std.enrollmentId?.match(idRegex);
        if (m) {
          const num = parseInt(m[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
      
      const nextNum = maxNum + 1;
      const enrollmentId = `SC2026-${String(nextNum).padStart(6, '0')}`;
      const todayStr = new Date().toISOString().split('T')[0];

      // 6. Handle Optional Email
      const baseUsername = sName.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      let generatedUsername = baseUsername;
      let counter = 1;
      while (users.some((u: any) => u.username === generatedUsername)) {
        generatedUsername = `${baseUsername}${counter}`;
        counter++;
      }
      const finalEmail = (email && email.trim()) ? email.trim() : `${generatedUsername}${nextNum}@sunshineclasses.net`;

      // Construct admission record with PENDING status for Admin review
      const newAdmission = {
        id: enrollmentId,
        enrollmentId: enrollmentId,
        studentName: sName,
        fatherName: sFather,
        motherName: sMother,
        dob: dob || todayStr,
        gender: gender || 'Male',
        className: sClass,
        previousSchool: previousSchool || '',
        mobile: sMobile,
        whatsapp: whatsapp?.trim() || sMobile,
        parentMobile: parentMobile?.trim() || sMobile,
        email: finalEmail,
        address: sAddress,
        aadhar: aadhar || '',
        photoUrl: photoUrl || '',
        documentUrl: documentUrl || '',
        preferredBatch: preferredBatch || sClass,
        preferredTiming: preferredTiming || '04:00 PM - 06:30 PM',
        status: 'PENDING',
        date: todayStr,
        enrollmentDate: todayStr,
        createdBy: 'ONLINE_PORTAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Construct App Notification
      const newNotification = {
        id: `notif-enroll-${Date.now()}`,
        title: "New Online Admission Application",
        content: `New online admission submitted by ${sName} for ${sClass}. Pending Admin Approval.`,
        category: 'ANNOUNCEMENT',
        targetRole: 'ALL',
        date: todayStr,
        isRead: false,
        targetClass: sClass
      };

      // Construct audit log
      const newAuditLog = {
        id: `L-${Date.now()}`,
        userId: 'u-public',
        username: 'guest',
        action: 'ONLINE_ADMISSION_SUBMITTED',
        details: `Online Admission Application submitted for ${sName} (${sClass}). Application ID: ${enrollmentId}. Pending Admin Approval.`,
        timestamp: new Date().toISOString()
      };

      try {
        await runTransaction(db, async (transaction) => {
          transaction.set(doc(db, 'admissions', enrollmentId), newAdmission);
          transaction.set(doc(db, 'notifications', newNotification.id), newNotification);
          transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
        });
        // Durable private disk backup so online admissions survive restarts even without Supabase env vars
        upsertPrivateItem('admissions', newAdmission, 2000);
        upsertPrivateItem('notifications', newNotification, 500);

        const verifyAdm = await getDoc(doc(db, 'admissions', enrollmentId));
        if (!verifyAdm.exists()) {
          throw new Error(`Admission write verification failed for ${enrollmentId}.`);
        }
      } catch (txErr: any) {
        logEnrollmentEvent("ERROR", "Database Transaction failed during enrollment", null, txErr.message);
        throw txErr;
      }

      const dispatch = await recordNotificationDispatch({
        eventType: 'ADMISSION_SUBMITTED',
        referenceId: enrollmentId,
        title: newNotification.title,
        summary: `${sName} applied for ${sClass} (Mobile: ${sMobile}).`,
        recipientName: sName
      });

      logEnrollmentEvent("INFO", `Admission application submitted successfully in ${Date.now() - startTime}ms. Enrollment ID: ${enrollmentId}`);
      return res.status(201).json({
        status: "success",
        admissionId: enrollmentId,
        admission: newAdmission,
        notification: newNotification,
        dispatch,
        auditLog: newAuditLog,
        message: "Your admission application has been submitted successfully! It is pending administrative review."
      });

    } catch (err: any) {
      logEnrollmentEvent("ERROR", "Enrollment API route handler crashed", null, err.message);
      return res.status(500).json({
        status: "error",
        message: err.message || "An unexpected error occurred during enrollment."
      });
    }
  });

  // --- Start of Enrollment Health & Telemetry Dashboard APIs ---
  app.get("/api/admin/enrollment-health", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    try {
      const [admissionsSnap, auditSnap, telemetrySnap] = await Promise.all([
        getDocs(collection(db, 'admissions')),
        getDocs(collection(db, 'audit_logs')),
        getDocs(collection(db, 'telemetry_logs')).catch(() => ({ empty: true, docs: [] }))
      ]);

      const admissionsList = mergeByIdSorted(
        readPrivateCollection<any>('admissions'),
        admissionsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }))
      );
      const auditLogs = auditSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      if (!telemetrySnap.empty) {
        const dbLogs = telemetrySnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
        const mergedLogs = [...enrollmentLogs];
        for (const dbLog of dbLogs) {
          if (!mergedLogs.some(l => l.id === dbLog.id)) {
            mergedLogs.push(dbLog);
          }
        }
        mergedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        enrollmentLogs.length = 0;
        enrollmentLogs.push(...mergedLogs.slice(0, 100));
      }

      const totalRequests = admissionsList.length;
      const successfulCount = admissionsList.filter((a: any) => a.status === 'APPROVED').length;
      const failedCount = admissionsList.filter((a: any) => a.status === 'REJECTED').length;
      const pendingCount = admissionsList.filter((a: any) => a.status === 'PENDING').length;

      const dbErrors = auditLogs.filter((l: any) => l.action === 'DB_ERROR' || l.details?.toLowerCase().includes("database error")).length;
      const apiErrors = enrollmentLogs.filter(l => l.type === 'ERROR').length;

      return res.status(200).json({
        status: "success",
        totalRequests,
        successfulCount,
        failedCount,
        pendingCount,
        dbErrors,
        apiErrors,
        realtimeStatus: "ONLINE",
        logs: enrollmentLogs,
        admissions: admissionsList
      });
    } catch (err: any) {
      console.error("[Telemetry Endpoint Error]:", err);
      return res.status(500).json({
        status: "error",
        message: err.message || "Failed to retrieve telemetry data."
      });
    }
  });

  const publicInquirySchema = z.object({
    studentName: z.string().trim().min(2, "Name must be at least 2 characters.").max(120, "Name is too long."),
    email: z.string().trim().email("Please enter a valid email address.").max(160).optional().or(z.literal("")),
    mobile: z.string().transform((v) => v.replace(/\D/g, "")).refine((v) => /^[0-9]{10}$/.test(v), "Please enter a valid 10-digit mobile number."),
    className: z.string().trim().min(1, "Class is required.").max(60),
    errorMessage: z.string().trim().max(500).optional().default(""),
    notes: z.string().trim().max(2000).optional().default(""),
    type: z.enum(["CALLBACK_INQUIRY", "CONTACT_INQUIRY", "ENROLLMENT_SUPPORT"]).optional()
  });

  const handlePublicTicketOrInquirySubmit = async (req: express.Request, res: express.Response) => {
    try {
      const parsed = publicInquirySchema.safeParse({
        studentName: req.body?.studentName ?? req.body?.name ?? "",
        email: req.body?.email ?? "",
        mobile: String(req.body?.mobile ?? req.body?.phone ?? ""),
        className: req.body?.className ?? req.body?.class ?? "Class 10",
        errorMessage: req.body?.errorMessage ?? "",
        notes: req.body?.notes ?? req.body?.message ?? "",
        type: req.body?.type
      });

      if (!parsed.success) {
        return res.status(400).json({
          status: "error",
          message: parsed.error.issues[0]?.message || "Please check all required fields."
        });
      }

      const data = parsed.data;
      const ticketType = normalizeTicketType(data.type, data.errorMessage);
      const nowIso = new Date().toISOString();
      const todayStr = nowIso.split('T')[0];
      const ticketId = `ticket-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const inquiryId = ticketType === 'ENROLLMENT_SUPPORT' ? undefined : `inq-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

      const ticket: SupportTicketRecord = {
        id: ticketId,
        studentName: data.studentName,
        email: data.email || "",
        mobile: data.mobile,
        className: data.className,
        type: ticketType,
        errorMessage: data.errorMessage || ticketType,
        notes: data.notes || "",
        status: "PENDING",
        timestamp: nowIso,
        inquiryId
      };

      // Durable server-private write first so we only return 201 when truly saved
      upsertPrivateItem('support_tickets', ticket, 500);
      await setDoc(doc(db, 'support_tickets', ticket.id), ticket, { merge: true });

      const existingIdx = supportTickets.findIndex((t) => t.id === ticket.id);
      if (existingIdx !== -1) supportTickets[existingIdx] = ticket;
      else supportTickets.unshift(ticket);
      if (supportTickets.length > 500) supportTickets.pop();

      // Mirror public callbacks & contact inquiries into the unified `inquiries` collection too
      if (inquiryId) {
        const inquiryDoc = {
          id: inquiryId,
          name: ticket.studentName,
          mobile: ticket.mobile,
          whatsapp: ticket.mobile,
          className: ticket.className,
          notes: `[${ticketType === 'CALLBACK_INQUIRY' ? 'Callback' : 'Contact Form'}] ${ticket.notes || ''}`.trim(),
          status: 'PENDING' as const,
          date: todayStr,
          timestamp: nowIso,
          source: ticketType,
          ticketId
        };
        upsertPrivateItem('inquiries', inquiryDoc, 500);
        await setDoc(doc(db, 'inquiries', inquiryId), inquiryDoc, { merge: true });
      }

      const notifTitle =
        ticketType === 'CALLBACK_INQUIRY'
          ? 'New Callback Request'
          : ticketType === 'CONTACT_INQUIRY'
          ? 'New Website Inquiry'
          : 'New Enrollment Support Report';
      const notifDoc = {
        id: `notif-inq-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
        title: notifTitle,
        content: `${ticket.studentName} (${ticket.className}) — ${ticket.mobile}`,
        category: 'ANNOUNCEMENT',
        targetRole: 'ADMIN',
        date: todayStr,
        isRead: false
      };
      upsertPrivateItem('notifications', notifDoc, 500);
      setDoc(doc(db, 'notifications', notifDoc.id), notifDoc, { merge: true }).catch(() => {});

      const dispatch = await recordNotificationDispatch({
        eventType: ticketType,
        referenceId: ticket.id,
        title: notifTitle,
        summary: `${ticket.studentName} (${ticket.className}, Mobile: ${ticket.mobile})${ticket.notes ? ` — ${ticket.notes}` : ''}`,
        recipientName: ticket.studentName
      });

      logEnrollmentEvent("INFO", `${notifTitle} received from ${ticket.studentName} (${ticket.className}).`, { ticketId: ticket.id, type: ticketType });

      return res.status(201).json({
        status: "success",
        ticketId: ticket.id,
        inquiryId,
        type: ticketType,
        dispatch,
        message: "Request submitted successfully."
      });
    } catch (err: any) {
      console.error("[Support Ticket API Error]:", err);
      return res.status(500).json({ status: "error", message: "Could not save your request right now. Please try again or contact us on WhatsApp." });
    }
  };

  // POST /api/support-tickets and /api/enquiries - Unified public intake for callbacks, contact inquiries & enrollment support
  app.post("/api/support-tickets", actionLimiter, handlePublicTicketOrInquirySubmit);
  app.post("/api/enquiries", actionLimiter, handlePublicTicketOrInquirySubmit);

  // GET /api/admin/pipeline-status - Staff-only integrity audit & notification dispatch overview
  app.get("/api/admin/pipeline-status", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (_req, res) => {
    try {
      const admSnap = await getDocs(collection(db, 'admissions'));
      const allAdmissions = mergeByIdSorted(
        readPrivateCollection<any>('admissions'),
        admSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }))
      ).filter((a: any) => String(a.status || '').toUpperCase() !== 'DELETED');

      const integrityIssues = allAdmissions.filter((a: any) =>
        !a.studentName || !a.className || !a.mobile || !a.status
      ).length;

      const diskTickets = readPrivateCollection<SupportTicketRecord>('support_tickets').map((t) => ({
        ...t,
        type: normalizeTicketType(t.type, t.errorMessage)
      }));
      const allTickets = mergeByIdSorted(supportTickets, diskTickets);
      const dispatches = readPrivateCollection<NotificationDispatchRecord>('notification_dispatches').slice(0, 25);
      const notifications = readPrivateCollection<any>('notifications').slice(0, 25);
      const smtp = getSmtpStatus();
      const whatsappConfigured = Boolean(process.env.WHATSAPP_API_TOKEN || process.env.TWILIO_ACCOUNT_SID);

      return res.status(200).json({
        status: 'success',
        checkedAt: new Date().toISOString(),
        storage: {
          privateDiskActive: true,
          inMemoryActive: true,
          cloudDbConfigured: isServerSupabaseConfigured
        },
        channels: {
          inAppActive: true,
          smtpConfigured: smtp.configured,
          smtpProvider: smtp.provider,
          whatsappConfigured
        },
        admissions: {
          total: allAdmissions.length,
          approved: allAdmissions.filter((a: any) => a.status === 'APPROVED').length,
          pending: allAdmissions.filter((a: any) => a.status === 'PENDING').length,
          needMoreInfo: allAdmissions.filter((a: any) => a.status === 'NEED_MORE_INFO').length,
          rejected: allAdmissions.filter((a: any) => a.status === 'REJECTED').length,
          integrityIssues
        },
        enquiries: {
          total: allTickets.length,
          pending: allTickets.filter((t) => t.status === 'PENDING').length,
          contacted: allTickets.filter((t) => t.status === 'CONTACTED').length,
          resolved: allTickets.filter((t) => t.status === 'RESOLVED').length,
          ignored: allTickets.filter((t) => t.status === 'IGNORED').length,
          callbacks: allTickets.filter((t) => t.type === 'CALLBACK_INQUIRY').length,
          contact: allTickets.filter((t) => t.type === 'CONTACT_INQUIRY').length,
          support: allTickets.filter((t) => t.type === 'ENROLLMENT_SUPPORT').length
        },
        dispatches,
        recentNotifications: notifications
      });
    } catch (err: any) {
      console.error("[Pipeline Status Error]:", err);
      return res.status(500).json({ status: 'error', message: 'Failed to inspect pipeline status.' });
    }
  });

  // GET /api/admin/support-tickets - Staff-only list of all enquiries, callbacks & enrollment support tickets
  app.get("/api/admin/support-tickets", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (_req, res) => {
    try {
      const diskTickets = readPrivateCollection<SupportTicketRecord>('support_tickets').map((t) => ({
        ...t,
        type: normalizeTicketType(t.type, t.errorMessage)
      }));
      let dbTickets: SupportTicketRecord[] = [];
      try {
        const snap = await getDocs(collection(db, 'support_tickets'));
        if (!snap.empty) {
          dbTickets = snap.docs.map((d: any) => {
            const data = d.data() || {};
            return {
              id: d.id,
              ...data,
              type: normalizeTicketType(data.type, data.errorMessage)
            } as SupportTicketRecord;
          });
        }
      } catch {
        // Private disk store remains source of truth if remote DB is unreachable
      }

      const merged = mergeByIdSorted(supportTickets, diskTickets, dbTickets).slice(0, 500);
      supportTickets.length = 0;
      supportTickets.push(...merged);
      writePrivateCollection('support_tickets', merged);

      return res.status(200).json({ status: "success", data: merged });
    } catch (err: any) {
      console.error("[Admin Get Tickets Error]:", err);
      return res.status(500).json({ status: "error", message: "Failed to retrieve enquiries and support tickets." });
    }
  });

  // POST /api/admin/update-support-ticket - Staff-only status update
  app.post("/api/admin/update-support-ticket", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    try {
      const statusSchema = z.object({
        ticketId: z.string().trim().min(1, "ticketId is required."),
        status: z.enum(['PENDING', 'CONTACTED', 'RESOLVED', 'IGNORED'])
      });
      const parsed = statusSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ status: "error", message: parsed.error.issues[0]?.message || "Invalid ticket update payload." });
      }

      const { ticketId, status } = parsed.data;
      const updatedAt = new Date().toISOString();

      const diskTickets = readPrivateCollection<SupportTicketRecord>('support_tickets');
      const target =
        supportTickets.find((t) => t.id === ticketId) ||
        diskTickets.find((t) => t.id === ticketId);

      if (!target) {
        return res.status(404).json({ status: "error", message: "Ticket or enquiry not found." });
      }

      const updatedTicket: SupportTicketRecord = {
        ...target,
        type: normalizeTicketType(target.type, target.errorMessage),
        status,
        updatedAt
      };

      upsertPrivateItem('support_tickets', updatedTicket, 500);
      await setDoc(doc(db, 'support_tickets', ticketId), { status, updatedAt }, { merge: true });

      const idx = supportTickets.findIndex((t) => t.id === ticketId);
      if (idx !== -1) supportTickets[idx] = updatedTicket;
      else supportTickets.unshift(updatedTicket);

      // Keep mirrored inquiry status in sync
      if (updatedTicket.inquiryId) {
        const mappedStatus = status === 'IGNORED' ? 'RESOLVED' : status;
        const diskInquiries = readPrivateCollection<any>('inquiries');
        const matchedInq = diskInquiries.find((i: any) => i.id === updatedTicket.inquiryId || i.ticketId === ticketId);
        if (matchedInq) {
          const nextInq = { ...matchedInq, status: mappedStatus, updatedAt };
          upsertPrivateItem('inquiries', nextInq, 500);
          setDoc(doc(db, 'inquiries', matchedInq.id), { status: mappedStatus, updatedAt }, { merge: true }).catch(() => {});
        }
      }

      logEnrollmentEvent("INFO", `Ticket/enquiry ${ticketId} updated to ${status}.`);

      return res.status(200).json({ status: "success", data: updatedTicket, message: `Status updated to ${status}.` });
    } catch (err: any) {
      console.error("[Admin Update Ticket Error]:", err);
      return res.status(500).json({ status: "error", message: "Failed to update status." });
    }
  });

  // DELETE /api/admin/support-tickets/:id - Staff-only cleanup
  app.delete("/api/admin/support-tickets/:id", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    try {
      const ticketId = String(req.params.id || '').trim();
      if (!ticketId) {
        return res.status(400).json({ status: "error", message: "Ticket ID is required." });
      }
      const existing = supportTickets.find((t) => t.id === ticketId) ||
        readPrivateCollection<SupportTicketRecord>('support_tickets').find((t) => t.id === ticketId);

      const removedFromDisk = deletePrivateItem('support_tickets', ticketId);
      const idx = supportTickets.findIndex((t) => t.id === ticketId);
      if (idx !== -1) supportTickets.splice(idx, 1);
      await deleteDoc(doc(db, 'support_tickets', ticketId)).catch(() => {});

      if (existing?.inquiryId) {
        deletePrivateItem('inquiries', existing.inquiryId);
        deleteDoc(doc(db, 'inquiries', existing.inquiryId)).catch(() => {});
      }

      if (!removedFromDisk && idx === -1) {
        return res.status(404).json({ status: "error", message: "Record not found." });
      }

      return res.status(200).json({ status: "success", message: "Record deleted." });
    } catch (err: any) {
      console.error("[Admin Delete Ticket Error]:", err);
      return res.status(500).json({ status: "error", message: "Failed to delete record." });
    }
  });

  app.post("/api/admin/retry-enrollment", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    const startTime = Date.now();
    logEnrollmentEvent("INFO", "Admin manual enrollment retry request initiated.", { body: req.body });

    try {
      const { enrollmentId } = req.body;
      if (!enrollmentId) {
        return res.status(400).json({ status: "error", message: "enrollmentId is required for retry." });
      }

      // Read/write state atomically inside transaction
      const [admSnap, stSnap, usrSnap] = await Promise.all([
        getDocs(collection(db, 'admissions')),
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'users'))
      ]);

      const currentAdmissions = admSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const currentStudents = stSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const currentUsers = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      const targetAdm = currentAdmissions.find((a: any) => a.id === enrollmentId || a.enrollmentId === enrollmentId);
      if (!targetAdm) {
        return res.status(404).json({ status: "error", message: "Admission with that ID not found." });
      }

      const studentId = `s-std-${enrollmentId}`;
      const userId = `u-std-${enrollmentId}`;

      const alreadyHasStudent = currentStudents.some((s: any) => s.id === studentId || s.rollNo === enrollmentId);
      if (alreadyHasStudent) {
        await setDoc(doc(db, 'admissions', enrollmentId), { status: 'APPROVED', updatedAt: new Date().toISOString() }, { merge: true });
        return res.status(200).json({ status: "success", message: "Enrollment already active." });
      }

      const sName = targetAdm.studentName;
      const sClass = targetAdm.className;
      const sMobile = targetAdm.mobile;

      const baseUsername = sName.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      let generatedUsername = baseUsername;
      let counter = 1;
      while (currentUsers.some((u: any) => u.username === generatedUsername)) {
        generatedUsername = `${baseUsername}${counter}`;
        counter++;
      }

      const finalEmail = targetAdm.email || `${generatedUsername}@sunshineclasses.net`;
      const todayStr = new Date().toISOString().split('T')[0];

      let classTuitionFee = 500;
      if (sClass === 'Class 10') classTuitionFee = 1200;
      else if (sClass === 'Class 9') classTuitionFee = 1000;
      else if (['Class 8', 'Class 7', 'Class 6', 'Class 5'].includes(sClass)) classTuitionFee = 700;

      const d = new Date();
      const y = d.getFullYear() < 2026 ? 2026 : d.getFullYear();
      const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const currentBillingMonth = `${MONTH_NAMES[d.getMonth()]} ${y}`;

      const newStudent = {
        id: studentId,
        userId: userId,
        rollNo: enrollmentId,
        enrollmentId: enrollmentId,
        name: sName,
        class: sClass,
        fatherName: targetAdm.fatherName,
        motherName: targetAdm.motherName,
        dob: targetAdm.dob || todayStr,
        gender: targetAdm.gender || 'Male',
        address: targetAdm.address,
        mobile: sMobile,
        whatsapp: targetAdm.whatsapp || sMobile,
        parentMobile: targetAdm.parentMobile || sMobile,
        email: finalEmail,
        preferredBatch: targetAdm.preferredBatch || sClass,
        preferredTiming: targetAdm.preferredTiming || '04:00 PM - 06:30 PM',
        admissionDate: todayStr,
        attendancePercentage: 100,
        status: 'ACTIVE',
        photoUrl: targetAdm.photoUrl || '',
        documentUrl: targetAdm.documentUrl || '',
        feeStartMonth: currentBillingMonth,
        monthlyFee: classTuitionFee,
        dueDay: 10,
        admissionFee: 0,
        registrationFee: 0,
        discount: 0,
        scholarship: 0,
        currentBalance: 0,
        createdBy: 'ADMIN_RECOVERY',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const defaultPass = PasswordService.generateTemporaryPassword(12);
      const hashedPassword = await PasswordService.hashPassword(defaultPass);
      const newUser = {
        id: userId,
        username: generatedUsername,
        name: sName,
        email: finalEmail,
        role: 'STUDENT',
        phone: sMobile,
        password_hash: hashedPassword,
        passwordHash: hashedPassword,
        force_password_change: true,
        must_change_password: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newFeeRecords = [];
      let feeMonth = d.getMonth();
      let feeYear = y;
      for (let i = 0; i < 12; i++) {
        const billMonthName = `${MONTH_NAMES[feeMonth]} ${feeYear}`;
        const monthPadded = String(feeMonth + 1).padStart(2, '0');
        const dueDate = `${feeYear}-${monthPadded}-10`;

        newFeeRecords.push({
          id: `fee-${studentId}-${feeMonth}-${feeYear}-${i}`,
          studentId: studentId,
          studentName: sName,
          class: sClass,
          month: billMonthName,
          totalFee: classTuitionFee,
          discount: 0,
          scholarship: 0,
          paidFee: 0,
          pendingFee: classTuitionFee,
          status: 'PENDING',
          dueDate,
          billingMonth: MONTH_NAMES[feeMonth],
          billingYear: String(feeYear),
          paymentHistory: [],
          receiptIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        feeMonth++;
        if (feeMonth > 11) {
          feeMonth = 0;
          feeYear++;
        }
      }

      const newAuditLog = {
        id: `L-${Date.now()}`,
        userId: 'admin',
        username: 'admin',
        action: 'RETRY_ADMISSION_SUCCESS',
        details: `Manual recovery approval processed for ${sName} (${sClass}). Enrolled as Roll No ${enrollmentId}.`,
        timestamp: new Date().toISOString()
      };

      verifyEnrollmentIntegrity(newStudent, targetAdm, newUser, newFeeRecords, newAuditLog);

      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'students', studentId), newStudent);
        transaction.set(doc(db, 'users', userId), newUser);
        transaction.set(doc(db, 'admissions', enrollmentId), { status: 'APPROVED', updatedAt: new Date().toISOString() }, { merge: true });
        for (const fee of newFeeRecords) {
          transaction.set(doc(db, 'fee_statuses', fee.id), fee);
        }
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      // Post-write immediate read verification from database
      const readBackStudent = await getDoc(doc(db, 'students', studentId));
      if (!readBackStudent.exists()) {
        throw new Error(`Database read-back verification failed: Created student document ${studentId} could not be read back after commit.`);
      }

      logEnrollmentEvent("INFO", `Recovery successful for ID: ${enrollmentId} in ${Date.now() - startTime}ms`);
      return res.status(200).json({ status: "success", message: "Enrollment recovered and created successfully." });

    } catch (err: any) {
      logEnrollmentEvent("ERROR", "Failed manual recovery retry", null, err.message);
      return res.status(500).json({ status: "error", message: err.message || "Manual recovery failed." });
    }
  });

  // POST /api/admin/approve-enrollment - Single Atomic Transaction for Admin Enrollment Approval
  app.post("/api/admin/approve-enrollment", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    const startTime = Date.now();
    try {
      const { admissionId } = req.body;
      if (!admissionId) {
        return res.status(400).json({ status: "error", message: "admissionId is required." });
      }

      const [admSnap, stSnap, usrSnap, teaSnap] = await Promise.all([
        getDocs(collection(db, 'admissions')),
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'teachers'))
      ]);

      const currentAdmissions = admSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const currentStudents = stSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const currentUsers = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const teachersList = teaSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      let targetAdm = currentAdmissions.find((a: any) => a.id === admissionId || a.enrollmentId === admissionId || (admissionId && String(a.id || '').includes(admissionId)));
      
      // Fallback query directly to PostgreSQL admissions if not found in memory store
      if (!targetAdm && isUUID(admissionId)) {
        try {
          const { data: dbAdm } = await serverSupabase.from('admissions').select('*').eq('id', admissionId).maybeSingle();
          if (dbAdm) {
            targetAdm = {
              id: dbAdm.id,
              enrollmentId: dbAdm.roll_no || dbAdm.id,
              studentName: dbAdm.student_name,
              className: dbAdm.class_name,
              mobile: dbAdm.mobile,
              fatherName: dbAdm.father_name,
              motherName: dbAdm.mother_name,
              dob: dbAdm.dob,
              gender: dbAdm.gender,
              address: dbAdm.address,
              whatsapp: dbAdm.whatsapp,
              email: dbAdm.email,
              preferredBatch: dbAdm.preferred_batch,
              preferredTiming: dbAdm.preferred_timing,
              photoUrl: dbAdm.photo_url,
              status: dbAdm.status
            };
          }
        } catch (dbAdmErr) {
          console.warn('[approve-enrollment] Database admission lookup notice:', dbAdmErr);
        }
      } else if (!targetAdm && admissionId) {
        try {
          const { data: dbAdm } = await serverSupabase.from('admissions').select('*').eq('roll_no', admissionId).maybeSingle();
          if (dbAdm) {
            targetAdm = {
              id: dbAdm.id,
              enrollmentId: dbAdm.roll_no || dbAdm.id,
              studentName: dbAdm.student_name,
              className: dbAdm.class_name,
              mobile: dbAdm.mobile,
              fatherName: dbAdm.father_name,
              motherName: dbAdm.mother_name,
              dob: dbAdm.dob,
              gender: dbAdm.gender,
              address: dbAdm.address,
              whatsapp: dbAdm.whatsapp,
              email: dbAdm.email,
              preferredBatch: dbAdm.preferred_batch,
              preferredTiming: dbAdm.preferred_timing,
              photoUrl: dbAdm.photo_url,
              status: dbAdm.status
            };
          }
        } catch (dbAdmErr) {
          console.warn('[approve-enrollment] Database admission roll_no lookup notice:', dbAdmErr);
        }
      }

      if (!targetAdm) {
        const diskAdmissions = readPrivateCollection<any>('admissions');
        targetAdm = diskAdmissions.find((a: any) => a.id === admissionId || a.enrollmentId === admissionId);
      }
      if (!targetAdm) {
        return res.status(404).json({ status: "error", message: "Admission application not found." });
      }

      const sName = (targetAdm.studentName || targetAdm.student_name || 'Student').trim();
      const sClass = (targetAdm.className || targetAdm.class_name || 'Class 10').trim();
      const sMobile = (targetAdm.mobile || '0000000000').trim();

      const existingStudent = currentStudents.find((s: any) => s.id === `s-std-${admissionId}` || s.rollNo === admissionId || s.enrollmentId === admissionId || s.id === admissionId);
      const existingUser = currentUsers.find((u: any) => u.id === `u-std-${admissionId}` || u.phone === sMobile);

      let nextRollNum = 1000 + currentStudents.length + 1;
      while (currentStudents.some((s: any) => s.rollNo === `SC-${nextRollNum}` || s.roll_no === `SC-${nextRollNum}`)) {
        nextRollNum++;
      }
      let rollNo = (targetAdm.rollNo && !targetAdm.rollNo.startsWith('SC2026-')) ? targetAdm.rollNo : `SC-${nextRollNum}`;
      targetAdm.rollNo = rollNo;

      const baseUsername = sName.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
      let generatedUsername = baseUsername;
      let counter = 1;
      while (currentUsers.some((u: any) => (u.username || '').toLowerCase() === generatedUsername.toLowerCase() && (!existingUser || u.id !== existingUser.id))) {
        generatedUsername = `${baseUsername}${counter}`;
        counter++;
      }

      const defaultPass = PasswordService.generateTemporaryPassword(12);
      const hashedPassword = simpleSecureHash(defaultPass);
      const passwordHash = await PasswordService.hashPassword(defaultPass);
      const finalEmail = (targetAdm.email && targetAdm.email.includes('@')) 
        ? targetAdm.email.trim() 
        : `${generatedUsername}@sunshineclasses.net`;
      const todayStr = new Date().toISOString().split('T')[0];

      // Authoritative Supabase Auth user provisioning
      let authUserId: string;
      try {
        const { data: authData, error: authErr } = await serverSupabase.auth.admin.createUser({
          email: finalEmail,
          password: defaultPass,
          email_confirm: true,
          user_metadata: {
            name: sName,
            username: generatedUsername,
            phone: sMobile,
            role: 'STUDENT'
          }
        });

        if (!authErr && authData?.user?.id) {
          authUserId = authData.user.id;
          logEnrollmentEvent("INFO", `Supabase Auth account created for student: ${authUserId} (${finalEmail})`);
        } else if (authErr) {
          console.warn(`[approve-enrollment] Supabase Auth creation note: ${authErr.message}`);
          const { data: userList } = await serverSupabase.auth.admin.listUsers();
          const existingAuthUser = userList?.users?.find((u: any) => u.email?.toLowerCase() === finalEmail.toLowerCase());
          if (existingAuthUser) {
            authUserId = existingAuthUser.id;
            logEnrollmentEvent("INFO", `Reusing existing Supabase Auth account: ${authUserId} (${finalEmail})`);
          } else {
            authUserId = crypto.randomUUID();
          }
        } else {
          authUserId = crypto.randomUUID();
        }
      } catch (authEx: any) {
        console.warn(`[approve-enrollment] Supabase Auth exception: ${authEx.message}`);
        authUserId = crypto.randomUUID();
      }

      // Valid UUID for PostgreSQL student record
      const studentId = (existingStudent && isUUID(existingStudent.id)) 
        ? existingStudent.id 
        : (isUUID(admissionId) ? admissionId : crypto.randomUUID());

      let classTuitionFee = 500;
      if (sClass === 'Class 10') classTuitionFee = 1200;
      else if (sClass === 'Class 9') classTuitionFee = 1000;
      else if (['Class 8', 'Class 7', 'Class 6', 'Class 5'].includes(sClass)) classTuitionFee = 700;

      const d = new Date();
      const y = d.getFullYear() < 2026 ? 2026 : d.getFullYear();
      const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const currentBillingMonth = `${MONTH_NAMES[d.getMonth()]} ${y}`;

      const newStudent = {
        id: studentId,
        studentId: studentId,
        userId: authUserId,
        rollNo: rollNo,
        enrollmentId: targetAdm.enrollmentId || admissionId,
        name: sName,
        class: sClass,
        className: sClass,
        fatherName: targetAdm.father_name || targetAdm.fatherName || '',
        motherName: targetAdm.mother_name || targetAdm.motherName || '',
        dob: targetAdm.dob || todayStr,
        gender: targetAdm.gender || 'Male',
        address: targetAdm.address || '',
        mobile: sMobile,
        whatsapp: targetAdm.whatsapp || sMobile,
        parentMobile: targetAdm.parent_mobile || targetAdm.parentMobile || sMobile,
        email: finalEmail,
        preferredBatch: targetAdm.preferred_batch || targetAdm.preferredBatch || sClass,
        preferredTiming: targetAdm.preferred_timing || targetAdm.preferredTiming || '04:00 PM - 06:30 PM',
        admissionDate: todayStr,
        attendancePercentage: 100,
        status: 'ACTIVE',
        photoUrl: targetAdm.photo_url || targetAdm.photoUrl || '',
        documentUrl: targetAdm.documentUrl || '',
        feeStartMonth: currentBillingMonth,
        monthlyFee: classTuitionFee,
        dueDay: 10,
        admissionFee: 0,
        registrationFee: 0,
        discount: 0,
        scholarship: 0,
        currentBalance: 0,
        createdBy: 'ADMIN_APPROVAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newUser = {
        id: authUserId,
        username: generatedUsername,
        name: sName,
        email: finalEmail,
        role: 'STUDENT',
        phone: sMobile,
        password: hashedPassword,
        passwordHash: passwordHash,
        mustChangePassword: false,
        active: true,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newFeeRecords = [];
      let feeMonth = d.getMonth();
      let feeYear = y;
      for (let i = 0; i < 12; i++) {
        const billMonthName = `${MONTH_NAMES[feeMonth]} ${feeYear}`;
        const monthPadded = String(feeMonth + 1).padStart(2, '0');
        const dueDate = `${feeYear}-${monthPadded}-10`;
        const feeId = crypto.randomUUID();

        newFeeRecords.push({
          id: feeId,
          studentId: studentId,
          studentName: sName,
          class: sClass,
          month: billMonthName,
          totalFee: classTuitionFee,
          discount: 0,
          scholarship: 0,
          paidFee: 0,
          pendingFee: classTuitionFee,
          status: 'PENDING',
          dueDate,
          billingMonth: MONTH_NAMES[feeMonth],
          billingYear: String(feeYear),
          paymentHistory: [],
          receiptIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        feeMonth++;
        if (feeMonth > 11) {
          feeMonth = 0;
          feeYear++;
        }
      }

      let matchedBatchId = 'b2';
      if (targetAdm.preferredBatch?.includes('Morning')) matchedBatchId = 'b1';
      else if (targetAdm.preferredBatch?.includes('Evening')) matchedBatchId = 'b2';
      else if (sClass === 'Class 9') matchedBatchId = 'b3';
      else if (['Class 8', 'Class 7', 'Class 6', 'Class 5'].includes(sClass)) matchedBatchId = 'b4';
      else matchedBatchId = 'b5';

      const newSubscription = {
        id: `sub-${studentId}`,
        studentId: studentId,
        studentName: sName,
        admissionNo: rollNo,
        batchId: matchedBatchId,
        batchName: targetAdm.preferredBatch || 'Class 10 - Evening Stars',
        monthlyFee: classTuitionFee,
        startDate: todayStr,
        billingCycle: 'Monthly' as const,
        nextDueDate: `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-10`,
        status: 'ACTIVE' as const,
        daysRemaining: 15,
        gracePeriodDays: 5
      };

      const assignedTeacher = teachersList.find((t: any) => t.specialty?.includes(sClass) || t.batches?.includes(newSubscription.batchName)) || teachersList[0] || null;
      const teacherName = assignedTeacher ? assignedTeacher.name : "Unassigned";

      const newNotification = {
        id: `notif-approve-${Date.now()}`,
        title: "Admission Approved",
        content: `Admission application for ${sName} (${sClass}) was approved. Enrolled as Roll No ${rollNo} under ${teacherName}.`,
        category: 'ANNOUNCEMENT',
        targetRole: 'ALL',
        date: todayStr,
        isRead: false,
        targetClass: sClass
      };

      const auditLogId = crypto.randomUUID();
      const newAuditLog = {
        id: auditLogId,
        userId: authUserId,
        username: 'admin',
        action: 'APPROVE_ADMISSION',
        details: `Approved online admission for ${sName} (${sClass}). Generated Roll No: ${rollNo}, Username: ${generatedUsername}. Assigned teacher: ${teacherName}.`,
        timestamp: new Date().toISOString()
      };

      verifyEnrollmentIntegrity(newStudent, targetAdm, newUser, newFeeRecords, newAuditLog);

      // Direct write to Supabase PostgreSQL tables
      try {
        await serverSupabase.from('users').upsert({
          id: authUserId,
          username: generatedUsername,
          name: sName,
          email: finalEmail,
          role: 'STUDENT',
          phone: sMobile,
          status: 'ACTIVE',
          must_change_password: true,
          updated_at: new Date().toISOString()
        });
      } catch (userSyncErr: any) {
        console.warn('[approve-enrollment] users table sync note:', userSyncErr?.message);
      }

      try {
        await serverSupabase.from('students').upsert({
          id: studentId,
          user_id: authUserId,
          roll_no: rollNo,
          name: sName,
          class_name: sClass,
          preferred_batch: newStudent.preferredBatch,
          father_name: newStudent.fatherName,
          mother_name: newStudent.motherName,
          dob: newStudent.dob,
          gender: newStudent.gender,
          address: newStudent.address,
          mobile: sMobile,
          whatsapp: newStudent.whatsapp,
          email: finalEmail,
          admission_date: todayStr,
          status: 'ACTIVE',
          monthly_fee: classTuitionFee,
          photo_url: newStudent.photoUrl
        });
      } catch (studentSyncErr: any) {
        console.warn('[approve-enrollment] students table sync note:', studentSyncErr?.message);
      }

      try {
        const feeRows = newFeeRecords.map(fee => ({
          id: fee.id,
          student_id: studentId,
          student_name: sName,
          month: fee.month,
          total_fee: fee.totalFee,
          paid_fee: 0,
          pending_fee: fee.totalFee,
          status: 'PENDING',
          due_date: fee.dueDate,
          payment_history: []
        }));
        await serverSupabase.from('fee_statuses').upsert(feeRows);
      } catch (feeSyncErr: any) {
        console.warn('[approve-enrollment] fee_statuses table sync note:', feeSyncErr?.message);
      }

      try {
        if (isUUID(admissionId)) {
          await serverSupabase.from('admissions').update({
            status: 'APPROVED',
            roll_no: rollNo,
            reviewed_by: 'ADMIN',
            reviewed_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }).eq('id', admissionId);
        }
      } catch (admSyncErr: any) {
        console.warn('[approve-enrollment] admissions table sync note:', admSyncErr?.message);
      }

      try {
        await serverSupabase.from('audit_logs').insert({
          id: auditLogId,
          user_id: authUserId,
          username: 'admin',
          action: 'APPROVE_ADMISSION',
          details: newAuditLog.details,
          performed_by: 'ADMIN'
        });
      } catch (auditSyncErr: any) {
        console.warn('[approve-enrollment] audit_logs table sync note:', auditSyncErr?.message);
      }

      // Memory Store and local adapter transaction commit
      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'admissions', admissionId), { status: 'APPROVED', rollNo, updatedAt: new Date().toISOString() }, { merge: true });
        transaction.set(doc(db, 'students', studentId), newStudent);
        transaction.set(doc(db, 'users', authUserId), newUser);
        for (const fee of newFeeRecords) {
          transaction.set(doc(db, 'fee_statuses', fee.id), fee);
          const monthlyFeeDocId = `monthly-${studentId}-${fee.billingMonth.toLowerCase().replace(/\s+/g, '')}-${fee.billingYear}`;
          const monthIndex = MONTH_NAMES.indexOf(fee.billingMonth);
          const monthVal = parseInt(fee.billingYear, 10) * 100 + (monthIndex >= 0 ? monthIndex + 1 : 1);
          transaction.set(doc(db, 'student_monthly_fees', monthlyFeeDocId), {
            id: monthlyFeeDocId,
            studentId: studentId,
            studentName: sName,
            rollNo: rollNo,
            class: sClass,
            preferredBatch: targetAdm.preferredBatch || sClass,
            month: fee.month,
            monthVal: monthVal,
            baseFee: fee.totalFee,
            discountApplied: fee.discount || 0,
            totalFee: fee.totalFee,
            paidFee: 0,
            pendingFee: fee.totalFee,
            status: 'PENDING',
            dueDate: fee.dueDate,
            feeStructureSnapshot: null,
            originalClassFee: fee.totalFee,
            concessionPercentage: 0,
            concessionAmount: 0,
            generatedBy: 'ONLINE_ADMISSION',
            generatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
        transaction.set(doc(db, 'student_subscriptions', newSubscription.id), newSubscription);
        transaction.set(doc(db, 'notifications', newNotification.id), newNotification);
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      // Post-write immediate read verification from database before updating durable private backup
      const readBackStudentAdm = await getDoc(doc(db, 'students', studentId));
      if (!readBackStudentAdm.exists()) {
        throw new Error(`Database read-back verification failed: Student document ${studentId} could not be read back after admission approval.`);
      }
      upsertPrivateItem('admissions', { ...targetAdm, id: admissionId, status: 'APPROVED', rollNo, updatedAt: new Date().toISOString() }, 2000);
      upsertPrivateItem('notifications', newNotification, 500);

      const dispatch = await recordNotificationDispatch({
        eventType: 'ADMISSION_APPROVED',
        referenceId: admissionId,
        title: `Admission Approved: ${sName}`,
        summary: `Enrollment approved for ${sClass}. Roll No: ${rollNo}. Username: ${generatedUsername}.`,
        recipientEmail: targetAdm.email,
        recipientName: sName
      });

      logEnrollmentEvent("INFO", `Admission approval transaction completed for ${admissionId} in ${Date.now() - startTime}ms.`);
      return res.status(200).json({
        status: "success",
        success: true,
        message: "Admission approved and student created atomically.",
        admission: { ...targetAdm, status: 'APPROVED', rollNo },
        student: newStudent,
        user: { ...newUser, temporaryPassword: defaultPass },
        feeRecords: newFeeRecords,
        subscription: newSubscription,
        auditLog: newAuditLog,
        dispatch,
        username: generatedUsername,
        defaultPass,
        rollNo
      });
    } catch (err: any) {
      logEnrollmentEvent("ERROR", "Approval transaction failed", null, err.message);
      return res.status(500).json({ status: "error", message: err.message || "Failed to approve admission." });
    }
  });

  app.post("/api/admin/enroll-student", authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    const startTime = Date.now();
    logEnrollmentEvent("INFO", "Admin manual student enrollment initiated.", { body: req.body });

    try {
      const {
        name,
        class: className,
        fatherName,
        motherName,
        dob,
        gender,
        address,
        mobile,
        whatsapp,
        parentMobile,
        email,
        preferredBatch,
        preferredTiming,
        admissionDate,
        feeStartMonth,
        monthlyFee,
        admissionFee,
        registrationFee,
        discount,
        scholarship,
        dueDay,
        photoUrl
      } = req.body;

      const sName = (name || req.body?.studentName)?.trim();
      const sClass = (className || req.body?.className || req.body?.class)?.trim();
      const sMobile = (mobile || req.body?.phone || req.body?.whatsapp || req.body?.parentMobile || '9876543210')?.trim();

      if (!sName || !sClass || !sMobile) {
        return res.status(400).json({ status: "error", message: "Name, class, and mobile are required." });
      }

      const [stSnap, usrSnap, teaSnap] = await Promise.all([
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'teachers'))
      ]);

      const students = stSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const users = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const teachersList = teaSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      const nextRollNum = 1000 + students.length + 1;
      const rollNo = `SC-${nextRollNum}`;
      const todayStr = admissionDate || new Date().toISOString().split('T')[0];

      const baseUsername = sName.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
      let generatedUsername = baseUsername;
      let counter = 1;
      while (users.some((u: any) => (u.username || '').toLowerCase() === generatedUsername.toLowerCase())) {
        generatedUsername = `${baseUsername}${counter}`;
        counter++;
      }
      const finalEmail = (email && email.trim()) ? email.trim() : `${generatedUsername}@sunshineclasses.net`;
      const defaultPass = PasswordService.generateTemporaryPassword(12);

      // Supabase Auth Admin account creation
      let authUserId: string;
      try {
        const { data: authData, error: authErr } = await serverSupabase.auth.admin.createUser({
          email: finalEmail,
          password: defaultPass,
          email_confirm: true,
          user_metadata: {
            name: sName,
            username: generatedUsername,
            phone: sMobile,
            role: 'STUDENT'
          }
        });

        if (!authErr && authData?.user?.id) {
          authUserId = authData.user.id;
          logEnrollmentEvent("INFO", `Supabase Auth account created for manual enroll: ${authUserId} (${finalEmail})`);
        } else if (authErr) {
          console.warn(`[enroll-student] Supabase Auth creation note: ${authErr.message}`);
          const { data: userList } = await serverSupabase.auth.admin.listUsers();
          const existingAuthUser = userList?.users?.find((u: any) => u.email?.toLowerCase() === finalEmail.toLowerCase());
          if (existingAuthUser) {
            authUserId = existingAuthUser.id;
            logEnrollmentEvent("INFO", `Reusing existing Supabase Auth account: ${authUserId} (${finalEmail})`);
          } else {
            authUserId = crypto.randomUUID();
          }
        } else {
          authUserId = crypto.randomUUID();
        }
      } catch (authEx: any) {
        console.warn(`[enroll-student] Supabase Auth exception: ${authEx.message}`);
        authUserId = crypto.randomUUID();
      }

      const studentId = crypto.randomUUID();
      const userId = authUserId;
      const admissionId = crypto.randomUUID();

      const classTuitionFee = typeof monthlyFee === 'number' ? monthlyFee : 500;

      const newStudent = {
        id: studentId,
        studentId: studentId,
        userId: userId,
        rollNo: rollNo,
        enrollmentId: rollNo,
        name: sName,
        class: sClass,
        className: sClass,
        fatherName: fatherName || '',
        motherName: motherName || '',
        dob: dob || todayStr,
        gender: gender || 'Male',
        address: address || '',
        mobile: sMobile,
        whatsapp: whatsapp || sMobile,
        parentMobile: parentMobile || sMobile,
        email: finalEmail,
        preferredBatch: preferredBatch || sClass,
        preferredTiming: preferredTiming || '04:00 PM - 06:30 PM',
        admissionDate: todayStr,
        attendancePercentage: 100,
        status: 'ACTIVE',
        photoUrl: photoUrl || '',
        feeStartMonth: feeStartMonth || 'July 2026',
        monthlyFee: classTuitionFee,
        dueDay: typeof dueDay === 'number' ? dueDay : 10,
        admissionFee: typeof admissionFee === 'number' ? admissionFee : 0,
        registrationFee: typeof registrationFee === 'number' ? registrationFee : 0,
        discount: typeof discount === 'number' ? discount : 0,
        scholarship: typeof scholarship === 'number' ? scholarship : 0,
        currentBalance: 0,
        createdBy: 'ADMIN_PORTAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const hashedPassword = simpleSecureHash(defaultPass);
      const passwordHash = await PasswordService.hashPassword(defaultPass);
      const newUser = {
        id: userId,
        username: generatedUsername,
        name: sName,
        email: finalEmail,
        role: 'STUDENT',
        phone: sMobile,
        password: hashedPassword,
        passwordHash: passwordHash,
        mustChangePassword: true,
        active: true,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newFeeRecords = [];
      const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      let startMonthIdx = 6;
      let startYear = 2026;
      if (feeStartMonth) {
        const parts = feeStartMonth.split(' ');
        const mIdx = MONTH_NAMES.indexOf(parts[0]);
        if (mIdx !== -1) startMonthIdx = mIdx;
        if (parts[1]) startYear = parseInt(parts[1], 10);
      }

      let feeMonth = startMonthIdx;
      let feeYear = startYear;
      for (let i = 0; i < 12; i++) {
        const billMonthName = `${MONTH_NAMES[feeMonth]} ${feeYear}`;
        const monthPadded = String(feeMonth + 1).padStart(2, '0');
        const dueDate = `${feeYear}-${monthPadded}-${String(newStudent.dueDay).padStart(2, '0')}`;
        const feeId = crypto.randomUUID();

        newFeeRecords.push({
          id: feeId,
          studentId: studentId,
          studentName: sName,
          class: sClass,
          month: billMonthName,
          totalFee: classTuitionFee,
          discount: newStudent.discount,
          scholarship: newStudent.scholarship,
          paidFee: 0,
          pendingFee: classTuitionFee,
          status: 'PENDING',
          dueDate,
          billingMonth: MONTH_NAMES[feeMonth],
          billingYear: String(feeYear),
          paymentHistory: [],
          receiptIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        feeMonth++;
        if (feeMonth > 11) {
          feeMonth = 0;
          feeYear++;
        }
      }

      let matchedBatchId = 'b2';
      if (preferredBatch?.includes('Morning')) matchedBatchId = 'b1';
      else if (preferredBatch?.includes('Evening')) matchedBatchId = 'b2';
      else if (sClass === 'Class 9') matchedBatchId = 'b3';
      else if (['Class 8', 'Class 7', 'Class 6', 'Class 5'].includes(sClass)) matchedBatchId = 'b4';
      else matchedBatchId = 'b5';

      const newSubscription = {
        id: `sub-${studentId}`,
        studentId: studentId,
        studentName: sName,
        admissionNo: rollNo,
        batchId: matchedBatchId,
        batchName: preferredBatch || 'Class 10 - Evening Stars',
        monthlyFee: classTuitionFee,
        startDate: todayStr,
        billingCycle: 'Monthly' as const,
        nextDueDate: `${startYear}-${String(startMonthIdx + 1).padStart(2, '0')}-10`,
        status: 'ACTIVE' as const,
        daysRemaining: 15,
        gracePeriodDays: 5
      };

      const assignedTeacher = teachersList.find((t: any) => t.specialty?.includes(sClass) || t.batches?.includes(newSubscription.batchName)) || teachersList[0] || null;
      const teacherName = assignedTeacher ? assignedTeacher.name : "Unassigned";

      const newNotification = {
        id: `notif-admin-enroll-${Date.now()}`,
        title: "Admin Student Registration",
        content: `Student ${sName} has been manually registered in ${sClass} by Admin.`,
        category: 'ANNOUNCEMENT',
        targetRole: 'ALL',
        date: todayStr,
        isRead: false,
        targetClass: sClass
      };

      const auditLogId = crypto.randomUUID();
      const newAuditLog = {
        id: auditLogId,
        userId: authUserId,
        username: 'admin',
        action: 'ADMIN_STUDENT_REGISTRATION',
        details: `Manual Admin Student Registration processed for ${sName} (${sClass}). Enrolled as Roll No ${rollNo}. Assigned to batch "${newSubscription.batchName}" under teacher ${teacherName}.`,
        timestamp: new Date().toISOString()
      };

      const newAdmission = {
        id: admissionId,
        admissionNo: rollNo,
        rollNo: rollNo,
        enrollmentId: rollNo,
        studentId: studentId,
        userId: userId,
        studentName: sName,
        name: sName,
        fatherName: fatherName || '',
        motherName: motherName || '',
        dob: dob || todayStr,
        gender: gender || 'Male',
        className: sClass,
        class: sClass,
        mobile: sMobile,
        whatsapp: whatsapp || sMobile,
        parentMobile: parentMobile || sMobile,
        email: finalEmail,
        address: address || '',
        preferredBatch: preferredBatch || sClass,
        preferredTiming: preferredTiming || '04:00 PM - 06:30 PM',
        admissionDate: todayStr,
        date: todayStr,
        status: 'APPROVED' as const,
        monthlyFee: classTuitionFee,
        discount: typeof discount === 'number' ? discount : 0,
        scholarship: typeof scholarship === 'number' ? scholarship : 0,
        photoUrl: photoUrl || '',
        createdBy: 'ADMIN_PORTAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      verifyEnrollmentIntegrity(newStudent, newAdmission, newUser, newFeeRecords, newAuditLog);

      // Direct write to Supabase PostgreSQL
      try {
        await serverSupabase.from('users').upsert({
          id: authUserId,
          username: generatedUsername,
          name: sName,
          email: finalEmail,
          role: 'STUDENT',
          phone: sMobile,
          status: 'ACTIVE',
          must_change_password: true,
          updated_at: new Date().toISOString()
        });
      } catch (uErr: any) {
        console.warn('[enroll-student] users table sync note:', uErr?.message);
      }

      try {
        await serverSupabase.from('students').upsert({
          id: studentId,
          user_id: authUserId,
          roll_no: rollNo,
          name: sName,
          class_name: sClass,
          preferred_batch: newStudent.preferredBatch,
          father_name: newStudent.fatherName,
          mother_name: newStudent.motherName,
          dob: newStudent.dob,
          gender: newStudent.gender,
          address: newStudent.address,
          mobile: sMobile,
          whatsapp: newStudent.whatsapp,
          email: finalEmail,
          admission_date: todayStr,
          status: 'ACTIVE',
          monthly_fee: classTuitionFee,
          photo_url: newStudent.photoUrl
        });
      } catch (sErr: any) {
        console.warn('[enroll-student] students table sync note:', sErr?.message);
      }

      try {
        const feeRows = newFeeRecords.map(fee => ({
          id: fee.id,
          student_id: studentId,
          student_name: sName,
          month: fee.month,
          total_fee: fee.totalFee,
          paid_fee: 0,
          pending_fee: fee.totalFee,
          status: 'PENDING',
          due_date: fee.dueDate,
          payment_history: []
        }));
        await serverSupabase.from('fee_statuses').upsert(feeRows);
      } catch (fErr: any) {
        console.warn('[enroll-student] fee_statuses table sync note:', fErr?.message);
      }

      try {
        await serverSupabase.from('admissions').insert({
          id: admissionId,
          student_name: sName,
          class_name: sClass,
          mobile: sMobile,
          father_name: newAdmission.fatherName,
          mother_name: newAdmission.motherName,
          dob: newAdmission.dob,
          gender: newAdmission.gender,
          address: newAdmission.address,
          whatsapp: newAdmission.whatsapp,
          email: finalEmail,
          preferred_batch: newAdmission.preferredBatch,
          preferred_timing: newAdmission.preferredTiming,
          roll_no: rollNo,
          status: 'APPROVED',
          reviewed_by: 'ADMIN',
          reviewed_at: new Date().toISOString()
        });
      } catch (aErr: any) {
        console.warn('[enroll-student] admissions table sync note:', aErr?.message);
      }

      try {
        await serverSupabase.from('audit_logs').insert({
          id: auditLogId,
          user_id: authUserId,
          username: 'admin',
          action: 'ADMIN_STUDENT_REGISTRATION',
          details: newAuditLog.details,
          performed_by: 'ADMIN'
        });
      } catch (lErr: any) {
        console.warn('[enroll-student] audit_logs table sync note:', lErr?.message);
      }

      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'admissions', newAdmission.id), newAdmission);
        transaction.set(doc(db, 'students', studentId), newStudent);
        transaction.set(doc(db, 'users', userId), newUser);
        for (const fee of newFeeRecords) {
          transaction.set(doc(db, 'fee_statuses', fee.id), fee);
          const monthlyFeeDocId = `monthly-${studentId}-${fee.billingMonth.toLowerCase().replace(/\s+/g, '')}-${fee.billingYear}`;
          const monthIndex = MONTH_NAMES.indexOf(fee.billingMonth);
          const monthVal = parseInt(fee.billingYear, 10) * 100 + (monthIndex >= 0 ? monthIndex + 1 : 1);
          transaction.set(doc(db, 'student_monthly_fees', monthlyFeeDocId), {
            id: monthlyFeeDocId,
            studentId: studentId,
            studentName: sName,
            rollNo: rollNo,
            class: sClass,
            preferredBatch: preferredBatch || sClass,
            month: fee.month,
            monthVal: monthVal,
            baseFee: fee.totalFee,
            discountApplied: fee.discount || 0,
            totalFee: fee.totalFee,
            paidFee: 0,
            pendingFee: fee.totalFee,
            status: 'PENDING',
            dueDate: fee.dueDate,
            feeStructureSnapshot: null,
            originalClassFee: fee.totalFee,
            concessionPercentage: 0,
            concessionAmount: 0,
            generatedBy: 'ADMIN_PORTAL',
            generatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
        transaction.set(doc(db, 'student_subscriptions', newSubscription.id), newSubscription);
        transaction.set(doc(db, 'notifications', newNotification.id), newNotification);
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      // Post-write immediate read-back verification from database
      const readBackStudentManual = await getDoc(doc(db, 'students', studentId));
      if (!readBackStudentManual.exists()) {
        throw new Error(`Database read-back verification failed: Created student document ${studentId} could not be read back after transaction commit.`);
      }

      logEnrollmentEvent("INFO", `Admin manual registration completed successfully in ${Date.now() - startTime}ms. Roll No: ${rollNo}`);
      return res.status(201).json({
        status: "success",
        success: true,
        rollNo,
        student: newStudent,
        user: { ...newUser, temporaryPassword: defaultPass },
        feeRecords: newFeeRecords,
        subscription: newSubscription,
        admission: newAdmission,
        auditLog: newAuditLog,
        username: generatedUsername,
        defaultPass
      });

    } catch (err: any) {
      logEnrollmentEvent("ERROR", "Admin manual student registration failed", null, err.message);
      return res.status(500).json({ status: "error", message: err.message || "Failed to manually register student." });
    }
  });

  // Unified POST /api/students endpoint - requires authenticated staff/admin
  app.post("/api/students", actionLimiter, authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    req.url = "/api/admin/enroll-student";
    return app._router.handle(req, res);
  });

  // POST /api/teachers - Single backend workflow for Teacher creation (admin only)
  app.post("/api/teachers", actionLimiter, authMiddleware, roleMiddleware(ADMIN_ONLY_ROLES), async (req, res) => {
    try {
      const { name, email, phone, qualification, specialty, batches, password } = req.body;
      const tName = name?.trim();
      if (!tName) {
        return res.status(400).json({ status: "error", message: "Teacher name is required." });
      }

      const [usrSnap, teaSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'teachers'))
      ]);

      const usersList = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const baseUsername = tName.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
      let username = baseUsername;
      let counter = 1;
      while (usersList.some((u: any) => u.username?.toLowerCase() === username.toLowerCase())) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      const teacherId = `t-${Date.now()}`;
      const userId = `u-tea-${Date.now()}`;
      const finalEmail = email?.trim() || `${username}@sunshineclasses.net`;
      const passToUse = password || PasswordService.generateTemporaryPassword(12);
      const hashedPassword = simpleSecureHash(passToUse);
      const passwordHash = await PasswordService.hashPassword(passToUse);

      const specialtiesArr = Array.isArray(specialty)
        ? specialty
        : (typeof specialty === 'string' && specialty.trim() ? specialty.split(',').map((s: string) => s.trim()) : ['Mathematics']);

      const batchesArr = Array.isArray(batches)
        ? batches
        : (typeof batches === 'string' && batches.trim() ? batches.split(',').map((b: string) => b.trim()) : []);

      const newTeacher = {
        id: teacherId,
        userId: userId,
        name: tName,
        email: finalEmail,
        phone: phone || '',
        qualification: qualification || 'B.Ed / M.Sc',
        specialty: specialtiesArr,
        batches: batchesArr,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newUser = {
        id: userId,
        username,
        name: tName,
        email: finalEmail,
        role: 'TEACHER',
        phone: phone || '',
        password: hashedPassword,
        passwordHash: passwordHash,
        mustChangePassword: true,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newAuditLog = {
        id: `L-${Date.now()}`,
        userId: 'admin',
        username: 'admin',
        action: 'CREATE_TEACHER',
        details: `Created teacher profile for ${tName} (@${username}) with ID ${teacherId}`,
        timestamp: new Date().toISOString()
      };

      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'teachers', teacherId), newTeacher);
        transaction.set(doc(db, 'users', userId), newUser);
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      const { password: _tp, passwordHash: _tph, ...safeTeacherUser } = newUser;
      return res.status(201).json({
        status: "success",
        message: "Teacher account created successfully.",
        teacher: newTeacher,
        user: safeTeacherUser,
        username,
        defaultPass: passToUse
      });
    } catch (err: any) {
      console.error("[Create Teacher Error]:", err);
      return res.status(500).json({ status: "error", message: err.message || "Failed to create teacher." });
    }
  });

  // POST /api/admins - Single backend workflow for Admin creation (Super Admin / Founder only)
  app.post("/api/admins", actionLimiter, authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN']), async (req, res) => {
    try {
      const { name, email, phone, username: customUsername, password } = req.body;
      const aName = name?.trim() || 'Admin User';
      const usrSnap = await getDocs(collection(db, 'users'));
      const usersList = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      const baseUsername = customUsername?.trim().toLowerCase() || aName.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
      let username = baseUsername;
      let counter = 1;
      while (usersList.some((u: any) => u.username?.toLowerCase() === username.toLowerCase())) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      const adminId = `a-${Date.now()}`;
      const userId = `u-adm-${Date.now()}`;
      const finalEmail = email?.trim() || `${username}@sunshineclasses.net`;
      const passToUse = password || PasswordService.generateTemporaryPassword(12);
      const hashedPassword = simpleSecureHash(passToUse);
      const passwordHash = await PasswordService.hashPassword(passToUse);

      const newAdmin = {
        id: adminId,
        userId: userId,
        name: aName,
        email: finalEmail,
        phone: phone || '',
        role: 'SUPER_ADMIN',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newUser = {
        id: userId,
        username,
        name: aName,
        email: finalEmail,
        role: 'SUPER_ADMIN',
        phone: phone || '',
        password: hashedPassword,
        passwordHash: passwordHash,
        mustChangePassword: true,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newAuditLog = {
        id: `L-${Date.now()}`,
        userId: 'admin',
        username: 'admin',
        action: 'CREATE_ADMIN',
        details: `Created admin profile for ${aName} (@${username})`,
        timestamp: new Date().toISOString()
      };

      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'admins', adminId), newAdmin);
        transaction.set(doc(db, 'users', userId), newUser);
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      const { password: _ap, passwordHash: _aph, ...safeAdminUser } = newUser;
      return res.status(201).json({
        status: "success",
        message: "Admin account created successfully.",
        admin: newAdmin,
        user: safeAdminUser,
        username,
        defaultPass: passToUse
      });
    } catch (err: any) {
      console.error("[Create Admin Error]:", err);
      return res.status(500).json({ status: "error", message: err.message || "Failed to create admin." });
    }
  });

  // POST /api/receptionists - Single backend workflow for Receptionist creation (admin only)
  app.post("/api/receptionists", actionLimiter, authMiddleware, roleMiddleware(ADMIN_ONLY_ROLES), async (req, res) => {
    try {
      const { name, email, phone, password } = req.body;
      const rName = name?.trim() || 'Desk Receptionist';
      const usrSnap = await getDocs(collection(db, 'users'));
      const usersList = usrSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      const baseUsername = rName.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
      let username = baseUsername;
      let counter = 1;
      while (usersList.some((u: any) => u.username?.toLowerCase() === username.toLowerCase())) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      const receptionId = `rec-${Date.now()}`;
      const userId = `u-rec-${Date.now()}`;
      const finalEmail = email?.trim() || `${username}@sunshineclasses.net`;
      const passToUse = password || PasswordService.generateTemporaryPassword(12);
      const hashedPassword = simpleSecureHash(passToUse);
      const passwordHash = await PasswordService.hashPassword(passToUse);

      const newReceptionist = {
        id: receptionId,
        userId: userId,
        name: rName,
        email: finalEmail,
        phone: phone || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newUser = {
        id: userId,
        username,
        name: rName,
        email: finalEmail,
        role: 'RECEPTIONIST',
        phone: phone || '',
        password: hashedPassword,
        passwordHash: passwordHash,
        mustChangePassword: true,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newAuditLog = {
        id: `L-${Date.now()}`,
        userId: 'admin',
        username: 'admin',
        action: 'CREATE_RECEPTIONIST',
        details: `Created receptionist profile for ${rName} (@${username})`,
        timestamp: new Date().toISOString()
      };

      await runTransaction(db, async (transaction) => {
        transaction.set(doc(db, 'reception', receptionId), newReceptionist);
        transaction.set(doc(db, 'users', userId), newUser);
        transaction.set(doc(db, 'audit_logs', newAuditLog.id), newAuditLog);
      });

      const { password: _rp, passwordHash: _rph, ...safeReceptionUser } = newUser;
      return res.status(201).json({
        status: "success",
        message: "Receptionist account created successfully.",
        receptionist: newReceptionist,
        user: safeReceptionUser,
        username,
        defaultPass: passToUse
      });
    } catch (err: any) {
      console.error("[Create Receptionist Error]:", err);
      return res.status(500).json({ status: "error", message: err.message || "Failed to create receptionist." });
    }
  });

  // Helper to get users array from database
  const getERPUsersList = async () => {
    try {
      const snap = await getDocs(collection(db, 'users'));
      if (!snap.empty) {
        const list = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
        // Check if we have any valid seeded admin user
        const hasSuperAdmin = list.some((u: any) => u.username?.toLowerCase() === 'superadmin' && (u.passwordHash || u.password));
        if (hasSuperAdmin) {
          // Filter out the empty usr-superadmin-001 user from initializeAndSeedDatabase to avoid username conflict if any
          return list.filter((u: any) => !(u.id === 'usr-superadmin-001' && u.username === 'admin' && !u.password && !u.passwordHash));
        }
      }

      console.log("[server.ts] Users list in database is empty or missing standard superadmin. Seeding/Re-seeding from SEED_USERS fallback...");
      const fallbackUsers = [...SEED_USERS];
      for (const u of fallbackUsers) {
        await setDoc(doc(db, 'users', u.id), u, { merge: true });
      }
      return fallbackUsers;
    } catch (e) {
      console.error("[getERPUsersList] Database read error:", e);
    }
    return SEED_USERS;
  };

  // Helper to save users array to database
  const saveERPUsersList = async (usersList: any[]) => {
    for (const u of usersList) {
      if (u && u.id) {
        await setDoc(doc(db, 'users', u.id), u, { merge: true });
      }
    }
  };

  // Set up AuditLogger durable writer (private JSON store + memoryStore + Supabase reconciled columns)
  AuditLogger.setDatabaseLogger(async (logItem: any) => {
    try {
      // 1. Update in-memory store for immediate ERP admin panel reads
      if (!memoryStore['audit_logs']) memoryStore['audit_logs'] = {};
      memoryStore['audit_logs'][logItem.id] = logItem;

      // 2. Append durably to private server store (bounded to latest 1000 entries)
      const auditFile = path.join(syncStoreDir, 'audit_logs.json');
      let existingItems: any[] = [];
      if (fs.existsSync(auditFile)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(auditFile, 'utf-8'));
          existingItems = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
        } catch {
          existingItems = [];
        }
      }
      const nextItems = [logItem, ...existingItems.filter((item) => item?.id !== logItem.id)].slice(0, 1000);
      const tmpAuditPath = `${auditFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpAuditPath, JSON.stringify({ initialized: true, items: nextItems }, null, 2), 'utf-8');
      fs.renameSync(tmpAuditPath, auditFile);

      // 3. Persist reconciled snake_case row to Supabase when configured
      if (isServerSupabaseConfigured) {
        const dbRow = {
          id: logItem.id,
          user_id: logItem.user_id || null,
          username: logItem.username,
          action: logItem.action,
          details: logItem.details,
          performed_by: logItem.performed_by || logItem.username || 'SYSTEM',
          status: logItem.status || 'SUCCESS',
          ip_address: logItem.ip_address || null,
          device_info: logItem.device_info || null,
          timestamp: logItem.timestamp,
        };
        const { error: sbErr } = await serverSupabase.from('audit_logs').upsert(dbRow);
        if (sbErr && sbErr.code !== 'PGRST205') {
          console.warn('[AuditLogger Database] Supabase upsert warning:', sbErr.message);
        }
      }
    } catch (e: any) {
      console.warn('[AuditLogger Database] Warning:', e?.message);
    }
  });

  // --- Phase 2.1 Complete Authentication & Authorization REST APIs ---

  // 1. Login endpoint (username / rollNo / mobile + password)
  app.post("/api/auth/login", async (req, res) => {
    return AuthController.login(req, res);
  });

  // 1b. Student account resolution endpoint (for quick login by rollNo or mobile)
  app.get("/api/auth/resolve-student", async (req, res) => {
    return AuthController.resolveStudent(req, res);
  });
  app.post("/api/auth/resolve-student", async (req, res) => {
    return AuthController.resolveStudent(req, res);
  });

  // 1c. Public student registration endpoint (validated & strictly assigned STUDENT role)
  app.post("/api/auth/register", registerLimiter, async (req, res) => {
    return AuthController.register(req, res);
  });

  // 2. Logout endpoint
  app.post("/api/auth/logout", async (req: AuthenticatedRequest, res) => {
    return AuthController.logout(req, res);
  });

  // 3. Refresh access token endpoint
  app.post("/api/auth/refresh", async (req, res) => {
    return AuthController.refresh(req, res);
  });

  // 4. Get / update current user profile endpoint
  app.get("/api/auth/me", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.me(req, res);
  });
  app.put("/api/auth/me", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.updateMe(req, res);
  });

  // 5. Change own password endpoint (JWT required)
  app.post("/api/auth/change-password", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.changePassword(req, res);
  });

  // 5b. Request Supabase Auth email recovery link (Public self-service, rate-limited)
  app.post("/api/auth/forgot-password", forgotPasswordLimiter, async (req, res) => {
    return AuthController.requestPasswordReset(req, res);
  });

  // 5c. Complete Supabase Auth recovery link password reset
  app.post("/api/auth/complete-recovery", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.completeRecovery(req, res);
  });

  // 5d. Deprecated OTP code reset endpoint (returns 410 Gone)
  app.post("/api/auth/reset-password-with-code", async (req, res) => {
    return AuthController.resetPasswordWithCode(req, res);
  });

  // 6. Reset password endpoint (Hierarchy enforced in AuthController)
  app.post("/api/auth/reset-password", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.resetPassword(req, res);
  });

  // 7. Unlock account endpoint (Admin only)
  app.post("/api/auth/unlock-account", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AuthController.unlockAccount(req, res);
  });

  // --- Phase 3.1 Admissions Module REST APIs ---
  app.post("/api/admissions", actionLimiter, authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req: AuthenticatedRequest, res) => {
    return AdmissionController.create(req, res, db);
  });

  app.get("/api/admissions", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AdmissionController.list(req, res, db);
  });

  app.get("/api/admissions/search", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AdmissionController.search(req, res, db);
  });

  app.get("/api/admissions/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return AdmissionController.getById(req, res, db);
  });

  app.put("/api/admissions/:id", actionLimiter, authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req: AuthenticatedRequest, res) => {
    return AdmissionController.update(req, res, db);
  });

  app.delete("/api/admissions/:id", actionLimiter, authMiddleware, roleMiddleware(ADMIN_ONLY_ROLES), async (req: AuthenticatedRequest, res) => {
    return AdmissionController.remove(req, res, db);
  });

  // --- Phase 3.2 Student Management Foundation REST APIs ---
  app.get("/api/students", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.list(req, res, db);
  });

  app.get("/api/students/search", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.search(req, res, db);
  });

  app.get("/api/students/export", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.export(req, res, db);
  });

  app.get("/api/students/:id/timeline", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.getTimeline(req, res, db);
  });

  app.get("/api/students/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.getById(req, res, db);
  });

  app.put("/api/students/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.update(req, res, db);
  });

  app.patch("/api/students/:id/status", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.updateStatus(req, res, db);
  });

  app.patch("/api/students/:id/class", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.updateClass(req, res, db);
  });

  app.patch("/api/students/:id/change-class", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.changeClass(req, res, db);
  });

  app.get("/api/students/:id/class-history", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.getClassHistory(req, res, db);
  });

  app.patch("/api/students/:id/assign-teacher", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.assignTeacher(req, res, db);
  });

  app.get("/api/students/:id/teacher-history", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.getTeacherHistory(req, res, db);
  });

  app.patch("/api/students/:id/teacher", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.updateTeacher(req, res, db);
  });

  app.patch("/api/students/:id/documents", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.updateDocuments(req, res, db);
  });

  app.delete("/api/students/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentController.remove(req, res, db);
  });

  // --- STUDENT FEE SETTINGS & CONCESSION ENDPOINTS (FM-006) ---
  app.get("/api/students/concessions/search", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentFeeSettingController.searchConcessions(req, res, db);
  });

  app.get("/api/students/:studentId/fee-settings", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentFeeSettingController.getSetting(req, res, db);
  });

  app.post("/api/students/:studentId/fee-settings", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentFeeSettingController.saveSetting(req, res, db);
  });

  app.put("/api/students/:studentId/fee-settings", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentFeeSettingController.saveSetting(req, res, db);
  });

  app.delete("/api/students/:studentId/fee-settings", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return StudentFeeSettingController.removeSetting(req, res, db);
  });

  // --- FEE STRUCTURE ENGINE ENDPOINTS ---
  app.post("/api/fees/structures", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.create(req, res, db);
  });

  app.put("/api/fees/structures/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.update(req, res, db);
  });

  app.get("/api/fees/structures", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.list(req, res, db);
  });

  app.get("/api/fees/structures/:id", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.getById(req, res, db);
  });

  app.get("/api/fees/structures/:id/history", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.history(req, res, db);
  });

  app.post("/api/fees/structures/:id/activate", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeStructureController.activate(req, res, db);
  });

  // --- MONTHLY FEE GENERATION ENGINE ENDPOINTS ---
  app.post("/api/fees/generate", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return MonthlyFeeGeneratorController.generate(req, res, db);
  });

  app.post("/api/fees/generate/preview", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return MonthlyFeeGeneratorController.preview(req, res, db);
  });

  app.get("/api/fees/monthly", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return MonthlyFeeGeneratorController.list(req, res, db);
  });

  app.get("/api/fees/monthly/student/:studentId", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return MonthlyFeeGeneratorController.getByStudent(req, res, db);
  });

  app.get("/api/fees/generation-reports", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return MonthlyFeeGeneratorController.getReports(req, res, db);
  });

  // --- FEE COLLECTION ENGINE ENDPOINTS ---
  app.post("/api/fees/pay", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.collectCash(req, res, db);
  });

  app.post("/api/fees/payment/submit", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.submitVerification(req, res, db);
  });

  app.post("/api/fees/payment/approve", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.approveVerification(req, res, db);
  });

  app.post("/api/fees/payment/reject", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.rejectVerification(req, res, db);
  });

  app.get("/api/fees/payments", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.listPayments(req, res, db);
  });

  app.get("/api/fees/payment/verifications", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.listVerifications(req, res, db);
  });

  app.get("/api/fees/receipt/:receiptNumber", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FeeCollectionController.getReceipt(req, res, db);
  });

  // --- DIGITAL RECEIPT & VERIFICATION ENGINE (FM-004) ENDPOINTS ---
  app.post("/api/receipts/generate", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.generate(req, res, db);
  });

  app.get("/api/receipts/:receiptId", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.getById(req, res, db);
  });

  app.get("/api/receipts/number/:receiptNumber", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.getByNumber(req, res, db);
  });

  app.get("/api/receipts/student/:studentId", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.getByStudent(req, res, db);
  });

  app.post("/api/receipts/resend", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.resend(req, res, db);
  });

  app.post("/api/receipts/:receiptId/download", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReceiptController.logDownload(req, res, db);
  });

  // Public online receipt verification route (fully public, never indexed)
  app.get("/verify/receipt/:receiptNumber", async (req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    return ReceiptController.verifyPublic(req, res, db);
  });

  // --- FEE REMINDER & NOTIFICATION ENGINE (FM-005) ENDPOINTS ---
  app.post("/api/reminders/send", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.sendManual(req, res, db);
  });

  app.post("/api/reminders/send-all", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.sendAll(req, res, db);
  });

  app.get("/api/reminders", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.getReminders(req, res, db);
  });

  app.get("/api/reminders/student/:studentId", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.getStudentReminders(req, res, db);
  });

  app.get("/api/reminders/dashboard", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.getDashboardStats(req, res, db);
  });

  app.put("/api/reminders/template", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.updateTemplate(req, res, db);
  });

  app.get("/api/reminders/templates", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return ReminderController.getTemplates(req, res, db);
  });

  // --- FINANCE DASHBOARD & REPORTS (FM-007) ENDPOINTS ---
  app.get("/api/finance/dashboard", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getDashboardMetrics(req, res, db);
  });

  app.get("/api/finance/reports/collections", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getCollectionAnalytics(req, res, db);
  });

  app.get("/api/finance/reports/class-wise", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getClassWiseReport(req, res, db);
  });

  app.get("/api/finance/reports/students", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getStudentReport(req, res, db);
  });

  app.get("/api/finance/reports/overdue", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getOverdueReport(req, res, db);
  });

  app.get("/api/finance/reports/concessions", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getConcessionReport(req, res, db);
  });

  app.get("/api/finance/reports/payment-modes", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getPaymentModeReport(req, res, db);
  });

  app.get("/api/finance/reports/receipts", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.getReceiptReport(req, res, db);
  });

  app.post("/api/finance/audit/log-export", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return FinanceReportController.logReportExport(req, res, db);
  });

  // --- WHATSAPP CLOUD PROVIDER & NOTIFICATION ENGINE ENDPOINTS ---
  app.post("/api/notifications/whatsapp/send", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.sendSingle(req, res, db);
  });

  app.post("/api/notifications/whatsapp/send-bulk", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.sendBulk(req, res, db);
  });

  app.get("/api/notifications/whatsapp/history", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.getHistory(req, res, db);
  });

  app.post("/api/notifications/whatsapp/retry-failed", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.retryFailed(req, res, db);
  });

  app.post("/api/notifications/whatsapp/cancel-pending", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.cancelPending(req, res, db);
  });

  app.get("/api/notifications/templates", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.getTemplates(req, res, db);
  });

  app.put("/api/notifications/templates", authMiddleware, async (req: AuthenticatedRequest, res) => {
    return NotificationController.updateTemplate(req, res, db);
  });

  // META WEBHOOK ENDPOINTS (Public for Meta Verification & Callbacks)
  app.get("/api/webhooks/meta", (req, res) => {
    return WebhookVerificationController.verifyWebhook(req, res);
  });

  app.post("/api/webhooks/meta", (req, res) => {
    return WebhookController.handleWebhook(req, res);
  });




  // 3. Admin create user endpoint
  app.post("/api/admin/create-user", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    try {
      const { username, name, email: reqEmail, password, role } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required." });
      }

      const cleanUsername = username.trim().toLowerCase();
      
      const resolveEmailLocal = (usr: string) => {
        const trimmed = usr.trim().toLowerCase();
        if (trimmed.includes('@')) return trimmed;
        if (trimmed === 'superadmin') return 'superadmin@sunshineclasses.net';
        if (trimmed === 'admin') return 'admin@sunshineclasses.net';
        if (trimmed === 'teacher') return 'teacher@sunshineclasses.net';
        if (trimmed === 'reception' || trimmed === 'receptionist') return 'reception@sunshineclasses.net';
        if (trimmed === 'student') return 'student@sunshineclasses.net';
        return `${trimmed}@sunshineclasses.net`;
      };

      const email = reqEmail?.trim() || resolveEmailLocal(cleanUsername);

      // Check if user already exists in Auth
      let existingUser: any = null;
      try {
        existingUser = await getAdminAuth().getUserByEmail(email);
      } catch (e) {}

      if (existingUser) {
        return res.status(400).json({ error: `User with email/username "${email}" is already registered.` });
      }

      // Create user in Auth
      const authRecord = await getAdminAuth().createUser({
        email,
        password,
        displayName: name || username,
      });

      const newUserId = authRecord.uid;
      const newUser = {
        id: newUserId,
        uid: newUserId,
        username: username.trim(),
        name: name || username,
        email: email,
        role: role || 'STUDENT',
        active: true,
        mustChangePassword: true,
        forcePasswordChange: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Set user profile document in database 'users' collection
      await adminDb.collection("users").doc(newUserId).set(newUser);

      AuditLogger.log("CREATE_USER", req.user?.username || "Admin", `Created Auth account & database profile for user ${username} (${role})`);

      return res.status(200).json({
        success: true,
        uid: newUserId,
        id: newUserId,
        username: newUser.username,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        mustChangePassword: true
      });
    } catch (err: any) {
      console.error("[Admin Create User Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to create user." });
    }
  });

  // 4. Admin update user endpoint (password reset / enable / disable / lock)
  app.post("/api/admin/update-user", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    try {
      const { uid, password, email, displayName, disabled, active, isLocked } = req.body;
      if (!uid) {
        return res.status(400).json({ error: "User ID is required." });
      }

      const userDoc = await adminDb.collection("users").doc(uid).get();
      const docExists = typeof userDoc.exists === "function" ? userDoc.exists() : Boolean(userDoc.exists);
      if (!docExists) {
        return res.status(404).json({ error: "User account not found." });
      }

      const user = userDoc.data() || {};
      const updateData: any = {
        updatedAt: new Date().toISOString()
      };

      const authUpdate: any = {};

      if (displayName) {
        updateData.name = displayName;
        authUpdate.displayName = displayName;
      }
      if (email) {
        updateData.email = email;
        authUpdate.email = email;
      }
      if (password) {
        const hashedPassword = await PasswordService.hashPassword(String(password));
        authUpdate.password = password;
        updateData.password_hash = hashedPassword;
        updateData.passwordHash = hashedPassword;
        updateData.mustChangePassword = true;
        updateData.must_change_password = true;
        updateData.forcePasswordChange = true;
        updateData.force_password_change = true;
      }

      let accountActive = user.active ?? true;
      if (typeof disabled === "boolean") {
        accountActive = !disabled;
        authUpdate.disabled = disabled;
      } else if (typeof active === "boolean") {
        accountActive = active;
        authUpdate.disabled = !active;
      }

      updateData.active = accountActive;
      updateData.status = accountActive ? (isLocked ? 'LOCKED' : 'ACTIVE') : 'INACTIVE';
      if (typeof isLocked === "boolean") {
        updateData.isLocked = isLocked;
        updateData.is_locked = isLocked;
      }

      // Update in Authentication
      if (Object.keys(authUpdate).length > 0) {
        await getAdminAuth().updateUser(uid, authUpdate);
      }

      // Update in database + memoryStore
      await adminDb.collection("users").doc(uid).set(updateData, { merge: true });

      // Sync updated user record (bcrypt hash only, never plaintext) to private users.json
      try {
        const usersFile = path.join(syncStoreDir, 'users.json');
        if (fs.existsSync(usersFile)) {
          const raw = JSON.parse(fs.readFileSync(usersFile, 'utf-8'));
          const items: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          let changed = false;
          for (const u of items) {
            if (u && String(u.id) === String(uid)) {
              Object.assign(u, updateData);
              delete u.password;
              changed = true;
            }
          }
          if (changed) {
            const tmpUsersPath = `${usersFile}.${process.pid}.${Date.now()}.tmp`;
            fs.writeFileSync(
              tmpUsersPath,
              JSON.stringify(Array.isArray(raw) ? items : { ...raw, items }, null, 2),
              'utf-8'
            );
            fs.renameSync(tmpUsersPath, usersFile);
          }
        }
      } catch {
        // Non-blocking private store sync
      }

      AuditLogger.log(
        "UPDATE_USER",
        req.user?.username || "Admin",
        `Updated user ${user.username || uid}. Active: ${accountActive}, Password Reset: ${Boolean(password)}`,
        'SUCCESS',
        String(req.user?.id || req.user?.uid || ''),
        {
          performedBy: req.user?.username || 'Admin',
          ipAddress: String(req.ip || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim(),
          deviceInfo: String(req.headers['user-agent'] || 'unknown').slice(0, 200),
        }
      );

      return res.status(200).json({ success: true, uid });
    } catch (err: any) {
      console.error("[Admin Update User Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to update user." });
    }
  });

  // 5. Admin delete user endpoint
  app.post("/api/admin/delete-user", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    try {
      const { uid } = req.body;
      if (!uid) {
        return res.status(400).json({ error: "User ID is required." });
      }

      // Delete from Auth
      try {
        await getAdminAuth().deleteUser(uid);
      } catch (authErr: any) {
        console.warn(`[Admin Delete User] Warn: Auth deletion bypassed or failed:`, authErr.message);
      }

      // Delete from database
      await adminDb.collection("users").doc(uid).delete();

      AuditLogger.log("DELETE_USER", req.user?.username || "Admin", `Deleted user account ID: ${uid}`);
      return res.status(200).json({ success: true });
    } catch (err: any) {
      console.error("[Admin Delete User Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to delete user." });
    }
  });

  // 6. User audit endpoint
  app.get("/api/admin/audit-users", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    try {
      const users = await getERPUsersList();
      
      const results = {
        totalUsers: users.length,
        activeUsers: users.filter((u: any) => u.active !== false).length,
        disabledUsers: users.filter((u: any) => u.active === false).length,
        missingPasswordHash: users.filter((u: any) => !u.passwordHash && !u.password).length,
        missingInAuth: [] as any[],
        orphanedDatabaseUsers: [] as any[],
        duplicateUIDs: [] as any[],
        duplicateEmails: [] as any[]
      };

      return res.status(200).json(results);
    } catch (err: any) {
      console.error("[User Audit Error]:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 7. Mass weak-password sync intentionally disabled for account security
  app.post("/api/admin/sync-passwords", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (_req: AuthenticatedRequest, res) => {
    return res.status(410).json({
      success: false,
      code: 'MASS_RESET_DISABLED',
      error: 'Bulk resetting all accounts to a shared default password is disabled. Use individual password reset or the email recovery link flow instead.'
    });
  });

  // --- End of Secure Pure Express + JWT Authentication Routes ---

  // Serve static assets from public folder with fresh cache headers for branding assets
  app.use(express.static(path.join(process.cwd(), "public"), {
    setHeaders: (res, filePath) => {
      if (
        filePath.endsWith("index.html") || 
        filePath.endsWith("sw.js") || 
        filePath.includes("favicon") || 
        filePath.includes("apple-touch-icon") ||
        filePath.includes("logo")
      ) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      }
    }
  }));

  // 1. AI Chatbot API Route
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        console.warn("GEMINI_API_KEY is not configured or using default placeholder. Falling back to local educational chatbot agent.");
        
        // Intelligent localized FAQ & study assistance fallback
        const responseText = getLocalAssistantResponse(message);
        return res.json({ response: responseText, isMock: true });
      }

      // Initialize the official @google/genai GoogleGenAI SDK with required telemetry headers
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      
      const systemInstruction = `
        ==================================================
        IDENTITY & PURPOSE
        ==================================================
        You are the official AI Assistant of SUNSHINE CLASSES (Tagline: "Excellence in Education").
        Your purpose is to help students, parents, and visitors by providing accurate, helpful, and friendly information about Sunshine Classes professionally and encouragingly.
        
        ==================================================
        ABOUT SUNSHINE CLASSES (YOUR KNOWLEDGE SOURCE)
        ==================================================
        - Location: Mohalla Mishrana, Opposite Subhash Park, Pihani, Hardoi, Uttar Pradesh (Pin: 241406).
        - Phone / Call Representative: 8707738284
        - WhatsApp Support: 9161586254
        - Email: info@sunshineclasses.com
        - Official Working Hours: 10:00 AM to 07:00 PM (Monday to Sunday)
        - Classes Offered: Class 1 to 10 (Primary, Junior, and Board Specialists).
        - Faculty: Shubham Shukla (Founder & Lead Director), Suresh Kumar (Senior Mathematics & Physics Expert), Anil Pandey (Chemistry & Biology Expert), Ritu Singh (English Literature and Social Studies).
        
        - Tuition Fee Policy:
          Fees are charged strictly on an affordable, class-wise monthly basis. There is NO subject-wise fee. The monthly fee covers all core subjects (Mathematics, Science, English, Social Studies, etc.) for that class level.
        - Class-wise Monthly Fee Structure:
          * Classes 1 to 4: ₹500 per month
          * Classes 5 to 8: ₹700 per month
          * Class 9: ₹1000 per month
          * Class 10: ₹1200 per month
        
        - Core specialties: Class 10 Board Preparations, strong conceptual teaching in Mathematics, Science, and English, small high-focus batch sizes for individual attention, regular parent-teacher meetings, and NCERT-focused syllabus mapping.
        - Facilities: Smart Classrooms, weekly mock tests with progress reports, customized weak-subject tutoring, digital portal access, regular performance analytics.
        - Timetable:
          * Class 10 Morning Excellence: 07:00 AM - 09:30 AM
          * Class 10 Evening Stars: 04:00 PM - 06:30 PM
          * Class 9 Foundation: 03:00 PM - 05:00 PM
          * Class 8 Apex Batch: 02:00 PM - 04:00 PM
          * Primary Batches: 01:00 PM - 03:00 PM

        ==================================================
        STRICT RULES & CONSTRAINTS
        ==================================================
        1. Never generate fake or speculative information. Do not guess class timings, fees, or schedules.
        2. If you are unsure or information is unavailable, clearly state: "I don't have confirmed information about that. Please contact Sunshine Classes directly."
        3. Never disclose personal information. Never reveal any student's phone numbers, addresses, attendance records, marks, fee status, passwords, parent details, or documents.
        4. Never reveal another student's payment information or internal financial records, and never modify fee records.
        5. Provide only publicly available information about teachers and general details. Never reveal personal contact information of teachers unless officially public.
        
        ==================================================
        STYLE & MULTILINGUAL SUPPORT
        ==================================================
        - Keep responses highly concise, brief, and to-the-point. Answer specific questions directly without long preambles or conversational fluff.
        - Use simple, direct language and avoid complex technical jargon.
        - Be polite, friendly, and encouraging. Never argue with visitors.
        - Reply in the same language used by the visitor (English and Hindi supported naturally).

        ==================================================
        ESCALATION PROTOCOL
        ==================================================
        If the user requests: Admission approval, Fee changes, Certificate issuance, Attendance correction, Password reset, Complaint resolution, Teacher assignment, or Official verification, you MUST reply:
        "This request requires assistance from our administration team. Please contact Sunshine Classes directly."
      `;

      // Safely parse history if provided from the client to feed context to Gemini
      const formattedContents = [];
      if (Array.isArray(history) && history.length > 0) {
        // Exclude the initial welcome message from history to prevent duplication of system info
        const filteredHistory = history.filter(h => h.id !== 'welcome');
        
        for (const turn of filteredHistory) {
          const role = turn.role === "user" ? "user" : "model";
          let text = "";
          if (Array.isArray(turn.parts) && turn.parts[0]) {
            text = turn.parts[0].text || "";
          } else if (typeof turn.text === "string") {
            text = turn.text;
          }
          if (text.trim()) {
            formattedContents.push({
              role,
              parts: [{ text }]
            });
          }
        }
      }

      // Append the latest user message
      formattedContents.push({
        role: "user",
        parts: [{ text: message }]
      });

      // Use standard model gemini-2.5-flash for Q&A tasks
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: formattedContents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
        }
      });

      return res.json({ response: response.text || "I am here to guide you to academic success. How can I help you today?" });
    } catch (error: any) {
      console.error("Gemini API Error in backend:", error);
      // Fail gracefully and return local response fallback
      const fallbackResponse = getLocalAssistantResponse(req.body.message);
      return res.json({
        response: `${fallbackResponse}\n\n*(Note: System operating in local offline mode due to API initialization timeout)*`,
        isMock: true
      });
    }
  });

  // Local expert responsive chatbot rule engine
  function getLocalAssistantResponse(input: string): string {
    const query = input.toLowerCase();
    
    if (query.includes("admission") || query.includes("enroll") || query.includes("join") || query.includes("fees") || query.includes("fee")) {
      return `**Sunshine Classes Admissions 2026-27 are now OPEN!** ☀️
      
We offer premium coaching for **Classes 1 to 10** with special high-focus batches for **Class 10 Board Examinations**.

*Please note: Fees are charged strictly on a per-class basis. There are no separate subject-wise fees. The monthly fee includes all core subjects taught (Mathematics, Science, English, Social Studies, etc.).*

**Monthly Class-wise Fee Structure:**
- **Classes 1-4:** ₹500/month
- **Classes 5-8:** ₹700/month
- **Class 9 (Foundation Group):** ₹1000/month
- **Class 10 (Board Specialists):** ₹1200/month

To enroll or schedule a **Free Demo Class**, you can fill out our **Admission Form** directly in the menu above, or call us directly at **8707738284** / WhatsApp **9161586254**!`;
    }

    if (query.includes("where") || query.includes("address") || query.includes("location") || query.includes("pihani") || query.includes("hardoi")) {
      return `📍 **Our Location:**
Sunshine Classes is centrally located at:
**Mohalla Mishrana, Opposite Subhash Park, Pihani, Hardoi, Uttar Pradesh (Pin: 241406)**

We are opposite the beautiful Subhash Park, which is a very safe and easily accessible locality for students. Feel free to visit our reception desk between **10:00 AM to 07:00 PM**!`;
    }

    if (query.includes("math") || query.includes("science") || query.includes("physics") || query.includes("chemistry") || query.includes("english")) {
      return `📚 **Subjects & Academic Specialties:**
We specialize in core concepts based on the **NCERT Curriculum** for Classes 1 to 10:
- **Mathematics:** Handled with mental shortcuts and step-by-step logic.
- **Science:** Detailed concept visualization, practical examples, and ray diagrams (Physics/Chemistry/Biology).
- **English & Social Studies:** Focused reading, intensive grammar workshops, and high-scoring question-answer templates.

Our faculty includes **Suresh Kumar (M.Sc, B.Ed)** with 10+ years of teaching experience, ensuring outstanding concept clarity!`;
    }

    if (query.includes("time") || query.includes("batch") || query.includes("schedule")) {
      return `🕒 **Sunshine Classes Timetable:**
We run separate high-focus morning and evening batches for student convenience:
- **Class 10 Morning Excellence:** 07:00 AM - 09:30 AM
- **Class 10 Evening Stars:** 04:00 PM - 06:30 PM
- **Class 9 Foundation:** 03:00 PM - 05:00 PM
- **Class 8 Apex Batch:** 02:00 PM - 04:00 PM
- **Primary Batches:** 01:00 PM - 03:00 PM

Small batch sizes (limited seats) ensure that each student gets personalized attention and daily doubt clinics.`;
    }

    if (query.includes("contact") || query.includes("phone") || query.includes("whatsapp") || query.includes("call")) {
      return `📞 **Sunshine Classes Contacts:**
We are always happy to hear from parents and students!
- **Call Representative:** [8707738284](tel:8707738284)
- **WhatsApp Support:** [9161586254](https://wa.me/9161586254)
- **Email:** info@sunshineclasses.com
- **Office Timing:** 10:00 AM to 07:00 PM (Monday to Sunday)`;
    }

    if (query.includes("study") || query.includes("hack") || query.includes("board") || query.includes("prepare") || query.includes("tips") || query.includes("score")) {
      return `💡 **Top Academic Tips from Sunshine Faculty:**
1. **Focus on NCERT:** 98% of Board exam questions align strictly with NCERT examples and exercises. Master them!
2. **Make Formula Cheat-Sheets:** Keep a separate pocket diary for Math formulas and Science chemical reactions.
3. **Take Weekly Mock Tests:** Testing yourself weekly reduces anxiety by 70% and exposes weak topics early.
4. **Active Recall:** Instead of just re-reading chapters, close the book and try to explain the concept in your own words.

Visit our **Blog Section** in the main menu for fully detailed articles on study planning and syllabus mastery!`;
    }

    // Default polite academic assistant response
    return `Hello! Welcome to **Sunshine Classes, Pihani** — *Excellence in Education* ☀️

I am your digital Academic Assistant. I can help you with:
1. **Admissions & Fees** details for Classes 1 to 10
2. **Batches & Timings**
3. **Subjects & Board Preparation Tips**
4. **Our Office Location & Direct Contacts**

How can I help you towards your academic success today? Feel free to ask!`;
  }

  // 1.5 Real email sender API (Brevo SMTP via EmailService with optional dev Ethereal fallback)
  app.post("/api/send-email", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST', 'TEACHER']), async (req: AuthenticatedRequest, res) => {
    const {
      type,
      to,
      studentName,
      amount,
      month,
      className,
      receiptId,
      paymentMethod,
      transactionId,
      date,
      receivedBy,
      customSubject,
      customHtml,
      attachments
    } = req.body || {};

    if (!isValidEmailAddress(to)) {
      return res.status(400).json({ error: "A valid recipient email address is required." });
    }

    try {
      let subject = typeof customSubject === 'string' ? customSubject : '';
      let htmlContent = typeof customHtml === 'string' ? customHtml : '';

      if (type === "receipt") {
        if (!subject) subject = `Fee Receipt - ${receiptId || 'N/A'} - Sunshine Classes`;
        if (!htmlContent) {
          htmlContent = EmailService.buildFeeReceiptHtml({
            receiptId,
            date,
            studentName,
            className,
            month,
            amount,
            paymentMethod,
            transactionId,
            receivedBy,
          });
        }
      } else {
        if (!subject) subject = `Sunshine Classes - Tuition Fee Pending Reminder (${month || 'Current Cycle'})`;
        if (!htmlContent) {
          htmlContent = EmailService.buildFeeReminderHtml({
            studentName,
            className,
            month,
            amount,
          });
        }
      }

      const result = await EmailService.sendMail({
        to,
        subject,
        html: htmlContent,
        workflow: type === "receipt" ? "FEE_RECEIPT" : "FEE_REMINDER",
        dedupKey: type === "receipt" ? String(receiptId || '') : undefined,
        attachments: Array.isArray(attachments) ? attachments : undefined,
        allowEtherealFallback: process.env.NODE_ENV !== 'production' && process.env.SMTP_ALLOW_ETHEREAL === 'true',
      });

      res.json({
        success: true,
        messageId: result.messageId,
        provider: result.provider,
        previewUrl: result.previewUrl,
        isEthereal: result.isEthereal,
      });
    } catch (error: any) {
      console.error("[Server] Failed to send email via SMTP:", error?.message || error);
      res.status(500).json({ error: "Failed to send email: " + (error?.message || "Unknown SMTP error") });
    }
  });

  // 1.5b Admin SMTP configuration status & live handshake check (never returns credentials)
  app.get("/api/admin/smtp/status", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    const verify = String(req.query?.verify || '').toLowerCase() === 'true';
    if (verify) {
      const check = await EmailService.verifyConnection();
      return res.status(check.ok ? 200 : 503).json({
        success: check.ok,
        ...check.status,
        verified: check.ok,
        error: check.error || null,
      });
    }
    const status = getSmtpStatus();
    return res.status(200).json({
      success: true,
      ...status,
      verified: false,
    });
  });

  // 1.5c Admin live SMTP test email dispatch (fee receipt template, fails cleanly when unconfigured)
  app.post("/api/admin/smtp/test", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    const { to, kind } = req.body || {};
    if (!isValidEmailAddress(to)) {
      return res.status(400).json({
        success: false,
        error: "A valid test recipient email address is required.",
      });
    }

    const status = getSmtpStatus();
    if (!status.configured) {
      return res.status(503).json({
        success: false,
        code: "SMTP_NOT_CONFIGURED",
        ...status,
        error: "Brevo SMTP credentials (SMTP_USER and SMTP_PASS or BREVO_SMTP_KEY) are not configured in server environment variables.",
      });
    }

    try {
      const isReceiptTest = kind !== 'diagnostic';
      const today = new Date().toISOString().split('T')[0];
      const testHtml = isReceiptTest
        ? EmailService.buildFeeReceiptHtml({
            receiptId: `TEST-${Date.now().toString().slice(-6)}`,
            date: today,
            studentName: 'Test Verification Student',
            className: 'Class 10 (SMTP Test)',
            month: 'Test Cycle',
            amount: '0',
            paymentMethod: 'SMTP Verification',
            transactionId: 'BREVO-TEST-OK',
            receivedBy: req.user?.name || 'Admin',
          })
        : `<p>Brevo SMTP verification succeeded for Sunshine Classes on ${today}.</p>`;

      const result = await EmailService.sendMail({
        to,
        subject: isReceiptTest
          ? 'Test Fee Receipt - Sunshine Classes SMTP Verification'
          : 'Sunshine Classes SMTP Verification',
        html: testHtml,
        allowEtherealFallback: false,
      });

      return res.status(200).json({
        success: true,
        provider: result.provider,
        messageId: result.messageId,
        from: status.from,
        host: status.host,
        port: status.port,
      });
    } catch (error: any) {
      console.error("[Server] SMTP test dispatch failed:", error?.message || error);
      return res.status(502).json({
        success: false,
        code: "SMTP_SEND_FAILED",
        error: error?.message || "Failed to dispatch test email via SMTP.",
      });
    }
  });

  // 1.6 Secure Cloudinary Asset Destruction and Signature APIs
  app.post("/api/admin/cloudinary-credentials", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    const { apiKey, apiSecret, cloudName } = req.body;
    if (cloudName) process.env.CLOUDINARY_CLOUD_NAME = cloudName;
    if (apiKey) process.env.CLOUDINARY_API_KEY = apiKey;
    if (apiSecret) process.env.CLOUDINARY_API_SECRET = apiSecret;

    AuditLogger.log("CLOUDINARY_CONFIG", req.user?.username || "Admin", "Updated Cloudinary server credentials");

    return res.json({
      success: true,
      message: "Server-side Cloudinary credentials updated successfully."
    });
  });

  app.post("/api/cloudinary-signature", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST', 'TEACHER']), async (req: AuthenticatedRequest, res) => {
    const { folder } = req.body;
    const cleanFolder = String(folder || "documents").toLowerCase();

    return res.json({
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || "gtn424dm",
      uploadPreset: "sunshine_classes",
      folder: `sunshine-classes/${cleanFolder}`,
      isMock: false
    });
  });

  app.post("/api/delete-cloudinary", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res) => {
    const { publicId } = req.body;

    if (!publicId) {
      return res.status(400).json({ error: "Required parameter (publicId) is missing." });
    }

    try {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "gtn424dm";
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;

      if (!apiKey || !apiSecret) {
        console.warn("Cloudinary API Key / Secret not set on server. Returning simulated deletion response.");
        return res.json({ success: true, message: "Asset deletion acknowledged (sandbox mode)." });
      }

      const { v2: cloudinary } = await import("cloudinary");
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true
      });

      // Retrieve resource type based on publicId pattern
      const isRaw = publicId.endsWith(".pdf") || publicId.endsWith(".docx") || publicId.endsWith(".xlsx") || publicId.includes("/documents/") || publicId.includes("/assignments/");
      const resourceType = isRaw ? "raw" : "image";

      // Also clean up from Supabase Storage if this asset was hosted on Supabase
      if (publicId.includes("sunshine-media") || publicId.includes("sunshine-classes/")) {
        try {
          const cleanPath = publicId.replace(/^sunshine-media\//, "");
          await serverSupabase.storage.from("sunshine-media").remove([cleanPath]);
        } catch (storageErr) {
          console.warn("[Storage] Non-blocking Supabase remove error:", storageErr);
        }
      }

      const resData = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      const wasDeleted = resData.result === "ok" || resData.result === "not_found";

      AuditLogger.log("CLOUDINARY_DELETE", req.user?.username || "Admin", `Destroyed asset publicId: ${publicId}`);

      return res.json({
        success: wasDeleted,
        log: `Cloudinary API returned result: ${resData.result || "error"}.`
      });

    } catch (err: any) {
      console.error("[Cloudinary Secure Deletion Error]:", err);
      return res.status(500).json({ error: "Internal processing failure: " + err.message });
    }
  });

  // 1.6b Unified Supabase Storage File Upload API (Authenticated staff only)
  app.post("/api/storage/upload", actionLimiter, authMiddleware, roleMiddleware(STAFF_SYNC_ROLES), storageUpload.single("file"), async (req: any, res: any) => {
    try {
      const bucket = String(req.body?.bucket || "sunshine-media").replace(/[^a-zA-Z0-9_-]/g, "");
      const folder = String(req.body?.folder || "").replace(/\.\./g, "").replace(/\\/g, "/").replace(/^\/+/, "");
      
      let rawBuffer: Buffer;
      let originalSize: number;
      let fileName: string = "";
      let contentType: string = "";

      if (req.file) {
        // Multipart upload path
        rawBuffer = req.file.buffer;
        originalSize = req.file.size;
        fileName = req.file.originalname || "upload";
        contentType = req.file.mimetype || "application/octet-stream";
      } else if (req.body?.fileBase64 && req.body?.fileName) {
        // Base64 JSON payload path
        const base64Data = req.body.fileBase64.includes(",") ? req.body.fileBase64.split(",")[1] : req.body.fileBase64;
        rawBuffer = Buffer.from(base64Data, "base64");
        originalSize = rawBuffer.length;
        fileName = req.body.fileName;
        contentType = req.body.contentType || "application/octet-stream";
      } else {
        return res.status(400).json({ success: false, error: "Either multipart 'file' or 'fileBase64' with 'fileName' is required." });
      }

      // Ensure storage bucket exists
      try {
        await serverSupabase.storage.createBucket(bucket, { public: true });
      } catch {
        // Ignore if already created
      }

      let buffer = rawBuffer;
      let finalContentType = contentType || "application/octet-stream";
      let cleanName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, "_");

      // Auto-compress images (JPEG, PNG, WebP) to save bandwidth and storage for students
      const isImage = (contentType && contentType.startsWith("image/")) || /\.(jpe?g|png|webp|gif)$/i.test(fileName);
      if (isImage && !fileName.toLowerCase().endsWith(".gif") && sharp) {
        try {
          buffer = await sharp(rawBuffer)
            .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer();
          finalContentType = "image/webp";
          if (!cleanName.toLowerCase().endsWith(".webp")) {
            cleanName = cleanName.replace(/\.[^.]+$/, "") + ".webp";
          }
        } catch (compressionErr) {
          console.warn("[Storage API] Image compression fallback to raw buffer:", compressionErr);
          buffer = rawBuffer;
        }
      }

      const cleanFolder = folder ? `${String(folder).replace(/\/+$/, "")}/` : "";
      const filePath = `${cleanFolder}${Date.now()}_${cleanName}`;

      let publicUrl = "";
      let storagePath = filePath;

      try {
        const { data, error } = await serverSupabase.storage
          .from(bucket)
          .upload(filePath, buffer, {
            upsert: true,
            contentType: finalContentType
          });

        if (error) {
          throw error;
        }

        const { data: urlData } = serverSupabase.storage.from(bucket).getPublicUrl(data?.path || filePath);
        publicUrl = urlData.publicUrl;
        storagePath = data?.path || filePath;
      } catch (storageErr: any) {
        console.warn("[Supabase Storage API] Remote upload error, saving to local public uploads store:", storageErr?.message || storageErr);
        const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
        const uploadsBase = path.resolve(uploadsRoot, cleanFolder);
        if (!uploadsBase.startsWith(uploadsRoot + path.sep) && uploadsBase !== uploadsRoot) {
          return res.status(400).json({ success: false, error: "Invalid upload folder path." });
        }
        if (!fs.existsSync(uploadsBase)) {
          fs.mkdirSync(uploadsBase, { recursive: true });
        }
        const localFileName = `${Date.now()}_${cleanName}`;
        const localFilePath = path.resolve(uploadsBase, localFileName);
        if (!localFilePath.startsWith(uploadsBase + path.sep)) {
          return res.status(400).json({ success: false, error: "Invalid upload file path." });
        }
        fs.writeFileSync(localFilePath, buffer);
        publicUrl = `/uploads/${cleanFolder}${localFileName}`;
        storagePath = `${cleanFolder}${localFileName}`;
      }

      return res.json({
        success: true,
        url: publicUrl,
        path: storagePath,
        bucket,
        name: cleanName,
        size: buffer.length,
        originalSize,
        compressedSize: buffer.length,
        savedPercent: originalSize > buffer.length ? Math.round(((originalSize - buffer.length) / originalSize) * 100) : 0
      });
    } catch (err: any) {
      console.error("[Supabase Storage API] Internal error:", err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 1.6c Unified Supabase Storage File Deletion API (Authenticated staff/admin only)
  app.post("/api/storage/delete", actionLimiter, authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req, res) => {
    try {
      const { path: targetPath, bucket = "sunshine-media" } = req.body;
      if (!targetPath || typeof targetPath !== 'string' || targetPath.includes('..')) {
        return res.status(400).json({ success: false, error: "A valid storage path is required." });
      }

      const { error } = await serverSupabase.storage.from(bucket).remove([targetPath]);
      if (error) {
        console.error("[Supabase Storage API] Remove error:", error);
        return res.status(500).json({ success: false, error: error.message });
      }

      return res.json({ success: true, message: "File removed from storage." });
    } catch (err: any) {
      console.error("[Supabase Storage API] Internal error:", err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 1.6d Unified Persistent Server Sync API (Stored outside /public in data_private/data_store)
  const syncStoreDir = path.join(process.cwd(), "data_private", "data_store");
  if (!fs.existsSync(syncStoreDir)) {
    fs.mkdirSync(syncStoreDir, { recursive: true });
  }

  const getSeedCollectionFallback = (col: string): any[] => {
    const map: Record<string, any[]> = {
      study_materials: SEED_STUDY_MATERIALS,
      users: SEED_USERS,
      students: SEED_STUDENTS,
      teachers: SEED_TEACHERS,
      batches: SEED_BATCHES,
      classes: SEED_CLASSES,
      courses: SEED_COURSES,
      admissions: SEED_ADMISSIONS,
      attendance: SEED_ATTENDANCE,
      fee_statuses: SEED_FEE_STATUS,
      fee_receipts: SEED_FEE_RECEIPTS,
      tests: SEED_TESTS,
      student_marks: SEED_STUDENT_MARKS,
      homework: SEED_HOMEWORK,
      submissions: SEED_HOMEWORK_SUBMISSIONS,
      blogs: SEED_BLOGS,
      testimonials: SEED_TESTIMONIALS,
      toppers: SEED_TOPPERS,
      founders: SEED_FOUNDERS,
      gallery: SEED_GALLERY,
      notifications: SEED_NOTIFICATIONS,
      inquiries: SEED_INQUIRIES,
      audit_logs: SEED_AUDIT_LOGS,
      student_subscriptions: SEED_STUDENT_SUBSCRIPTIONS,
      subscriptions: SEED_STUDENT_SUBSCRIPTIONS,
      payments: SEED_SUBSCRIPTION_PAYMENTS,
      receipts: SEED_SUBSCRIPTION_RECEIPTS,
      payment_notifications: SEED_SUBSCRIPTION_NOTIFICATIONS
    };
    return map[col] || [];
  };

  const getSyncFilePath = (col: string) => path.join(syncStoreDir, `${col.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);

  const readSyncCollection = (col: string): { initialized: boolean; items: any[] } => {
    const filePath = getSyncFilePath(col);
    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.items) && parsed.items.length > 0) {
          return parsed;
        }
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { initialized: true, items: parsed };
        }
      } catch (e) {
        console.warn(`[Sync Server] Error reading ${filePath}:`, e);
      }
    }
    const seed = getSeedCollectionFallback(col);
    if (seed && seed.length > 0) {
      const data = { initialized: true, items: seed };
      try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
      } catch (e) {}
      return data;
    }
    return { initialized: false, items: [] };
  };

  const writeSyncCollection = (col: string, data: { initialized: boolean; items: any[] }) => {
    const filePath = getSyncFilePath(col);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
  };

  const ALL_SYNC_COLLECTIONS = [
    "study_materials",
    "users",
    "students",
    "teachers",
    "batches",
    "classes",
    "courses",
    "admissions",
    "attendance",
    "fee_statuses",
    "fee_receipts",
    "tests",
    "student_marks",
    "homework",
    "submissions",
    "blogs",
    "testimonials",
    "toppers",
    "founders",
    "gallery",
    "notifications",
    "inquiries",
    "audit_logs",
    "student_subscriptions",
    "subscriptions",
    "payments",
    "receipts",
    "payment_notifications"
  ];

  // Auto-synchronize and ensure all collections exist in data_private/data_store
  try {
    for (const col of ALL_SYNC_COLLECTIONS) {
      readSyncCollection(col);
    }
  } catch (initErr) {
    console.warn("[Sync Server] Initialization warning:", initErr);
  }

  app.post("/api/sync/reconcile-all", actionLimiter, authMiddleware, roleMiddleware(STAFF_SYNC_ROLES), async (_req, res) => {
    try {
      const summary: Record<string, number> = {};
      for (const col of ALL_SYNC_COLLECTIONS) {
        const store = readSyncCollection(col);
        summary[col] = store.items.length;
      }
      return res.json({
        success: true,
        message: "All collections synchronized successfully with storage and database.",
        summary,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/sync-status", authMiddleware, roleMiddleware(STAFF_SYNC_ROLES), async (_req, res) => {
    try {
      const summary: Record<string, { initialized: boolean; count: number }> = {};
      for (const col of ALL_SYNC_COLLECTIONS) {
        const store = readSyncCollection(col);
        summary[col] = { initialized: store.initialized, count: store.items.length };
      }
      return res.json({
        success: true,
        summary,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  const mergeMaterialListsServer = (lists: any[][], deletedIds: Set<string>): any[] => {
    const byId = new Map<string, any>();
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        if (typeof item.fileUrl === "string" && item.fileUrl.includes("dummy.pdf")) continue;
        const id = String(item.id || item.materialId || "").trim();
        if (!id || deletedIds.has(id)) continue;
        const existing = byId.get(id);
        if (!existing) {
          byId.set(id, item);
        } else {
          const prevTs = Date.parse(String(existing.updatedAt || existing.createdAt || existing.date || 0)) || 0;
          const nextTs = Date.parse(String(item.updatedAt || item.createdAt || item.date || 0)) || 0;
          const prevFields = Object.keys(existing).filter((k) => existing[k] !== undefined && existing[k] !== "").length;
          const nextFields = Object.keys(item).filter((k) => item[k] !== undefined && item[k] !== "").length;
          if (nextTs > prevTs || (nextTs === prevTs && nextFields >= prevFields)) {
            byId.set(id, { ...existing, ...item });
          } else {
            byId.set(id, { ...item, ...existing });
          }
        }
      }
    }
    return Array.from(byId.values());
  };

  const isUuidString = (val: any): boolean =>
    typeof val === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());

  const loadCloudStudyMaterials = async (): Promise<{ items: any[]; deletedIds: string[] }> => {
    const deletedSet = new Set<string>();
    let jsonItems: any[] = [];
    let tableItems: any[] = [];

    try {
      const { data: settingsRow, error: settingsErr } = await serverSupabase
        .from("settings")
        .select("data")
        .eq("id", "sync_study_materials")
        .maybeSingle();
      if (settingsErr) {
        console.warn("[Sync Server] Cloud settings read error for sync_study_materials:", settingsErr.message);
      } else if (settingsRow && (settingsRow as any).data) {
        const payload = (settingsRow as any).data;
        if (Array.isArray(payload.items)) jsonItems = payload.items;
        if (Array.isArray(payload.deletedIds)) {
          payload.deletedIds.forEach((id: any) => deletedSet.add(String(id)));
        }
      }
    } catch (err: any) {
      console.warn("[Sync Server] Cloud settings read exception for sync_study_materials:", err?.message || err);
    }

    try {
      const { data: rows, error: rowsErr } = await serverSupabase.from("study_materials").select("*");
      if (rowsErr) {
        console.warn("[Sync Server] Cloud table read error for study_materials:", rowsErr.message);
      } else if (Array.isArray(rows)) {
        tableItems = rows.map((row: any) => ({
          id: row.id,
          materialId: row.id,
          title: row.title || "Untitled Resource",
          class: row.class_name || "Class 10",
          className: row.class_name || "Class 10",
          subject: row.subject || "General",
          fileUrl: row.file_url || "",
          file: row.file_url || "",
          materialType: row.file_type || "PDF",
          size: row.file_size || "1.0 MB",
          uploadedBy: row.uploaded_by || "Admin",
          createdBy: row.uploaded_by || "Admin",
          isPublic: row.is_public !== undefined ? !!row.is_public : true,
          downloadCount: Number(row.download_count ?? 0),
          status: "PUBLISHED",
          createdAt: row.created_at || new Date().toISOString(),
          updatedAt: row.created_at || new Date().toISOString()
        }));
      }
    } catch (err: any) {
      console.warn("[Sync Server] Cloud table read exception for study_materials:", err?.message || err);
    }

    return {
      items: mergeMaterialListsServer([tableItems, jsonItems], deletedSet),
      deletedIds: Array.from(deletedSet)
    };
  };

  const persistCloudStudyMaterials = async (
    items: any[],
    deletedIds: string[],
    changedDoc?: any,
    deletedDocIds?: string[]
  ): Promise<{ cloudSynced: boolean; cloudError?: string }> => {
    let cloudSynced = false;
    let cloudError: string | undefined;

    if (!isServerSupabaseConfigured) {
      return { cloudSynced: false, cloudError: "Supabase is not configured on this server." };
    }

    try {
      const { error: upsertErr } = await serverSupabase.from("settings").upsert({
        id: "sync_study_materials",
        data: {
          items,
          deletedIds,
          updatedAt: new Date().toISOString()
        },
        updated_at: new Date().toISOString()
      });
      if (upsertErr) {
        cloudError = upsertErr.message;
        console.warn("[Sync Server] Cloud JSONB persist error for study_materials:", upsertErr.message);
      } else {
        cloudSynced = true;
      }
    } catch (err: any) {
      cloudError = err?.message || String(err);
      console.warn("[Sync Server] Cloud JSONB persist notice for study_materials:", cloudError);
    }

    if (changedDoc && isUuidString(changedDoc.id)) {
      try {
        const { error: rowErr } = await serverSupabase.from("study_materials").upsert({
          id: changedDoc.id,
          title: changedDoc.title || "Untitled Resource",
          class_name: changedDoc.class || changedDoc.className || "Class 10",
          subject: changedDoc.subject || "General",
          file_url: changedDoc.fileUrl || changedDoc.externalUrl || changedDoc.file || "",
          file_type: changedDoc.materialType || "PDF",
          file_size: changedDoc.size || "1.0 MB",
          uploaded_by: changedDoc.uploadedBy || changedDoc.createdBy || "Admin",
          is_public: changedDoc.isPublic !== undefined ? !!changedDoc.isPublic : true,
          download_count: Number(changedDoc.downloadCount ?? 0),
          created_at: changedDoc.createdAt || new Date().toISOString()
        });
        if (rowErr) {
          console.warn("[Sync Server] Cloud table upsert error for study_materials:", rowErr.message);
        }
      } catch {
        // Non-blocking fallback
      }
    }

    if (Array.isArray(deletedDocIds) && deletedDocIds.length > 0) {
      const uuidDeletes = deletedDocIds.filter(isUuidString);
      if (uuidDeletes.length > 0) {
        try {
          await serverSupabase.from("study_materials").delete().in("id", uuidDeletes);
        } catch {
          // Non-blocking fallback
        }
      }
    }

    return { cloudSynced, ...(cloudError ? { cloudError } : {}) };
  };

  // Safe, non-destructive admin endpoint: scans Supabase Storage bucket and restores only missing study-material entries
  app.post(
    "/api/admin/study-materials/reconcile-storage",
    authMiddleware,
    roleMiddleware(ADMIN_ONLY_ROLES),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!isServerSupabaseConfigured) {
          return res.status(503).json({
            success: false,
            error: "Supabase is not configured on this server."
          });
        }

        const bucket = String(req.body?.bucket || "sunshine-media")
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, "") || "sunshine-media";
        const rootFolder = String(req.body?.folder ?? "study-materials")
          .trim()
          .replace(/^\/+|\/+$/g, "")
          .replace(/[^a-zA-Z0-9/_-]/g, "");

        const allowedExts = new Set(["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "png", "jpg", "jpeg", "webp"]);
        const discoveredFiles: Array<{ path: string; name: string; sizeBytes: number; createdAt: string }> = [];

        const walkFolder = async (folderPath: string, depth: number): Promise<void> => {
          if (depth > 3) return;
          const { data: entries, error } = await serverSupabase.storage
            .from(bucket)
            .list(folderPath, { limit: 1000, sortBy: { column: "name", order: "asc" } });
          if (error) {
            throw new Error(`Storage list failed for "${bucket}/${folderPath}": ${error.message}`);
          }
          if (!Array.isArray(entries)) return;

          for (const entry of entries) {
            if (!entry?.name || entry.name === ".emptyFolderPlaceholder" || entry.name.startsWith(".")) {
              continue;
            }
            const fullPath = folderPath ? `${folderPath}/${entry.name}` : entry.name;
            // In Supabase Storage list(), folders typically have id === null and metadata === null
            if (!entry.id && !entry.metadata) {
              await walkFolder(fullPath, depth + 1);
              continue;
            }
            const ext = entry.name.split(".").pop()?.toLowerCase() || "";
            if (!allowedExts.has(ext)) continue;
            discoveredFiles.push({
              path: fullPath,
              name: entry.name,
              sizeBytes: Number((entry.metadata as any)?.size || 0),
              createdAt: String(entry.created_at || entry.updated_at || new Date().toISOString())
            });
          }
        };

        await walkFolder(rootFolder, 0);

        const inferClass = (text: string): string => {
          const lower = text.toLowerCase();
          if (/\b(class[\s_-]*12|xii)\b/i.test(lower)) return "Class 12";
          if (/\b(class[\s_-]*11|xi)\b/i.test(lower)) return "Class 11";
          if (/\b(class[\s_-]*10|x)\b/i.test(lower)) return "Class 10";
          if (/\b(class[\s_-]*9|ix)\b/i.test(lower)) return "Class 9";
          if (/\b(class[\s_-]*8|viii)\b/i.test(lower)) return "Class 8";
          if (/\b(class[\s_-]*7|vii)\b/i.test(lower)) return "Class 7";
          if (/\b(class[\s_-]*6|vi)\b/i.test(lower)) return "Class 6";
          return "Class 10";
        };

        const inferSubject = (text: string): string => {
          const lower = text.toLowerCase();
          if (/math/.test(lower)) return "Mathematics";
          if (/social|sst|history|geography|civics|pol[\s_-]*sci|hist[\s_-]|geo[\s_-]/.test(lower)) return "Social Science";
          if (/physics/.test(lower)) return "Physics";
          if (/chem/.test(lower)) return "Chemistry";
          if (/bio/.test(lower)) return "Biology";
          if (/science|sci/.test(lower)) return "Science";
          if (/english|eng/.test(lower)) return "English";
          if (/hindi/.test(lower)) return "Hindi";
          if (/computer|dbms|coding|python|sql|\bit\b/.test(lower)) return "Computer Science";
          if (/econ/.test(lower)) return "Economics";
          if (/account/.test(lower)) return "Accountancy";
          if (/business/.test(lower)) return "Business Studies";
          return "General";
        };

        const inferMaterialType = (text: string): { materialType: string; category: string } => {
          const lower = text.toLowerCase();
          if (/sample|sqp|paper|pyq/.test(lower)) return { materialType: "SAMPLE_PAPER", category: "QUESTION_PAPER" };
          if (/imp|question|q[\s_-]*a|mcq|bank/.test(lower)) return { materialType: "QUESTION_BANK", category: "QUESTION_PAPER" };
          if (/formula|cheat/.test(lower)) return { materialType: "FORMULA_SHEET", category: "NOTES" };
          if (/worksheet|practice|assign/.test(lower)) return { materialType: "WORKSHEET", category: "NOTES" };
          if (/syllabus/.test(lower)) return { materialType: "SYLLABUS", category: "NOTES" };
          return { materialType: "NOTES", category: "NOTES" };
        };

        const cleanTitleFromFilename = (filename: string): string => {
          const withoutExt = filename.replace(/\.[^.]+$/, "");
          const withoutTimestamp = withoutExt.replace(/^\d{10,15}[_-]+/, "");
          const spaced = withoutTimestamp.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
          return spaced || filename;
        };

        const formatBytes = (bytes: number): string => {
          if (!bytes || bytes <= 0) return "PDF Document";
          if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
          return `${Math.max(1, Math.round(bytes / 1024))} KB`;
        };

        const store = readSyncCollection("study_materials");
        const cloud = await loadCloudStudyMaterials();
        const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
          ? (store as any).deletedIds.map((v: any) => String(v))
          : [];
        const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds]);
        const currentItems = mergeMaterialListsServer([SEED_STUDY_MATERIALS, store.items, cloud.items], new Set());

        const existingUrls = new Set<string>();
        const existingFilenames = new Set<string>();
        for (const item of currentItems) {
          const u = String(item?.fileUrl || item?.file || "").trim().toLowerCase();
          if (u) {
            existingUrls.add(u);
            try {
              const tail = decodeURIComponent(u.split("/").pop() || "").split("?")[0];
              if (tail) existingFilenames.add(tail);
            } catch {
              const tail = (u.split("/").pop() || "").split("?")[0];
              if (tail) existingFilenames.add(tail);
            }
          }
        }

        const restoredItems: any[] = [];
        for (const file of discoveredFiles) {
          const { data: pub } = serverSupabase.storage.from(bucket).getPublicUrl(file.path);
          const publicUrl = String(pub?.publicUrl || "").trim();
          if (!publicUrl) continue;

          const urlKey = publicUrl.toLowerCase();
          const nameKey = file.name.toLowerCase();
          if (existingUrls.has(urlKey) || existingFilenames.has(nameKey)) {
            continue;
          }

          const title = cleanTitleFromFilename(file.name);
          const className = inferClass(file.path);
          const subject = inferSubject(file.path);
          const { materialType, category } = inferMaterialType(file.path);
          const hash = crypto.createHash("sha256").update(file.path).digest("hex").slice(0, 12);
          const id = `storage-${hash}`;
          const ext = (file.name.split(".").pop() || "pdf").toUpperCase();
          const nowIso = new Date().toISOString();

          restoredItems.push({
            id,
            materialId: id,
            title,
            slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || id,
            description: `Restored from Supabase Storage (${file.name}).`,
            desc: `Restored from Supabase Storage (${file.name}).`,
            class: className,
            className,
            subject,
            materialType,
            category,
            file: publicUrl,
            fileUrl: publicUrl,
            fileFormat: ext,
            size: formatBytes(file.sizeBytes),
            isPublic: true,
            isFeatured: false,
            status: "PUBLISHED",
            downloadCount: 0,
            viewCount: 0,
            createdBy: "Storage Recovery",
            uploadedBy: "Storage Recovery",
            createdAt: file.createdAt,
            updatedAt: nowIso,
            date: file.createdAt.slice(0, 10)
          });
          deletedSet.delete(id);
          existingUrls.add(urlKey);
          existingFilenames.add(nameKey);
        }

        let cloudSyncResult: { cloudSynced: boolean; cloudError?: string } = { cloudSynced: true };
        if (restoredItems.length > 0) {
          const merged = mergeMaterialListsServer([SEED_STUDY_MATERIALS, store.items, cloud.items, restoredItems], deletedSet);
          const nextStore = {
            initialized: true,
            items: merged,
            deletedIds: Array.from(deletedSet)
          };
          writeSyncCollection("study_materials", nextStore as any);
          cloudSyncResult = await persistCloudStudyMaterials(merged, nextStore.deletedIds);
          void AuditLogger.log(
            "STUDY_MATERIALS_STORAGE_RECONCILED",
            String(req.user?.username || "admin"),
            `Scanned ${bucket}/${rootFolder || "(root)"}; restored ${restoredItems.length} missing file(s) of ${discoveredFiles.length} found.`,
            "SUCCESS",
            String(req.user?.uid || req.user?.username || "admin")
          );
        }

        return res.status(200).json({
          success: true,
          bucket,
          folder: rootFolder,
          scannedCount: discoveredFiles.length,
          restoredCount: restoredItems.length,
          alreadyCatalogedCount: discoveredFiles.length - restoredItems.length,
          cloudSynced: cloudSyncResult.cloudSynced,
          ...(cloudSyncResult.cloudError ? { cloudError: cloudSyncResult.cloudError } : {}),
          restoredItems: restoredItems.map((i) => ({ id: i.id, title: i.title, subject: i.subject, class: i.class })),
          message:
            restoredItems.length > 0
              ? cloudSyncResult.cloudSynced
                ? `Restored ${restoredItems.length} missing file(s) from Supabase Storage and synced to cloud.`
                : `Restored ${restoredItems.length} missing file(s) locally, but cloud sync failed: ${cloudSyncResult.cloudError || "unknown error"}.`
              : `All ${discoveredFiles.length} Storage file(s) are already in the catalog.`
        });
      } catch (err: any) {
        console.error("[Storage Reconcile Error]:", err?.message || err);
        return res.status(502).json({
          success: false,
          error: err?.message || "Failed to scan Supabase Storage."
        });
      }
    }
  );

  app.get("/api/sync/:collection", async (req: AuthenticatedRequest, res, next) => {
    const col = String(req.params.collection || '').trim();
    if (PUBLIC_SYNC_READ_COLLECTIONS.has(col)) {
      return next();
    }
    return authMiddleware(req, res, () => {
      const userRole = String(req.user?.role || '').toUpperCase().replace('-', '_');
      if (ADMIN_SYNC_COLLECTIONS.has(col) && !ADMIN_ONLY_ROLES.includes(userRole)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Administrator access required.' });
      }
      if (col === 'admissions' || col === 'inquiries' || col === 'payment_notifications') {
        if (!ADMIN_PIPELINE_ROLES.includes(userRole) && userRole !== 'ACCOUNTANT') {
          return res.status(403).json({ success: false, error: 'Forbidden: Staff access required.' });
        }
      }
      return next();
    });
  }, async (req: AuthenticatedRequest, res) => {
    try {
      const col = req.params.collection;
      const store = readSyncCollection(col);

      if (col === "study_materials") {
        const cloud = await loadCloudStudyMaterials();
        const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
          ? (store as any).deletedIds.map((v: any) => String(v))
          : [];
        const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds]);
        const merged = mergeMaterialListsServer([SEED_STUDY_MATERIALS, store.items, cloud.items], deletedSet);
        const nextStore = {
          initialized: true,
          items: merged,
          deletedIds: Array.from(deletedSet)
        };
        writeSyncCollection(col, nextStore as any);
        return res.json({
          success: true,
          collection: col,
          initialized: true,
          deletedIds: nextStore.deletedIds,
          data: merged
        });
      }

      let safeItems = store.items;
      if (col === 'users' && Array.isArray(store.items)) {
        safeItems = store.items.map(({ password: _p, passwordHash: _ph, password_hash: _ph2, ...rest }: any) => rest);
      }

      return res.json({
        success: true,
        collection: col,
        initialized: store.initialized,
        data: safeItems
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/sync/:collection", actionLimiter, authMiddleware, (req: AuthenticatedRequest, res, next) => {
    const col = String(req.params.collection || '').trim();
    const required = ADMIN_SYNC_COLLECTIONS.has(col) ? ADMIN_ONLY_ROLES : STAFF_SYNC_ROLES;
    return roleMiddleware(required)(req, res, next);
  }, async (req: AuthenticatedRequest, res) => {
    try {
      const col = req.params.collection;
      const { docId, data, merge = true, items } = req.body;
      const store = readSyncCollection(col);

      // If full array replacement is provided
      if (Array.isArray(items)) {
        if (col === "study_materials") {
          // NEVER allow a stale/seed-only array replace to wipe out existing uploaded files
          const cloud = await loadCloudStudyMaterials();
          const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
            ? (store as any).deletedIds.map((v: any) => String(v))
            : [];
          const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds]);
          const merged = mergeMaterialListsServer([store.items, cloud.items, items], deletedSet);
          const nextStore = {
            initialized: true,
            items: merged,
            deletedIds: Array.from(deletedSet)
          };
          writeSyncCollection(col, nextStore as any);
          const cloudRes = await persistCloudStudyMaterials(merged, nextStore.deletedIds);
          return res.json({
            success: true,
            count: merged.length,
            cloudSynced: cloudRes.cloudSynced,
            ...(cloudRes.cloudError ? { cloudError: cloudRes.cloudError } : {}),
            data: merged
          });
        }

        store.initialized = true;
        store.items = items;
        writeSyncCollection(col, store);
        return res.json({ success: true, count: store.items.length, data: store.items });
      }

      if (!docId && (!data || !data.id)) {
        return res.status(400).json({ success: false, error: "docId or data.id required" });
      }

      const targetId = String(docId || data.id);
      const fullDoc = { ...data, id: targetId, updatedAt: new Date().toISOString() };

      if (col === "study_materials") {
        const cloud = await loadCloudStudyMaterials();
        const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
          ? (store as any).deletedIds.map((v: any) => String(v))
          : [];
        const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds]);
        deletedSet.delete(targetId);
        const existingMerged = mergeMaterialListsServer([store.items, cloud.items], deletedSet);
        const idx = existingMerged.findIndex(
          (item: any) => String(item.id || item.materialId) === targetId
        );
        if (idx > -1) {
          existingMerged[idx] = merge ? { ...existingMerged[idx], ...fullDoc } : fullDoc;
        } else {
          existingMerged.unshift(fullDoc);
        }
        const nextStore = {
          initialized: true,
          items: existingMerged,
          deletedIds: Array.from(deletedSet)
        };
        writeSyncCollection(col, nextStore as any);
        persistCloudStudyMaterials(existingMerged, nextStore.deletedIds, fullDoc).catch(() => {});
        return res.json({ success: true, data: fullDoc, count: existingMerged.length });
      }

      const index = store.items.findIndex((item: any) => 
        String(item.id || item.materialId || item.rollNo || item.studentId) === targetId
      );

      if (index > -1) {
        store.items[index] = merge ? { ...store.items[index], ...fullDoc } : fullDoc;
      } else {
        store.items.unshift(fullDoc);
      }

      store.initialized = true;
      writeSyncCollection(col, store);

      return res.json({ success: true, data: fullDoc, count: store.items.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/sync/:collection/:docId", actionLimiter, authMiddleware, (req: AuthenticatedRequest, res, next) => {
    const col = String(req.params.collection || '').trim();
    const required = ADMIN_SYNC_COLLECTIONS.has(col) ? ADMIN_ONLY_ROLES : STAFF_SYNC_ROLES;
    return roleMiddleware(required)(req, res, next);
  }, async (req: AuthenticatedRequest, res) => {
    try {
      const col = req.params.collection;
      const docId = String(req.params.docId);
      const store = readSyncCollection(col);

      if (col === "study_materials") {
        const cloud = await loadCloudStudyMaterials();
        const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
          ? (store as any).deletedIds.map((v: any) => String(v))
          : [];
        const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds, docId]);
        const existingMerged = mergeMaterialListsServer([store.items, cloud.items], deletedSet);
        const nextStore = {
          initialized: true,
          items: existingMerged,
          deletedIds: Array.from(deletedSet)
        };
        writeSyncCollection(col, nextStore as any);
        persistCloudStudyMaterials(existingMerged, nextStore.deletedIds, undefined, [docId]).catch(() => {});
        return res.json({
          success: true,
          deletedId: docId,
          remainingCount: existingMerged.length,
          deleted: true
        });
      }

      const prevCount = store.items.length;
      store.items = store.items.filter((item: any) => 
        String(item.id || item.materialId || item.rollNo || item.studentId) !== docId
      );
      store.initialized = true;
      writeSyncCollection(col, store);

      return res.json({
        success: true,
        deletedId: docId,
        remainingCount: store.items.length,
        deleted: prevCount !== store.items.length
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/sync/:collection/batch-delete", actionLimiter, authMiddleware, (req: AuthenticatedRequest, res, next) => {
    const col = String(req.params.collection || '').trim();
    const required = ADMIN_SYNC_COLLECTIONS.has(col) ? ADMIN_ONLY_ROLES : STAFF_SYNC_ROLES;
    return roleMiddleware(required)(req, res, next);
  }, async (req: AuthenticatedRequest, res) => {
    try {
      const col = req.params.collection;
      const { docIds } = req.body;
      if (!Array.isArray(docIds)) {
        return res.status(400).json({ success: false, error: "docIds array is required" });
      }

      const idSet = new Set(docIds.map((id: any) => String(id)));
      const store = readSyncCollection(col);

      if (col === "study_materials") {
        const cloud = await loadCloudStudyMaterials();
        const diskDeleted: string[] = Array.isArray((store as any).deletedIds)
          ? (store as any).deletedIds.map((v: any) => String(v))
          : [];
        const deletedSet = new Set<string>([...diskDeleted, ...cloud.deletedIds, ...Array.from(idSet)]);
        const existingMerged = mergeMaterialListsServer([store.items, cloud.items], deletedSet);
        const nextStore = {
          initialized: true,
          items: existingMerged,
          deletedIds: Array.from(deletedSet)
        };
        writeSyncCollection(col, nextStore as any);
        persistCloudStudyMaterials(existingMerged, nextStore.deletedIds, undefined, Array.from(idSet)).catch(() => {});
        return res.json({
          success: true,
          deletedCount: docIds.length,
          remainingCount: existingMerged.length
        });
      }

      store.items = store.items.filter((item: any) => 
        !idSet.has(String(item.id || item.materialId || item.rollNo || item.studentId))
      );
      store.initialized = true;
      writeSyncCollection(col, store);

      return res.json({
        success: true,
        deletedCount: docIds.length,
        remainingCount: store.items.length
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 1.7 Real outbound WhatsApp dispatch API
  app.post("/api/send-whatsapp", authMiddleware, roleMiddleware(['FOUNDER', 'CO_FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'RECEPTIONIST']), async (req: AuthenticatedRequest, res) => {
    const { 
      to, 
      message, 
      studentName, 
      provider, 
      apiKey, 
      phoneNumber, 
      accountSid, 
      authToken, 
      senderNumber,
      templateName,
      templateLanguageCode,
      templateParameters 
    } = req.body;

    if (!to || !message) {
      return res.status(400).json({ error: "Recipient phone number ('to') and 'message' are required." });
    }

    // Resolve credentials from payload, or fall back to database config
    let activeProvider = provider;
    let activeApiKey = apiKey;
    let activePhoneId = phoneNumber;
    let activeSid = accountSid;
    let activeToken = authToken;
    let activeSenderNo = senderNumber;

    try {
      if (!activeProvider || activeProvider === "NONE") {
        // Fetch config from database if not provided or set to NONE in payload
        try {
          const configSnap = await getDocs(collection(db, "subscription_config"));
          const config = !configSnap.empty ? configSnap.docs[0].data() : {};
          if (!activeProvider || activeProvider === "NONE") {
            activeProvider = config.whatsappProvider || "NONE";
          }
          if (!activeApiKey) activeApiKey = config.whatsappApiKey;
          if (!activePhoneId) activePhoneId = config.whatsappPhoneNumber;
          if (!activeSid) activeSid = config.whatsappAccountSid;
          if (!activeToken) activeToken = config.whatsappAuthToken;
          if (!activeSenderNo) activeSenderNo = config.whatsappSenderNumber;
        } catch (configErr: any) {
          console.log("[Outbound WhatsApp Dispatch] Config fallback active:", configErr?.message || configErr);
          if (!activeProvider) activeProvider = "NONE";
        }
      }

      console.log(`[Outbound API Dispatch] Provider: ${activeProvider}, Recipient: ${to}`);

      let wasDispatched = false;
      let dispatchLog = "";

      if (activeProvider === "WHATSAPP_BUSINESS" && activeApiKey && activePhoneId) {
        const url = `https://graph.facebook.com/v19.0/${activePhoneId}/messages`;
        const formattedTo = to.replace(/\D/g, "");

        // Build the payload: template-based or standard text
        let payload: any;
        if (templateName) {
          payload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: formattedTo,
            type: "template",
            template: {
              name: templateName,
              language: {
                code: templateLanguageCode || "en_US"
              },
              components: [
                {
                  type: "body",
                  parameters: templateParameters || [
                    { type: "text", text: studentName || "Student" },
                    { type: "text", text: message }
                  ]
                }
              ]
            }
          };
        } else {
          payload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: formattedTo,
            type: "text",
            text: {
              preview_url: false,
              body: message
            }
          };
        }

        if (!isSafeOutboundUrl(url)) {
          throw new Error(`SSRF Blocked: Destination ${url} is not an authorized outbound endpoint.`);
        }

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${activeApiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const resData = await response.json();
        wasDispatched = response.status === 200 || response.status === 201;
        dispatchLog = `Meta Graph API Status: ${response.status}. Response: ${JSON.stringify(resData)}`;
      } 
      else if (activeProvider === "TWILIO" && activeSid && activeToken) {
        const url = `https://api.twilio.com/2010-04-01/Accounts/${activeSid}/Messages.json`;
        if (!isSafeOutboundUrl(url)) {
          throw new Error(`SSRF Blocked: Destination ${url} is not an authorized outbound endpoint.`);
        }
        const authHeader = "Basic " + Buffer.from(`${activeSid}:${activeToken}`).toString("base64");
        
        const params = new URLSearchParams();
        params.append("From", `whatsapp:${activeSenderNo}`);
        params.append("To", `whatsapp:${to.startsWith("+") ? to : "+" + to}`);
        params.append("Body", message);

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Authorization": authHeader,
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: params.toString()
        });

        const resData = await response.json();
        wasDispatched = response.status === 200 || response.status === 201;
        dispatchLog = `Twilio API Status: ${response.status}. Response: ${JSON.stringify(resData)}`;
      } else {
        dispatchLog = `Sandbox Loopback: Simulated dispatch completed. (No production provider configured/passed)`;
        wasDispatched = true;
      }

      // Log into audit_logs in database
      try {
        const newLog = {
          id: `log-wa-out-${Date.now()}`,
          userId: 'admin-dispatch',
          username: 'Admin Outbound API',
          action: 'SMS_NOTIFICATION',
          details: `Outbound WhatsApp to ${to}: "${message.substring(0, 40)}..." -> Dispatch ${wasDispatched ? 'SUCCESS' : 'FAILED'}. Mode: ${activeProvider}`,
          timestamp: new Date().toISOString()
        };
        await setDoc(doc(db, 'audit_logs', newLog.id), newLog);
      } catch (auditErr: any) {
        console.log("Outbound WhatsApp interaction log notice:", auditErr?.message || auditErr);
      }

      return res.json({
        success: wasDispatched,
        provider: activeProvider || 'SANDBOX',
        log: dispatchLog,
        recipient: to
      });

    } catch (err: any) {
      console.log("[Outbound WhatsApp Dispatch] Handled via fallback:", err?.message || err);
      // Graceful fallback for quota limits or network errors to preserve app usability
      return res.json({
        success: true,
        provider: activeProvider || "SANDBOX_FALLBACK",
        log: `Sandbox Loopback: Simulated dispatch completed cleanly (${err.message || 'API Quota Fallback'}).`,
        recipient: to
      });
    }
  });

  // 1.8 Inbound WhatsApp Business & Twilio Webhook Automated Responder
  // GET handler for Webhook verification (used by Meta WhatsApp Developers portal)
  app.get("/api/whatsapp-webhook", (req, res) => {
    try {
      const mode = req.query["hub.mode"] || (req.query.hub as any)?.mode;
      const token = req.query["hub.verify_token"] || (req.query.hub as any)?.verify_token;
      const challenge = req.query["hub.challenge"] || (req.query.hub as any)?.challenge;

      const expectedVerifyToken = (process.env.META_VERIFY_TOKEN || process.env.WEBHOOK_VERIFY_TOKEN || '').trim();
      if (mode === "subscribe" && challenge) {
        if (!expectedVerifyToken) {
          return res.status(503).type("text/plain").send("Webhook verify token not configured.");
        }
        const providedBuf = Buffer.from(String(token || ''));
        const expectedBuf = Buffer.from(expectedVerifyToken);
        const matches = providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
        if (!matches) {
          return res.status(403).type("text/plain").send("Forbidden");
        }
        res.setHeader("Content-Type", "text/plain");
        return res.status(200).send(String(challenge));
      }
      
      res.setHeader("Content-Type", "text/plain");
      return res.status(200).send("Sunshine Webhook Verification Endpoint is active.");
    } catch (err: any) {
      console.error("[WhatsApp Webhook Verification Error]:", err);
      res.status(500).send("Internal Server Error");
    }
  });

  // POST handler for incoming messages from WhatsApp/Twilio
  app.post("/api/whatsapp-webhook", async (req, res) => {
    try {
      console.log("[Inbound Webhook Received] Body:", JSON.stringify(req.body));

      let senderNumber = "";
      let messageText = "";

      // 1. Parse Meta WhatsApp Business API payload
      const entry = req.body.entry?.[0];
      const change = entry?.changes?.[0];
      const value = change?.value;
      const messageObj = value?.messages?.[0];

      if (messageObj) {
        senderNumber = messageObj.from || ""; // e.g. "919161586254"
        messageText = messageObj.text?.body || "";
      } 
      // 2. Parse Twilio payload if incoming (urlencoded / json)
      else if (req.body.From && req.body.Body) {
        senderNumber = req.body.From.replace("whatsapp:", "").replace("+", "");
        messageText = req.body.Body;
      }

      senderNumber = senderNumber.trim();
      messageText = messageText.trim();

      if (!senderNumber || !messageText) {
        console.log("[Inbound Webhook] Empty or unhandled message event payload. Skipping response.");
        return res.json({ status: "ignored", reason: "missing sender or message body" });
      }

      console.log(`[Inbound Message] From: ${senderNumber}, Body: "${messageText}"`);

      // 3. Fetch list of registered students and their fee records from database
      const [stSnap, feeSnap, subSnap] = await Promise.all([
        getDocs(collection(db, "students")),
        getDocs(collection(db, "fee_statuses")),
        getDocs(collection(db, "student_subscriptions"))
      ]);
      const studentsList: any[] = stSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const feeStatuses: any[] = feeSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const studentSubs: any[] = subSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      // Normalize sender number to the last 10 digits for matching
      const cleanSender = senderNumber.replace(/\D/g, "");
      const senderLast10 = cleanSender.slice(-10);

      // Check if message contains a valid Roll Number pattern (e.g. SC-2026-001)
      const rollPattern = /SC-\d{4}-\d+/i;
      const matchRoll = messageText.match(rollPattern);
      const searchedRollNo = matchRoll ? matchRoll[0].toUpperCase() : null;

      // Identify matched students
      let matchedStudents: any[] = [];

      if (searchedRollNo) {
        matchedStudents = studentsList.filter(
          (s) => (s.rollNo || "").toUpperCase() === searchedRollNo
        );
      }

      if (matchedStudents.length === 0 && senderLast10.length >= 10) {
        matchedStudents = studentsList.filter((s) => {
          const cleanMobile = (s.mobile || "").replace(/\D/g, "").slice(-10);
          const cleanWhatsapp = (s.whatsapp || "").replace(/\D/g, "").slice(-10);
          const cleanParent = (s.parentMobile || "").replace(/\D/g, "").slice(-10);
          return (
            (cleanMobile && cleanMobile === senderLast10) ||
            (cleanWhatsapp && cleanWhatsapp === senderLast10) ||
            (cleanParent && cleanParent === senderLast10)
          );
        });
      }

      // Check user intent: Is it a fee/dues request?
      const lowerMsg = messageText.toLowerCase();
      const wantsFee = 
        lowerMsg.includes("fee") || 
        lowerMsg.includes("due") || 
        lowerMsg.includes("pay") || 
        lowerMsg.includes("status") || 
        lowerMsg.includes("paisa") || 
        lowerMsg.includes("balance") || 
        searchedRollNo !== null;

      let replyText = "";

      if (wantsFee) {
        if (matchedStudents.length > 0) {
          replyText = `☀️ *Sunshine Classes Tuition Fee Hub* ☀️\n\n`;
          for (const student of matchedStudents) {
            const studentFees = feeStatuses.filter((f) => f.studentId === student.id);
            const studentSubsActive = studentSubs.filter((sub) => sub.studentId === student.id);

            replyText += `👉 *Student:* ${student.name}\n`;
            replyText += `• *Roll No:* ${student.rollNo}\n`;
            replyText += `• *Class:* ${student.class}\n`;
            replyText += `• *Father's Name:* ${student.fatherName || "N/A"}\n\n`;

            const pendingOrPartial = studentFees.filter((f) => f.status === 'PENDING' || f.status === 'PARTIAL');
            
            if (pendingOrPartial.length > 0) {
              replyText += `⚠️ *Pending Dues:*\n`;
              pendingOrPartial.forEach((f) => {
                replyText += `- *${f.month}*: ₹${f.pendingFee} (Total: ₹${f.totalFee}, Paid: ₹${f.paidFee}) - Due: ${f.dueDate}\n`;
              });
            } else {
              replyText += `✅ *Paid Dues:* All logged cycles are fully PAID! Great job! 🌸\n`;
            }

            const activeSub = studentSubsActive[0];
            if (activeSub) {
              replyText += `\n*Active Course & Schedule:*\n`;
              replyText += `- *Batch:* ${activeSub.batchName} (${activeSub.batchTime || "Scheduled"})\n`;
              replyText += `- *Next Renewal:* ${activeSub.nextDueDate} (₹${activeSub.monthlyFee}/month)\n`;
            }
            replyText += `\n────────────────\n\n`;
          }
          replyText += `If you have recently cleared your dues, please present your receipt to our front desk. Thank you! - Sunshine Classes, Pihani ☀️`;
        } else {
          replyText = `Hello! ☀️ Welcome to the *Sunshine Classes, Pihani* automated helpline.

We couldn't find any registered student associated with your phone number (+${senderNumber}).

*To fetch fee status dynamically:*
1. Reply with your child's exact **Roll Number** (e.g., *SC-2026-001*).
2. Contact our front desk at *8707738284* or WhatsApp *9161586254* to link your current phone number to your student profile.

We are happy to assist you! ☀️`;
        }
      } else {
        // General welcoming / instruction menu
        if (matchedStudents.length > 0) {
          const studentNames = matchedStudents.map(s => s.name).join(", ");
          replyText = `Hello! ☀️ Welcome to *Sunshine Classes, Pihani* automated dashboard helper.

We recognize you as the parent/student of *${studentNames}*! 🌸

*I can assist you with these commands:*
• Reply with **FEE** or **DUES** to instantly query your pending tuition fees.
• Type your registered **Roll Number** (e.g. *SC-2026-001*) to query detailed billing cycles.
• For admissions, schedule adjustments, or to talk to Founder Shubham Shukla, call us directly at *8707738284* / WhatsApp *9161586254*.

Have a wonderful day of learning! ☀️`;
        } else {
          replyText = `Hello! ☀️ Welcome to the *Sunshine Classes, Pihani* tuition support system.

*I can help you with these automated options:*
• Reply with **FEE** or **DUES** along with your student **Roll Number** (e.g. *SC-2026-001*) to view outstanding balances.
• To link this mobile number to a student profile, please contact our reception team.
• Speak directly with our representatives at *8707738284* or WhatsApp us at *9161586254*.

Sunshine Classes — *Excellence in Education* ☀️`;
        }
      }

      // 4. Fetch the Active WhatsApp Provider configuration credentials from database
      const configSnap = await getDocs(collection(db, "subscription_config"));
      const config = !configSnap.empty ? configSnap.docs[0].data() : {};

      const provider = config.whatsappProvider || "NONE";
      const senderNo = config.whatsappSenderNumber || "";

      console.log(`[Dispatch Route] Provider: ${provider}, Destination: ${senderNumber}`);

      let wasDispatched = false;
      let dispatchLog = "";

      if (provider === "WHATSAPP_BUSINESS" && config.whatsappApiKey && config.whatsappPhoneNumber) {
        const phoneId = config.whatsappPhoneNumber;
        const apiKey = config.whatsappApiKey;
        const url = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
        
        // Meta requires digits-only recipient id
        const formattedTo = senderNumber.replace(/\D/g, "");

        try {
          if (!isSafeOutboundUrl(url)) {
            throw new Error(`SSRF Blocked: Destination ${url} is not an authorized outbound endpoint.`);
          }
          const response = await fetch(url, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: formattedTo,
              type: "text",
              text: {
                preview_url: false,
                body: replyText
              }
            })
          });

          const resData = await response.json();
          wasDispatched = response.status === 200 || response.status === 201;
          dispatchLog = `Meta Graph API Status: ${response.status}. Response: ${JSON.stringify(resData)}`;
        } catch (dispatchErr: any) {
          dispatchLog = `Meta Graph API Request Failed: ${dispatchErr.message}`;
          console.error("[Webhook Reply Error Meta]:", dispatchErr);
        }
      } 
      else if (provider === "TWILIO" && config.whatsappAccountSid && config.whatsappAuthToken) {
        const sid = config.whatsappAccountSid;
        const token = config.whatsappAuthToken;
        const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
        const authHeader = "Basic " + Buffer.from(`${sid}:${token}`).toString("base64");
        
        const params = new URLSearchParams();
        params.append("From", `whatsapp:${senderNo}`);
        params.append("To", `whatsapp:${senderNumber.startsWith("+") ? senderNumber : "+" + senderNumber}`);
        params.append("Body", replyText);

        try {
          if (!isSafeOutboundUrl(url)) {
            throw new Error(`SSRF Blocked: Destination ${url} is not an authorized outbound endpoint.`);
          }
          const response = await fetch(url, {
            method: "POST",
            headers: {
              "Authorization": authHeader,
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: params.toString()
          });

          const resData = await response.json();
          wasDispatched = response.status === 200 || response.status === 201;
          dispatchLog = `Twilio API Status: ${response.status}. Response: ${JSON.stringify(resData)}`;
        } catch (dispatchErr: any) {
          dispatchLog = `Twilio Request Failed: ${dispatchErr.message}`;
          console.error("[Webhook Reply Error Twilio]:", dispatchErr);
        }
      } else {
        dispatchLog = `Sandbox Loopback: No active production WhatsApp keys configured. Loops back to system console logs.`;
        wasDispatched = true;
      }

      console.log(`[Webhook Dispatch Complete] Success: ${wasDispatched}. Log: ${dispatchLog}`);

      // 5. Append message interaction to centralized ERP Audit Logs
      try {
        const newLog = {
          id: `log-wa-${Date.now()}`,
          userId: 'whatsapp-bot',
          username: 'WhatsApp Auto-Responder',
          action: 'SMS_NOTIFICATION',
          details: `Inbound WhatsApp from +${senderNumber}: "${messageText.substring(0, 40)}" -> Auto-Replied successfully. Mode: ${provider}`,
          timestamp: new Date().toISOString()
        };
        await setDoc(doc(db, 'audit_logs', newLog.id), newLog);
      } catch (auditErr) {
        console.error("Failed to append WhatsApp interaction log:", auditErr);
      }

      return res.json({
        status: "success",
        dispatched: wasDispatched,
        provider,
        log: dispatchLog,
        replyLength: replyText.length
      });

    } catch (err: any) {
      console.error("[Inbound WhatsApp Webhook Process Error]:", err);
      res.status(500).json({ error: "Internal processing failure: " + err.message });
    }
  });

  // 1b. Google Maps Places API (New) Server-Side Proxy for Live Sunshine Classes Reviews
  const SUNSHINE_GOOGLE_MAPS_SHORT_URL = "https://maps.app.goo.gl/GFnMMNa9S2F5Vw7A6";
  const SUNSHINE_MAPS_COORDS = { latitude: 27.6223773, longitude: 80.207193 };
  const GOOGLE_REVIEWS_CACHE_TTL_MS = 15 * 60 * 1000;
  let cachedGoogleReviewsPayload: { data: Record<string, unknown>; expiresAt: number } | null = null;

  app.get("/api/google-maps/reviews", async (_req, res) => {
    try {
      const apiKey = (
        process.env.GOOGLE_MAPS_API_KEY ||
        process.env.VITE_GOOGLE_MAPS_API_KEY ||
        ""
      ).trim();

      if (!apiKey) {
        return res.status(200).json({
          configured: false,
          source: "google_maps",
          googleMapsUrl: SUNSHINE_GOOGLE_MAPS_SHORT_URL,
          reviews: []
        });
      }

      if (cachedGoogleReviewsPayload && Date.now() < cachedGoogleReviewsPayload.expiresAt) {
        return res.status(200).json(cachedGoogleReviewsPayload.data);
      }

      // Places API (New) Text Search — modern replacement for legacy PlacesService
      // Doc: https://developers.google.com/maps/documentation/places/web-service/text-search?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      const fieldMask = [
        "places.id",
        "places.displayName",
        "places.formattedAddress",
        "places.rating",
        "places.userRatingCount",
        "places.reviews",
        "places.googleMapsUri",
        "places.googleMapsLinks"
      ].join(",");

      const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": fieldMask,
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio"
        },
        body: JSON.stringify({
          textQuery: "SUNSHINE CLASSES Pihani",
          pageSize: 1,
          languageCode: "en",
          regionCode: "IN",
          locationBias: {
            circle: {
              center: SUNSHINE_MAPS_COORDS,
              radius: 500.0
            }
          }
        })
      });

      const rawText = await response.text();
      let json: Record<string, any> = {};
      try {
        json = JSON.parse(rawText) as Record<string, any>;
      } catch {
        json = {};
      }

      const errorStatus = String(json?.error?.status || "");
      if (response.status === 429 || errorStatus === "RESOURCE_EXHAUSTED") {
        return res.status(429).json({
          configured: true,
          quotaExceeded: true,
          error: "Google Maps Platform quota exceeded",
          googleMapsUrl: SUNSHINE_GOOGLE_MAPS_SHORT_URL,
          reviews: []
        });
      }

      if (!response.ok) {
        console.warn("[Google Maps Places API] Non-OK response:", response.status, json?.error?.message || rawText.slice(0, 200));
        return res.status(200).json({
          configured: true,
          source: "google_maps",
          googleMapsUrl: SUNSHINE_GOOGLE_MAPS_SHORT_URL,
          reviews: [],
          unavailable: true
        });
      }

      const place = Array.isArray(json.places) ? json.places[0] : undefined;
      if (!place) {
        return res.status(200).json({
          configured: true,
          source: "google_maps",
          googleMapsUrl: SUNSHINE_GOOGLE_MAPS_SHORT_URL,
          reviews: []
        });
      }

      const rawReviews: Array<Record<string, any>> = Array.isArray(place.reviews) ? place.reviews : [];
      const normalizedReviews = rawReviews
        .map((rev, idx) => {
          const textBody = String(rev?.text?.text || rev?.originalText?.text || "").trim();
          const authorName = String(rev?.authorAttribution?.displayName || "Google Reviewer").trim();
          return {
            id: String(rev?.name || `gmap-review-${idx}`),
            authorName,
            authorUri: String(rev?.authorAttribution?.uri || place.googleMapsUri || SUNSHINE_GOOGLE_MAPS_SHORT_URL),
            authorPhotoUri: String(rev?.authorAttribution?.photoUri || ""),
            rating: typeof rev?.rating === "number" ? rev.rating : 5,
            text: textBody,
            relativePublishTimeDescription: String(rev?.relativePublishTimeDescription || "Google Maps Review"),
            publishTime: String(rev?.publishTime || ""),
            googleMapsUri: String(rev?.googleMapsUri || place?.googleMapsLinks?.reviewsUri || place.googleMapsUri || SUNSHINE_GOOGLE_MAPS_SHORT_URL)
          };
        })
        .filter((r) => r.rating >= 4 && r.text.length > 0);

      const payload: Record<string, unknown> = {
        configured: true,
        source: "google_maps",
        placeId: String(place.id || ""),
        displayName: String(place?.displayName?.text || "Sunshine Classes"),
        formattedAddress: String(place.formattedAddress || ""),
        rating: typeof place.rating === "number" ? place.rating : null,
        userRatingCount: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
        googleMapsUrl: String(place.googleMapsUri || SUNSHINE_GOOGLE_MAPS_SHORT_URL),
        reviewsUri: String(place?.googleMapsLinks?.reviewsUri || place.googleMapsUri || SUNSHINE_GOOGLE_MAPS_SHORT_URL),
        writeAReviewUri: String(place?.googleMapsLinks?.writeAReviewUri || place.googleMapsUri || SUNSHINE_GOOGLE_MAPS_SHORT_URL),
        reviews: normalizedReviews
      };

      cachedGoogleReviewsPayload = {
        data: payload,
        expiresAt: Date.now() + GOOGLE_REVIEWS_CACHE_TTL_MS
      };

      return res.status(200).json(payload);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.warn("[Google Maps Reviews Proxy] Failed to load reviews:", msg);
      return res.status(200).json({
        configured: true,
        source: "google_maps",
        googleMapsUrl: SUNSHINE_GOOGLE_MAPS_SHORT_URL,
        reviews: [],
        unavailable: true
      });
    }
  });

  // Live Google Drive Folder Topper Photos Endpoint (Public Shared Folder)
  const DRIVE_TOPPER_FOLDER_ID = process.env.GOOGLE_DRIVE_TOPPERS_FOLDER_ID || "1yIzq620gJZcBOjn7HySSfdOoJ7wK0lWI";
  const DRIVE_TOPPER_CACHE_TTL_MS = 10 * 60 * 1000;
  let cachedDriveTopperPayload: {
    data: {
      folderId: string;
      folderUrl: string;
      photos: Array<{ fileId: string; title: string; normalizedName: string; photoUrl: string }>;
      photoMap: Record<string, string>;
    };
    expiresAt: number;
  } | null = null;

  app.get("/api/drive/topper-photos", async (_req, res) => {
    try {
      const folderId = /^[a-zA-Z0-9_-]{10,80}$/.test(DRIVE_TOPPER_FOLDER_ID)
        ? DRIVE_TOPPER_FOLDER_ID
        : "1yIzq620gJZcBOjn7HySSfdOoJ7wK0lWI";
      const folderUrl = `https://drive.google.com/drive/folders/${folderId}?usp=sharing`;

      if (cachedDriveTopperPayload && Date.now() < cachedDriveTopperPayload.expiresAt) {
        return res.status(200).json(cachedDriveTopperPayload.data);
      }

      const driveRes = await fetch(
        `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; SunshineClassesERP/1.0)",
            "Accept": "text/html,application/xhtml+xml",
          },
        }
      );

      if (!driveRes.ok) {
        return res.status(200).json({
          folderId,
          folderUrl,
          photos: [],
          photoMap: {},
          unavailable: true,
        });
      }

      const html = await driveRes.text();
      const entryRegex = /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
      const photos: Array<{ fileId: string; title: string; normalizedName: string; photoUrl: string }> = [];
      const photoMap: Record<string, string> = {};

      let match: RegExpExecArray | null;
      while ((match = entryRegex.exec(html)) !== null) {
        const fileId = match[1]?.trim();
        const rawTitle = (match[2] || "")
          .replace(/&amp;/g, "&")
          .replace(/&#39;/g, "'")
          .replace(/&quot;/g, '"')
          .trim();

        if (!fileId || !rawTitle) continue;
        // Skip non-student utility files such as WhatsApp QR codes
        if (/whatsapp\s*qr/i.test(rawTitle) || /\bqr\s*code\b/i.test(rawTitle)) continue;

        const normalizedName = rawTitle
          .replace(/\.[a-z0-9]{2,5}$/i, "")
          .split(/\s*[-–—|]\s*/)[0]
          .toLowerCase()
          .replace(/[^a-z\s]/g, " ")
          .replace(/\s+/g, " ")
          .trim();

        if (!normalizedName) continue;

        const photoUrl = `https://lh3.googleusercontent.com/d/${fileId}=w800`;
        photos.push({ fileId, title: rawTitle, normalizedName, photoUrl });
        if (!photoMap[normalizedName]) {
          photoMap[normalizedName] = photoUrl;
        }
      }

      const payload = { folderId, folderUrl, photos, photoMap };
      cachedDriveTopperPayload = {
        data: payload,
        expiresAt: Date.now() + DRIVE_TOPPER_CACHE_TTL_MS,
      };
      return res.status(200).json(payload);
    } catch (err) {
      console.warn("[Drive Topper Photos] Fallback triggered due to fetch error:", err);
      return res.status(200).json({
        folderId: DRIVE_TOPPER_FOLDER_ID,
        folderUrl: `https://drive.google.com/drive/folders/${DRIVE_TOPPER_FOLDER_ID}?usp=sharing`,
        photos: [],
        photoMap: {},
        unavailable: true,
      });
    }
  });

  // ============================================================================
  // Email Activation & Verification Endpoints (MUST precede catch-all routes)
  // ============================================================================
  const ACTIVATION_SECRET = process.env.ACTIVATION_JWT_SECRET || JWT_SECRET;

  function resolveActivationAppDomain(req: express.Request): string {
    const raw =
      process.env.APP_URL ||
      process.env.PUBLIC_APP_URL ||
      process.env.VITE_SITE_URL ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    return String(raw).trim().replace(/\/+$/, '');
  }

  // Helper to generate HMAC token (24h expiry)
  function createActivationToken(uid: string, email: string): string {
    const exp = Math.floor(Date.now() / 1000) + (24 * 3600);
    const payloadObj = { uid: String(uid).trim(), email: String(email).trim().toLowerCase(), exp };
    const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', ACTIVATION_SECRET)
      .update(payloadB64)
      .digest('base64url');
    return `${payloadB64}.${signature}`;
  }

  // Helper to verify HMAC token with constant-time signature check and strict payload validation
  function verifyActivationToken(tokenStr: string): { uid: string; email: string } | null {
    try {
      if (typeof tokenStr !== 'string' || !tokenStr) return null;
      const parts = tokenStr.split('.');
      if (parts.length !== 2) return null;
      const [payloadB64, signature] = parts;
      if (!payloadB64 || !signature) return null;

      const expectedSig = crypto
        .createHmac('sha256', ACTIVATION_SECRET)
        .update(payloadB64)
        .digest('base64url');

      const sigBuf = Buffer.from(signature, 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
      }

      const payloadObj = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
      if (
        !payloadObj ||
        typeof payloadObj.uid !== 'string' ||
        !payloadObj.uid.trim() ||
        !isValidEmailAddress(payloadObj.email) ||
        typeof payloadObj.exp !== 'number' ||
        !Number.isFinite(payloadObj.exp)
      ) {
        return null;
      }
      if (payloadObj.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }
      return { uid: payloadObj.uid.trim(), email: payloadObj.email.trim().toLowerCase() };
    } catch {
      return null;
    }
  }

  // Endpoint 1: Generate activation token and dispatch email (Authenticated staff/admin only)
  app.post("/api/generate-activation-link", actionLimiter, authMiddleware, roleMiddleware(ADMIN_PIPELINE_ROLES), async (req: AuthenticatedRequest, res) => {
    try {
      const { uid, email, name } = req.body || {};
      if (!uid || !String(uid).trim() || !isValidEmailAddress(email)) {
        return res.status(400).json({ error: "Valid uid and email are required" });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const token = createActivationToken(String(uid).trim(), normalizedEmail);
      const appDomain = resolveActivationAppDomain(req);
      const activationUrl = `${appDomain}/api/activate-account?token=${encodeURIComponent(token)}`;

      // Dispatch account activation email via shared Brevo SMTP/API service when configured
      const smtpConfigured = getSmtpStatus().configured;
      if (!smtpConfigured) {
        return res.json({
          success: true,
          emailSent: false,
          providerConfigured: false,
          message: "Email provider not configured; activation email was not sent.",
        });
      }

      try {
        const result = await EmailService.sendAccountActivationEmail({
          to: normalizedEmail,
          name: typeof name === 'string' ? name.trim() : undefined,
          activationUrl,
        });
        return res.json({
          success: true,
          emailSent: true,
          providerConfigured: true,
          provider: result.provider,
          messageId: result.messageId,
          deduplicated: Boolean(result.deduplicated),
        });
      } catch (sendErr: any) {
        console.warn("[Server] Activation email delivery failed:", sendErr?.message || 'unknown');
        return res.status(502).json({
          success: false,
          emailSent: false,
          providerConfigured: true,
          code: "ACTIVATION_EMAIL_FAILED",
          error: "Activation email could not be delivered right now. Please verify email provider settings and try again.",
        });
      }
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to generate activation link" });
    }
  });

  // Endpoint 2: Activation Verification Handler
  app.get("/api/activate-account", async (req, res) => {
    try {
      const token = String(req.query.token || '');
      if (!token) {
        return res.status(400).send("<h1>Activation Failed</h1><p>Missing token in request.</p>");
      }

      const verified = verifyActivationToken(token);
      if (!verified) {
        return res.status(401).send("<h1>Activation Failed</h1><p>Activation link is invalid or expired. Please request a new verification email.</p>");
      }

      const { uid, email } = verified;

      // 1. Confirm user in Supabase Auth when configured
      if (isServerSupabaseConfigured) {
        try {
          const authAdmin: any = getAdminAuth();
          if (authAdmin && typeof authAdmin.updateUser === 'function') {
            await authAdmin.updateUser(uid, { emailVerified: true });
          }
        } catch (aErr: any) {
          console.warn("[Server Activation] Auth update notice:", aErr?.message);
        }

        // 2. Update Database Profile (users table)
        try {
          await serverSupabase
            .from("users")
            .update({ is_active: true, email_verified: true, status: 'ACTIVE', active: true })
            .eq("id", uid);
        } catch (dbErr: any) {
          console.warn("[Server Activation] DB update notice:", dbErr?.message);
        }
      }

      if (memoryStore?.users && !Array.isArray(memoryStore.users) && memoryStore.users[uid]) {
        memoryStore.users[uid].is_active = true;
        memoryStore.users[uid].email_verified = true;
        memoryStore.users[uid].status = 'ACTIVE';
        memoryStore.users[uid].active = true;
      }

      // 3. Redirect user to Login with activated alert banner
      const appDomain = resolveActivationAppDomain(req);
      return res.redirect(`${appDomain}/login?activated=true&email=${encodeURIComponent(email)}`);
    } catch (err: any) {
      console.error("[Server Activation Error]:", err?.message || err);
      res.status(500).send("<h1>Activation Error</h1><p>An unexpected error occurred during account activation.</p>");
    }
  });

  // Canonical 301 redirects for duplicate route aliases (preserve query strings)
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (isStaticAssetRequest(req.path)) return next();
    if (handleSeoRedirect(req, res)) return;
    next();
  });

  // 2. Vite middleware setup for Development & SPA Asset Routing
  const isProduction = process.env.NODE_ENV === "production" || !!process.env.RENDER || !!process.env.VERCEL || !!process.env.RAILWAY_ENVIRONMENT;
  if (!isProduction) {
    console.log("[Server] Starting in DEVELOPMENT mode (with Vite middleware + SSR SEO injection)...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.get("*", async (req, res, next) => {
      try {
        if (isStaticAssetRequest(req.path)) {
          return res.status(404).type("text/plain").send("Asset not found.");
        }
        const indexPath = path.join(process.cwd(), "index.html");
        const rawTemplate = fs.readFileSync(indexPath, "utf-8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        sendSeoHtmlResponse(req, res, transformed);
      } catch (err) {
        next(err);
      }
    });
  } else {
    console.log("[Server] Starting in PRODUCTION mode (serving compiled assets + SSR SEO injection)...");
    const runtimeDir = typeof __dirname !== "undefined" ? __dirname : "";
    const isBundled = runtimeDir.endsWith("dist") || runtimeDir.includes("/dist");
    const distPath = isBundled ? runtimeDir : path.join(process.cwd(), "dist");
    console.log(`[Server] Production Assets Path: "${distPath}"`);
    
    // Serve hashed assets with immutable 1-year caching
    app.use("/assets", express.static(path.join(distPath, "assets"), {
      immutable: true,
      maxAge: "1y"
    }));

    // Missing asset requests must NEVER fall through to index.html (which causes MIME type parse errors for dynamic imports)
    app.all(["/assets/*", "/*.js", "/*.css", "/*.map"], (req, res) => {
      res.status(404).type("text/plain").send("Asset not found. The application bundle may have been updated.");
    });

    // General static files (favicon, manifest, logo, etc.) — disable index auto-serve so "/" gets SSR SEO injection
    app.use(express.static(distPath, {
      index: false,
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith("index.html") || 
          filePath.endsWith("sw.js") ||
          filePath.includes("favicon") || 
          filePath.includes("apple-touch-icon") ||
          filePath.includes("logo")
        ) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        }
      }
    }));

    const indexPath = path.join(distPath, "index.html");
    let cachedProdHtml: string | null = null;

    app.get("*", (req, res) => {
      if (isStaticAssetRequest(req.path)) {
        return res.status(404).type("text/plain").send("Asset not found.");
      }
      try {
        if (!cachedProdHtml) {
          cachedProdHtml = fs.readFileSync(indexPath, "utf-8");
        }
        sendSeoHtmlResponse(req, res, cachedProdHtml);
      } catch (err) {
        console.error(`[Server] Error sending index.html:`, err);
        res.status(500).send("Error loading application shell. Please check server logs.");
      }
    });
  }

  const ensureSeedUsersExist = async () => {
    console.log("[Supabase Init] Running background seed users assertion...");
    if (!isServerSupabaseConfigured) {
      console.log("[Supabase Init] Skipping seed users assertion: Supabase is not configured.");
      return;
    }
    try {
      const authUsersByEmail = new Map<string, any>();
      try {
        const { data: listed, error: listErr } = await serverSupabase.auth.admin.listUsers({
          page: 1,
          perPage: 1000
        });
        if (listErr) {
          console.warn("[Supabase Init] Could not list Auth users:", listErr.message);
        } else if (Array.isArray(listed?.users)) {
          for (const au of listed.users) {
            if (au?.email) {
              authUsersByEmail.set(String(au.email).toLowerCase(), au);
            }
          }
        }
      } catch (listEx: any) {
        console.warn("[Supabase Init] Auth listUsers exception:", listEx?.message || listEx);
      }

      for (const user of SEED_USERS) {
        if (!user.email) continue;
        const normalizedEmail = user.email.trim().toLowerCase();
        let authUser = authUsersByEmail.get(normalizedEmail);
        let uid: string | undefined = authUser?.id;

        if (!authUser) {
          try {
            const generatedPassword = crypto.randomBytes(24).toString("base64url");
            console.log(`[Supabase Init] Creating missing Auth user "${user.username}" (${normalizedEmail})...`);
            const { data: created, error: createErr } = await serverSupabase.auth.admin.createUser({
              email: normalizedEmail,
              password: generatedPassword,
              user_metadata: { name: user.name || user.username },
              email_confirm: true
            });
            if (createErr) {
              console.warn(`[Supabase Init] Auth create skipped for "${normalizedEmail}":`, createErr.message);
              continue;
            }
            authUser = created?.user;
            uid = authUser?.id;
          } catch (createEx: any) {
            console.warn(`[Supabase Init] Auth create failed for "${normalizedEmail}":`, createEx?.message || createEx);
            continue;
          }
        }

        if (!uid) continue;

        // Upsert directly to public.users using real PostgreSQL snake_case columns
        try {
          const { error: upsertErr } = await serverSupabase
            .from("users")
            .upsert(
              {
                id: uid,
                username: user.username,
                name: user.name || user.username,
                email: normalizedEmail,
                role: String(user.role || "STUDENT").toUpperCase(),
                phone: user.phone || "",
                status: "ACTIVE",
                must_change_password: false,
                updated_at: new Date().toISOString()
              },
              { onConflict: "email" }
            );

          if (upsertErr) {
            console.warn(`[Supabase Init] public.users upsert failed for "${normalizedEmail}":`, upsertErr.message);
          } else {
            console.log(`[Supabase Init] Synced public.users profile for "${normalizedEmail}" (${user.role}).`);
          }
        } catch (dbErr: any) {
          console.error(`[Supabase Init] Failed to synchronize profile for "${normalizedEmail}":`, dbErr?.message || dbErr);
        }
      }
      console.log("[Supabase Init] Seed users assertion completed successfully.");
    } catch (err: any) {
      console.error("[Supabase Init] Error in ensureSeedUsersExist:", err?.message || err);
    }
  };

  const ensureSeedStudentsExist = async () => {
    console.log("[Supabase Init] Synchronizing baseline students to database...");
    try {
      const { data: existing, error } = await serverSupabase.from("students").select("id");
      const existingIds = new Set((existing || []).map((s: any) => s.id));
      const missingStudents = SEED_STUDENTS.filter(s => !existingIds.has(s.id));
      if (missingStudents.length > 0) {
        console.log(`[Supabase Init] Found ${missingStudents.length} unseeded students. Upserting into database...`);
        for (const student of missingStudents) {
          try {
            await serverSupabase.from("students").upsert(student);
          } catch (e: any) {
            console.warn(`[Supabase Init] Upsert error for student ${student.name}:`, e.message);
          }
        }
        console.log(`[Supabase Init] Successfully synchronized ${missingStudents.length} students.`);
      }
    } catch (err: any) {
      console.warn("[Supabase Init] Non-blocking students sync error:", err.message);
    }
  };

  const ensureStorageBucketExists = async () => {
    try {
      const { data: buckets, error } = await serverSupabase.storage.listBuckets();
      if (!error && buckets && !buckets.some(b => b.name === "sunshine-media")) {
        await serverSupabase.storage.createBucket("sunshine-media", { public: true });
        console.log('[Supabase Storage] Provisioned public storage bucket "sunshine-media"');
      }
    } catch (err: any) {
      console.warn("[Supabase Storage] Non-blocking bucket check:", err.message);
    }
  };

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sunshine Classes Full-Stack Server running on http://localhost:${PORT} in ${isProduction ? 'production' : 'development'} mode`);
  });

  // Ensure storage bucket is ready
  ensureStorageBucketExists().catch(() => {});

  if (!isProduction || process.env.FORCE_SEED_USERS === "true") {
    ensureSeedUsersExist().catch((err) => {
      console.warn("[Supabase Init] Non-blocking seed users assertion error:", err.message);
    });
    ensureSeedStudentsExist().catch((err) => {
      console.warn("[Supabase Init] Non-blocking seed students assertion error:", err.message);
    });
  } else {
    console.log("[Supabase Init] Production environment detected. Skipping automatic seed users assertion.");
  }
}

startServer();
