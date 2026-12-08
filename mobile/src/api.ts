import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { compareAndSelectSuppliers } from '../../src/shared/pricing';
import type {
  PaymentMethod,
  PaymentRequest,
  PlatformSettings,
  ServiceOrder,
  Supplier,
  SupplierQuote,
  UserAccount,
} from '../../src/shared/types';

// Ortak üretim API adresi (Vercel / Netlify / API sunucusu ile uyumlu)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://yuce-markos-esim.vercel.app';

export const ADMIN_EMAIL = 'figankerim@gmail.com';

const mobileApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const mobileAuth = getAuth(mobileApp);
export const mobileDb = getFirestore(mobileApp, firebaseConfig.firestoreDatabaseId);

const DEFAULT_MOBILE_SETTINGS: PlatformSettings = {
  bankIban: 'TR74 0001 0090 1079 5122 6050 01',
  bankAccountHolder: 'Muhammed Kerim Fiğan',
  bankName: 'T.C. Ziraat Bankası',
  btcAddress: 'bc1q9xhf20gh6pdjxt4pr8ku8h4kryg0m5hdn9tkz5',
  btcNetwork: 'BTC Mainnet',
  requiredConfirmations: 3,
  whatsappNumber: '+905520972251',
  profitPercent: 60,
  profitFixedTry: 50,
  updatedAt: new Date().toISOString(),
};

export interface MobileWorkspaceData {
  profile: UserAccount;
  settings: PlatformSettings;
  suppliers: Supplier[];
  payments: PaymentRequest[];
  orders: ServiceOrder[];
}

export function subscribeMobileAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(mobileAuth, cb);
}

export async function signInMobileWithGoogleIdToken(googleIdToken: string) {
  const credential = GoogleAuthProvider.credential(googleIdToken);
  return signInWithCredential(mobileAuth, credential);
}

export async function signOutMobile() {
  return signOut(mobileAuth);
}

async function getVerifiedIdToken(): Promise<string> {
  const user = mobileAuth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Bu işlem için doğrulanmış Gmail (Google) hesabınızla giriş yapmalısınız.');
  }
  return user.getIdToken();
}

export async function fetchMobileCloudWorkspace(user: User): Promise<MobileWorkspaceData> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Doğrulanmış Gmail (Google) hesabı gereklidir.');
  }

  const userRef = doc(mobileDb, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  const isAdmin = user.email.trim().toLowerCase() === ADMIN_EMAIL;

  let profile: UserAccount;
  if (!userSnap.exists()) {
    const displayName = (user.displayName?.trim() || 'YÜCE MARKOS Kullanıcısı').slice(0, 100);
    const batch = writeBatch(mobileDb);
    batch.set(userRef, {
      uid: user.uid,
      displayName,
      role: 'customer',
      balanceTry: 0,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(mobileDb, 'users', user.uid, 'private', 'info'), {
      uid: user.uid,
      email: user.email.slice(0, 160),
      kvkkAccepted: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    profile = {
      uid: user.uid,
      displayName,
      email: user.email,
      role: isAdmin ? 'admin' : 'customer',
      balanceTry: 0,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } else {
    const d = userSnap.data();
    profile = {
      uid: d.uid,
      displayName: d.displayName,
      email: user.email,
      role: isAdmin ? 'admin' : 'customer',
      balanceTry: Number(d.balanceTry) || 0,
      status: d.status || 'active',
      lastTxId: d.lastTxId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const [setSnap, supSnap, paySnap, ordSnap] = await Promise.all([
    getDoc(doc(mobileDb, 'platform_settings', 'default')),
    getDocs(query(collection(mobileDb, 'suppliers'), limit(50))),
    getDocs(query(collection(mobileDb, 'payments'), where('userId', '==', user.uid), limit(25))),
    getDocs(query(collection(mobileDb, 'orders'), where('userId', '==', user.uid), limit(25))),
  ]);

  const settings: PlatformSettings = setSnap.exists()
    ? {
        bankIban: setSnap.data().bankIban || DEFAULT_MOBILE_SETTINGS.bankIban,
        bankAccountHolder:
          setSnap.data().bankAccountHolder || DEFAULT_MOBILE_SETTINGS.bankAccountHolder,
        bankName: setSnap.data().bankName || DEFAULT_MOBILE_SETTINGS.bankName,
        btcAddress: setSnap.data().btcAddress || DEFAULT_MOBILE_SETTINGS.btcAddress,
        btcNetwork: setSnap.data().btcNetwork || DEFAULT_MOBILE_SETTINGS.btcNetwork,
        requiredConfirmations:
          setSnap.data().requiredConfirmations !== undefined
            ? Number(setSnap.data().requiredConfirmations)
            : DEFAULT_MOBILE_SETTINGS.requiredConfirmations,
        whatsappNumber: setSnap.data().whatsappNumber || DEFAULT_MOBILE_SETTINGS.whatsappNumber,
        profitPercent:
          setSnap.data().profitPercent !== undefined
            ? Number(setSnap.data().profitPercent)
            : DEFAULT_MOBILE_SETTINGS.profitPercent,
        profitFixedTry:
          setSnap.data().profitFixedTry !== undefined
            ? Number(setSnap.data().profitFixedTry)
            : DEFAULT_MOBILE_SETTINGS.profitFixedTry,
        updatedAt: new Date().toISOString(),
      }
    : DEFAULT_MOBILE_SETTINGS;

  const suppliers: Supplier[] = supSnap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      name: x.name,
      apiMode: x.apiMode,
      active: Boolean(x.active),
      countryCode: x.countryCode,
      countryName: x.countryName,
      serviceType: x.serviceType,
      costTry: Number(x.costTry),
      availableCount: Number(x.availableCount),
      latencyMs: Number(x.latencyMs),
      updatedAt: new Date().toISOString(),
    };
  });

  const payments: PaymentRequest[] = paySnap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      userId: x.userId,
      method: x.method,
      amountTry: Number(x.amountTry),
      status: x.status,
      senderName: x.senderName,
      paymentNote: x.paymentNote,
      txHash: x.txHash,
      confirmations: x.confirmations !== undefined ? Number(x.confirmations) : undefined,
      requiredConfirmations:
        x.requiredConfirmations !== undefined ? Number(x.requiredConfirmations) : undefined,
      idempotencyKey: x.idempotencyKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const orders: ServiceOrder[] = ordSnap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      userId: x.userId,
      supplierId: x.supplierId,
      supplierName: x.supplierName,
      countryName: x.countryName,
      serviceType: x.serviceType,
      costTry: Number(x.costTry),
      profitPercentApplied: Number(x.profitPercentApplied),
      profitFixedTryApplied: Number(x.profitFixedTryApplied),
      totalTry: Number(x.totalTry),
      assignedLabel: x.assignedLabel,
      status: x.status,
      idempotencyKey: x.idempotencyKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  return { profile, settings, suppliers, payments, orders };
}

export async function submitMobilePaymentNotification(payload: {
  userId: string;
  method: PaymentMethod;
  amountTry: number;
  senderName?: string;
  paymentNote?: string;
  txHash?: string;
  btcAddress?: string;
  requiredConfirmations?: number;
}) {
  const idem = `mob-pay-${Date.now()}`;
  const docPayload: Record<string, unknown> = {
    userId: payload.userId,
    method: payload.method,
    amountTry: Math.round(payload.amountTry * 100) / 100,
    status: 'pending',
    idempotencyKey: idem,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (payload.senderName) docPayload.senderName = payload.senderName.slice(0, 120);
  if (payload.paymentNote) docPayload.paymentNote = payload.paymentNote.slice(0, 240);
  if (payload.txHash) docPayload.txHash = payload.txHash.slice(0, 128);
  if (payload.btcAddress) docPayload.btcAddress = payload.btcAddress.slice(0, 120);
  if (payload.method === 'bitcoin') {
    docPayload.confirmations = 0;
    docPayload.requiredConfirmations = payload.requiredConfirmations || 3;
  }

  await setDoc(doc(mobileDb, 'payments', `pay-${idem}`), docPayload);
}

export async function placeMobileOrder(
  userId: string,
  supplier: SupplierQuote,
  settings: PlatformSettings,
  purpose: string
) {
  const token = await getVerifiedIdToken();
  const triage = await fetch(`${API_BASE_URL}/api/ai/triage-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      purpose,
      countryName: supplier.countryName,
      serviceType: supplier.serviceType,
    }),
  });
  const triageJson = await triage.json();
  if (!triage.ok || !triageJson.allowed) {
    throw new Error(triageJson.error || 'Sipariş güvenlik ve uyum kontrolünden geçemedi.');
  }

  const userRef = doc(mobileDb, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) {
    throw new Error('Kullanıcı hesabı Firestore üzerinde bulunamadı.');
  }
  const liveBalance = Number(userSnap.data().balanceTry) || 0;
  const nextBalance = Math.round((liveBalance - supplier.salePriceTry) * 100) / 100;
  if (nextBalance < 0) {
    throw new Error('Bakiyeniz bu işlem için yetersiz. Lütfen önce bakiye yükleyin.');
  }

  const idem = `mob-ord-${Date.now()}`;
  const orderId = `ord-${idem}`;
  const txId = `tx-${idem}`;
  const randCode = Math.floor(1000 + Math.random() * 8999);
  const assignedLabel = supplier.serviceType.toLowerCase().includes('e-sim')
    ? `eSIM-8990-${supplier.countryCode}-${randCode}`
    : `${supplier.countryCode} XXX ${randCode}`;

  const batch = writeBatch(mobileDb);
  batch.set(doc(mobileDb, 'transactions', txId), {
    userId,
    type: 'spend',
    amountTry: -supplier.salePriceTry,
    balanceBefore: liveBalance,
    balanceAfter: nextBalance,
    description: `${supplier.countryName} · ${supplier.serviceType}`.slice(0, 240),
    referenceId: orderId,
    idempotencyKey: `idem-${txId}`,
    createdAt: serverTimestamp(),
  });
  batch.update(userRef, {
    balanceTry: nextBalance,
    lastTxId: txId,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(mobileDb, 'orders', orderId), {
    userId,
    supplierId: supplier.id,
    supplierName: supplier.name.slice(0, 80),
    countryName: supplier.countryName.slice(0, 60),
    serviceType: supplier.serviceType.slice(0, 80),
    costTry: supplier.costTry,
    profitPercentApplied: settings.profitPercent,
    profitFixedTryApplied: settings.profitFixedTry,
    totalTry: supplier.salePriceTry,
    assignedLabel,
    status: 'active',
    idempotencyKey: idem,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function askMobileAiSupport(message: string, userContext: Record<string, unknown>) {
  const token = await getVerifiedIdToken();
  const res = await fetch(`${API_BASE_URL}/api/ai/support`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ message, userContext }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI destek yanıtı alınamadı.');
  return data as { reply: string; policyBlocked: boolean };
}

export { compareAndSelectSuppliers };
