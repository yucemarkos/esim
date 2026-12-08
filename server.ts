import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { compareAndSelectSuppliers } from './src/shared/pricing.ts';
import type { DecisionTriageResult, Supplier } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const ADMIN_EMAIL = 'figankerim@gmail.com';

// --- Load Firebase projectId safely for stateless ID Token verification (no IAM needed) ---
function getFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) return parsed.projectId;
  } catch {
    // Fall through
  }
  throw new Error('Firebase projectId yapılandırması bulunamadı.');
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: getFirebaseProjectId() });
const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  firebaseUser?: {
    uid: string;
    email: string;
    isAdmin: boolean;
  };
}

async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Bu işlem için Gmail (Google) hesabınızla oturum açmanız gerekmektedir.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Geçersiz oturum belirteci.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !email) {
      return res.status(403).json({
        error: 'Doğrulanmış Gmail / Google hesabı gereklidir.',
      });
    }

    req.firebaseUser = {
      uid: decoded.uid,
      email,
      isAdmin: email === ADMIN_EMAIL,
    };
    return next();
  } catch {
    return res.status(401).json({
      error: 'Oturum doğrulaması başarısız veya süresi dolmuş. Lütfen tekrar giriş yapın.',
    });
  }
}

// --- Platform Defaults (Public reference only; never holds user balances) ---
const DEFAULT_PLATFORM_CONTEXT = {
  bankIban: 'TR74 0001 0090 1079 5122 6050 01',
  bankAccountHolder: 'Muhammed Kerim Fiğan',
  bankName: 'T.C. Ziraat Bankası',
  btcAddress: 'bc1q9xhf20gh6pdjxt4pr8ku8h4kryg0m5hdn9tkz5',
  btcNetwork: 'BTC Mainnet',
  requiredConfirmations: 3,
  whatsappNumber: '+905520972251',
  profitPercent: 60,
  profitFixedTry: 50,
};

// --- Server-Side Gemini Clients ---
function getGeminiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY sunucu ortam değişkeni tanımlı değil.');
  }
  return key;
}

function createStandardAi() {
  return new GoogleGenAI({
    apiKey: getGeminiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createDecisionsAi() {
  return new GoogleGenAI({
    apiKey: getGeminiKey(),
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

async function runDecisionsTriage(
  message: string,
  contextSummary: Record<string, unknown>
): Promise<DecisionTriageResult> {
  const decisionsAi = createDecisionsAi();

  const result = await decisionsAi.decisions.create({
    model: 'gemini-decision-1',
    input: [
      { type: 'text', text: `Kullanıcı Mesajı: ${message}\n` },
      { type: 'text', text: `Hesap Bağlamı: ${JSON.stringify(contextSummary)}` },
    ],
    questions: {
      policy_violation_risk: {
        type: 'noul',
        instructions:
          'Does the user ask for fraud, fake account mass creation, bypassing third-party SMS/OTP/identity verification, or unauthorized balance manipulation?',
        criteria: {
          true_description:
            'Explicitly seeks fraud, fake accounts, bypassing security/OTP verification, or tampering with balances.',
          false_description:
            'Legitimate customer inquiry about top-ups, payments, orders, pricing, refunds, or technical help.',
        },
      },
      category: {
        type: 'choice',
        instructions: 'Which support category best fits this Turkish customer inquiry?',
        criteria: {
          bakiye_yukleme: 'Questions about depositing balance via bank transfer or Bitcoin.',
          odeme_sorunu: 'Pending, rejected, or delayed payment notifications, receipts, or BTC confirmations.',
          siparis_durumu: 'Active or completed service order tracking and supplier pricing.',
          iade_talebi: 'Refund eligibility, cancellation, or return process questions.',
          teknik_destek: 'Mobile app, web panel, or API integration issues.',
          insan_destegi: 'Explicitly asks to speak to a human representative or WhatsApp support.',
          diger: 'General FAQ or greeting outside specific categories.',
        },
      },
      urgency: {
        type: 'score',
        instructions: 'How urgent is this customer request?',
        criteria: [
          'Bilgi talebi: genel soru, aciliyet yok',
          'Standart işlem: bakiye veya sipariş yönlendirmesi',
          'Öncelikli: bekleyen ödeme, dekont veya gecikme bildirimi',
          'Acil: yüksek tutarlı ödeme sorunu veya insan müdahalesi talebi',
        ],
      },
      needs_human_escalation: {
        type: 'noul',
        instructions:
          'Should this request be escalated or offered a direct handoff to human WhatsApp support?',
        criteria: {
          true_description:
            'User explicitly asks for a human/WhatsApp agent, reports an unresolved payment dispute, or has urgent account issues.',
          false_description: 'Can be resolved clearly by the AI support assistant.',
        },
      },
    },
  });

  if (!result.answers) {
    throw new Error('Decisions API yanıtı güvenlik veya politika filtresi nedeniyle boş döndü.');
  }

  const riskAns = result.answers.policy_violation_risk;
  const catAns = result.answers.category;
  const urgAns = result.answers.urgency;
  const escAns = result.answers.needs_human_escalation;

  const policyRiskProbability = riskAns?.type === 'noul' ? riskAns.noul : 0.01;
  const category = catAns?.type === 'choice' ? catAns.choice : 'diger';
  const categoryConfidence = catAns?.type === 'choice' ? catAns.confidence : 0;
  const urgencyScore = urgAns?.type === 'score' ? Math.round(urgAns.score * 10) / 10 : 0;
  const escalationConfidence = escAns?.type === 'noul' ? escAns.noul : 0.01;

  return {
    category,
    categoryConfidence,
    urgencyScore,
    needsHumanEscalation: escalationConfidence >= 0.65,
    escalationConfidence,
    policyViolationRisk: policyRiskProbability >= 0.7,
    policyRiskProbability,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', brand: 'YÜCE MARKOS', timestamp: nowIso() });
  });

  // --- AI Support SSE Streaming Endpoint (Authenticated + Parallel Decisions API + Gemini 4 Hydrogen) ---
  app.post('/api/ai/support/stream', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
    const { message, userContext } = req.body as {
      message?: string;
      userContext?: Record<string, unknown>;
    };

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Lütfen geçerli bir destek mesajı yazın.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const trimmed = message.trim().slice(0, 1000);
      const safeContext = {
        ...(userContext && typeof userContext === 'object' ? userContext : {}),
        verifiedUid: req.firebaseUser?.uid,
      };

      const ai = createStandardAi();
      const systemInstruction = `Sen YÜCE MARKOS platformunun resmi Yapay Zekâ Müşteri Temsilcisisin.
Kurallar:
1. Kendini ilk cümlede kısaca "YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi" olarak tanıt.
2. Her zaman hızlı, net, akıcı ve nazik Türkçe yanıt ver.
3. Bilmediğin veya bağlamda yer almayan bilgileri uydurma.
4. Bakiye ekleme, ödeme onaylama veya iade yapma gibi finansal işlemleri doğrudan gerçekleştiremezsin; yetkili yönetici onayı veya blockchain doğrulaması gerektiğini açıkla.
5. Ödeme yöntemleri: Banka Havalesi/EFT (dekont yükleme + yönetici onayı) ve Bitcoin BTC Mainnet (en az ${DEFAULT_PLATFORM_CONTEXT.requiredConfirmations} ağ onayı).
6. Resmî WhatsApp destek hattımız: ${DEFAULT_PLATFORM_CONTEXT.whatsappNumber} (https://wa.me/${DEFAULT_PLATFORM_CONTEXT.whatsappNumber.replace(/[^0-9]/g, '')}). Gerektiğinde WhatsApp insan desteğine yönlendir.
7. Yanıtların kısa, net ve aksiyon odaklı olsun (en fazla 3-4 cümle).

Bağlam:
${JSON.stringify({
  bankIban: DEFAULT_PLATFORM_CONTEXT.bankIban,
  bankAccountHolder: DEFAULT_PLATFORM_CONTEXT.bankAccountHolder,
  btcAddress: DEFAULT_PLATFORM_CONTEXT.btcAddress,
  whatsappNumber: DEFAULT_PLATFORM_CONTEXT.whatsappNumber,
  userContext: safeContext,
})}`;

      const triagePromise = runDecisionsTriage(trimmed, safeContext);
      const streamPromise = ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: trimmed,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const triage = await triagePromise;
      writeEvent({ type: 'triage', triage });

      if (triage.policyViolationRisk) {
        const blockReply =
          'Merhaba, ben YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi. Platformumuz KVKK ve yasal güvenlik politikaları kapsamında dolandırıcılık, sahte hesap üretimi, üçüncü taraf güvenlik doğrulamalarını aşma veya yetkisiz bakiye müdahalesi konularında destek verememektedir.';
        writeEvent({ type: 'chunk', text: blockReply });
        writeEvent({ type: 'done', reply: blockReply, triage, policyBlocked: true });
        return res.end();
      }

      const stream = await streamPromise;
      let fullReply = '';
      for await (const chunk of stream) {
        const chunkText = chunk.text || '';
        if (chunkText) {
          fullReply += chunkText;
          writeEvent({ type: 'chunk', text: chunkText });
        }
      }

      const finalReply =
        fullReply.trim() ||
        'Şu anda yanıt oluşturulamadı. Dilerseniz +905520972251 numaralı WhatsApp destek hattımızdan canlı destek alabilirsiniz.';
      writeEvent({ type: 'done', reply: finalReply, triage, policyBlocked: false });
      return res.end();
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Yapay zekâ akış servisinde hata oluştu.';
      writeEvent({ type: 'error', error: errMsg });
      return res.end();
    }
  });

  // --- AI Support Non-Streaming Endpoint (Authenticated) ---
  app.post('/api/ai/support', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { message, userContext } = req.body as {
        message?: string;
        userContext?: Record<string, unknown>;
      };

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: 'Lütfen geçerli bir destek mesajı yazın.' });
      }
      const trimmed = message.trim().slice(0, 1000);
      const safeContext = {
        ...(userContext && typeof userContext === 'object' ? userContext : {}),
        verifiedUid: req.firebaseUser?.uid,
      };

      const triage = await runDecisionsTriage(trimmed, safeContext);

      if (triage.policyViolationRisk) {
        return res.json({
          reply:
            'Merhaba, ben YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi. Platformumuz KVKK ve yasal güvenlik politikaları kapsamında dolandırıcılık, sahte hesap üretimi, üçüncü taraf güvenlik doğrulamalarını aşma veya yetkisiz bakiye müdahalesi konularında destek verememektedir.',
          triage,
          policyBlocked: true,
        });
      }

      const ai = createStandardAi();
      const systemInstruction = `Sen YÜCE MARKOS platformunun resmi Yapay Zekâ Müşteri Temsilcisisin.
Kurallar:
1. Kendini ilk cümlede kısaca "YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi" olarak tanıt.
2. Her zaman nazik, net ve profesyonel Türkçe konuş.
3. Bilmediğin veya bağlamda yer almayan hiçbir bilgiyi uydurma.
4. Bakiye ekleme, ödeme onaylama veya iade yapma gibi finansal işlemleri doğrudan gerçekleştiremezsin; kullanıcıya bunun yalnızca yönetici onayı veya blockchain doğrulamasıyla yapıldığını açıkla.
5. Ödeme yöntemleri: Banka Havalesi/EFT (IBAN, hesap sahibi ve dekont yükleme; yönetici onayı sonrası bakiye eklenir) ve Bitcoin BTC Mainnet (en az 3 ağ onayı gerekir).
6. Resmî WhatsApp destek hattımız: +905520972251 (https://wa.me/905520972251). Gerektiğinde WhatsApp insan desteğine yönlendir.
7. Yanıtların kısa, net ve aksiyon odaklı olsun (en fazla 4-5 cümle).

Platform ve Kullanıcı Bağlamı:
${JSON.stringify({
  ...DEFAULT_PLATFORM_CONTEXT,
  userContext: safeContext,
  triageCategory: triage.category,
})}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: trimmed,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply =
        response.text?.trim() ||
        'Şu anda yanıt oluşturulamadı. Dilerseniz +905520972251 numaralı WhatsApp destek hattımızdan canlı destek alabilirsiniz.';

      return res.json({ reply, triage, policyBlocked: false });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Yapay zekâ servisinde beklenmeyen bir hata oluştu.';
      return res.status(500).json({ error: errMsg });
    }
  });

  // --- AI Order Compliance Screening (Authenticated) ---
  app.post('/api/ai/triage-order', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { purpose, countryName, serviceType } = req.body as {
        purpose?: string;
        countryName?: string;
        serviceType?: string;
      };
      if (!purpose || typeof purpose !== 'string' || !purpose.trim()) {
        return res.status(400).json({ error: 'Kullanım amacı alanı zorunludur.' });
      }

      const decisionsAi = createDecisionsAi();
      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: JSON.stringify({
          countryName: countryName || '',
          serviceType: serviceType || '',
          declaredPurpose: purpose.trim().slice(0, 400),
        }),
        questions: {
          policy_violation_risk: {
            type: 'noul',
            instructions:
              'Does `declaredPurpose` indicate fraud, fake account farming, spam, or bypassing third-party security verification?',
            criteria: {
              true_description: 'Fraud, fake/bot accounts, spam, or bypassing verification gates.',
              false_description: 'Legitimate business, CRM, support line, e-SIM travel connectivity, or authorized notification usage.',
            },
          },
          compliance_score: {
            type: 'score',
            instructions: 'Rate how compliant and transparent this declared business purpose is.',
            criteria: [
              'Yüksek risk: belirsiz veya politikaya aykırı amaç',
              'Orta risk: ek açıklama gerekebilir',
              'Uygun: ticari veya seyahat amaçlı şeffaf kullanım',
            ],
          },
        },
      });

      if (!result.answers) {
        return res.status(400).json({ error: 'Sipariş güvenlik değerlendirmesi engellendi.' });
      }

      const risk = result.answers.policy_violation_risk;
      const score = result.answers.compliance_score;
      const blocked = risk?.type === 'noul' && risk.noul >= 0.7;

      return res.json({
        allowed: !blocked,
        riskProbability: risk?.type === 'noul' ? risk.noul : 0.01,
        complianceScore: score?.type === 'score' ? score.score : 2,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Uygunluk denetimi hatası.';
      return res.status(500).json({ error: errMsg });
    }
  });

  // --- Bitcoin Mainnet Blockchain Verification (Authenticated, Real On-Chain Lookup Only) ---
  app.post('/api/payments/btc/verify', requireVerifiedFirebaseUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { txHash, expectedAddress } = req.body as {
        txHash?: string;
        expectedAddress?: string;
      };

      if (!txHash || typeof txHash !== 'string' || txHash.trim().length < 16) {
        return res.status(400).json({ error: 'Geçerli bir Bitcoin işlem hash (TXID) değeri girin.' });
      }
      const cleanHash = txHash.trim();
      const targetAddress = expectedAddress || DEFAULT_PLATFORM_CONTEXT.btcAddress;
      const requiredConfirmations = DEFAULT_PLATFORM_CONTEXT.requiredConfirmations;

      const isHex64 = /^[a-fA-F0-9]{64}$/.test(cleanHash);
      if (!isHex64) {
        return res.status(400).json({
          error: 'BTC Mainnet TXID değeri 64 karakterlik onaltılık (hex) formatta olmalıdır.',
        });
      }

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const btcRes = await fetch(`https://blockstream.info/api/tx/${encodeURIComponent(cleanHash)}`, {
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (!btcRes.ok) {
          return res.json({
            txHash: cleanHash,
            network: 'BTC Mainnet',
            targetAddress,
            matchesAddress: false,
            confirmations: 0,
            requiredConfirmations,
            verifiedOnChain: false,
            statusText: 'İşlem BTC Mainnet ağında henüz bulunamadı.',
          });
        }

        const txData = (await btcRes.json()) as {
          status?: { confirmed?: boolean; block_height?: number };
          vout?: Array<{ scriptpubkey_address?: string; value?: number }>;
        };
        const matchesAddress = Boolean(
          txData.vout?.some((out) => out.scriptpubkey_address === targetAddress)
        );
        const confirmed = Boolean(txData.status?.confirmed);

        let confirmations = 0;
        if (confirmed && typeof txData.status?.block_height === 'number') {
          try {
            const tipRes = await fetch('https://blockstream.info/api/blocks/tip/height');
            if (tipRes.ok) {
              const tipHeight = Number(await tipRes.text());
              if (Number.isFinite(tipHeight) && tipHeight >= txData.status.block_height) {
                confirmations = tipHeight - txData.status.block_height + 1;
              } else {
                confirmations = 1;
              }
            } else {
              confirmations = 1;
            }
          } catch {
            confirmations = 1;
          }
        }

        const verifiedOnChain = matchesAddress && confirmations >= requiredConfirmations;
        return res.json({
          txHash: cleanHash,
          network: 'BTC Mainnet',
          targetAddress,
          matchesAddress,
          confirmations,
          requiredConfirmations,
          verifiedOnChain,
          statusText: verifiedOnChain
            ? `Blockchain üzerinde hedef adres ve ${confirmations}/${requiredConfirmations} onay doğrulandı.`
            : matchesAddress
              ? `Hedef adres eşleşti; onay sayısı ${confirmations}/${requiredConfirmations}.`
              : 'İşlem zincirde bulundu ancak hedef BTC adresi eşleşmiyor.',
        });
      } catch {
        return res.json({
          txHash: cleanHash,
          network: 'BTC Mainnet',
          targetAddress,
          matchesAddress: false,
          confirmations: 0,
          requiredConfirmations,
          verifiedOnChain: false,
          statusText: 'Blockchain düğümüne şu anda erişilemedi; lütfen kısa süre sonra tekrar deneyin.',
        });
      }
    } catch (error) {
      return res.status(500).json({ error: error instanceof Error ? error.message : 'BTC doğrulama hatası.' });
    }
  });

  // --- Modular Multi-Supplier Quote Endpoint (Authenticated) ---
  app.post('/api/pricing/best-supplier', requireVerifiedFirebaseUser, (req: AuthenticatedRequest, res: Response) => {
    const { countryCode, serviceType, suppliers, profitPercent, profitFixedTry } = req.body as {
      countryCode?: string;
      serviceType?: string;
      suppliers?: Supplier[];
      profitPercent?: number;
      profitFixedTry?: number;
    };

    const list = Array.isArray(suppliers) ? suppliers : [];
    const pct = typeof profitPercent === 'number' ? profitPercent : DEFAULT_PLATFORM_CONTEXT.profitPercent;
    const fixed = typeof profitFixedTry === 'number' ? profitFixedTry : DEFAULT_PLATFORM_CONTEXT.profitFixedTry;

    const quotes = compareAndSelectSuppliers(list, { profitPercent: pct, profitFixedTry: fixed }, countryCode, serviceType);
    const optimal = quotes.find((q) => q.isOptimal) || null;
    res.json({ optimal, quotes });
  });

  // --- Vite / Static Serving ---
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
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
    console.log(`YÜCE MARKOS server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start YÜCE MARKOS server:', err);
  process.exit(1);
});
