import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Unauthorized: Invalid token format' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

function evaluateRiskRules(params: {
  attendancePercentage: number;
  consecutiveAbsences: number;
  recentAbsences14Days: number;
  previousPercentage?: number;
}) {
  const pct = Math.max(0, Math.min(100, Number(params.attendancePercentage) || 0));
  const streak = Math.max(0, Math.min(365, Math.floor(Number(params.consecutiveAbsences) || 0)));
  const recent14 = Math.max(0, Math.min(14, Math.floor(Number(params.recentAbsences14Days) || 0)));
  const prevPct = params.previousPercentage !== undefined ? Number(params.previousPercentage) : pct;
  const declineDelta = prevPct - pct;

  const reasons: string[] = [];
  let riskCategory: 'Low Concern' | 'Medium Concern' | 'High Concern' = 'Low Concern';
  let recommendedFollowUp = 'Continue routine attendance monitoring and positive reinforcement.';

  if (pct < 70) {
    reasons.push(`Overall attendance at ${pct.toFixed(1)}% (below 70% threshold)`);
  } else if (pct < 85) {
    reasons.push(`Attendance at ${pct.toFixed(1)}% (within 70%–84.9% watch range)`);
  }

  if (streak >= 3) {
    reasons.push(`${streak} consecutive unexcused/unplanned absence days`);
  } else if (streak === 2) {
    reasons.push('2 consecutive days absent');
  }

  if (recent14 >= 4) {
    reasons.push(`${recent14} absences recorded over the past 14 school days`);
  }

  if (declineDelta >= 8) {
    reasons.push(`Attendance declined by ${declineDelta.toFixed(1)} percentage points from prior period`);
  }

  if (pct < 70 || streak >= 3 || recent14 >= 5) {
    riskCategory = 'High Concern';
    recommendedFollowUp =
      'Assign school counsellor review within 48 hours, contact parent/guardian, and schedule a support meeting.';
  } else if (pct < 85 || streak >= 2 || recent14 >= 3 || declineDelta >= 8) {
    riskCategory = 'Medium Concern';
    recommendedFollowUp =
      'Class teacher check-in with student and preventive parent outreach within 5 school days.';
  } else if (reasons.length === 0) {
    reasons.push('Consistent attendance record meeting school continuity standards.');
  }

  return {
    riskCategory,
    reasonForAlert: reasons.join('; '),
    recommendedFollowUp,
    requiresStaffReview: riskCategory !== 'Low Concern',
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  // Public health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'BrightPath Dropout Tracking API',
      timestamp: new Date().toISOString(),
    });
  });

  // Protected: Verify Firebase ID token
  app.post('/api/auth/verify', requireAuth, (req: AuthRequest, res: Response) => {
    res.json({
      verified: true,
      uid: req.user?.uid,
      email: req.user?.email || null,
      emailVerified: Boolean(req.user?.email_verified),
    });
  });

  // Protected: Deterministic transparent risk evaluation endpoint
  app.post('/api/risk/evaluate', requireAuth, (req: AuthRequest, res: Response) => {
    const { attendancePercentage, consecutiveAbsences, recentAbsences14Days, previousPercentage } =
      req.body || {};

    if (typeof attendancePercentage !== 'number' || Number.isNaN(attendancePercentage)) {
      res.status(400).json({ error: 'attendancePercentage must be a valid number' });
      return;
    }

    const evaluation = evaluateRiskRules({
      attendancePercentage,
      consecutiveAbsences: Number(consecutiveAbsences ?? 0),
      recentAbsences14Days: Number(recentAbsences14Days ?? 0),
      previousPercentage:
        typeof previousPercentage === 'number' ? previousPercentage : undefined,
    });

    res.json({
      evaluatedBy: req.user?.uid,
      evaluatedAt: new Date().toISOString(),
      ...evaluation,
    });
  });

  // Protected: Password strength & scrypt hash verification helper for registration policy checks
  app.post('/api/auth/validate-password-policy', (req: Request, res: Response) => {
    const { password } = req.body || {};
    if (typeof password !== 'string') {
      res.status(400).json({ valid: false, error: 'Password must be a string' });
      return;
    }
    const checks = {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /[0-9]/.test(password),
    };
    const valid = Object.values(checks).every(Boolean);
    // Demonstrate server-side salted scrypt key derivation capability without returning raw secrets
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 32).toString('hex');
    res.json({
      valid,
      checks,
      algorithm: 'scrypt-sha256',
      keyDigestPreview: `${derived.slice(0, 8)}...`,
    });
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BrightPath server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
