import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  BalanceTransaction,
  PaymentMethod,
  PaymentRequest,
  PlatformSettings,
  SecurityLog,
  ServiceOrder,
  Supplier,
  SupportLog,
  UserAccount,
} from '../shared/types';

export const ADMIN_BOOTSTRAP_EMAIL = 'figankerim@gmail.com';

export function isStrictAdminEmail(
  email: string | null | undefined,
  emailVerified?: boolean | null
): boolean {
  return Boolean(
    emailVerified && email && email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL
  );
}

function tsToIso(val: unknown): string {
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as Timestamp).toDate === 'function'
  ) {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export const DEFAULT_SETTINGS: Omit<PlatformSettings, 'updatedAt'> = {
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

const INITIAL_CORE_SUPPLIERS: Array<Omit<Supplier, 'updatedAt'>> = [
  {
    id: 'sup-tr-anadolu',
    name: 'Anadolu Telekom Bayi API',
    apiMode: 'official_api',
    active: true,
    countryCode: 'TR',
    countryName: 'Türkiye',
    serviceType: 'Kurumsal Doğrulama Hattı',
    costTry: 40,
    availableCount: 48,
    latencyMs: 95,
  },
  {
    id: 'sup-tr-esim',
    name: 'TurkNet Global e-SIM Hub',
    apiMode: 'official_api',
    active: true,
    countryCode: 'TR',
    countryName: 'Türkiye',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 95,
    availableCount: 64,
    latencyMs: 110,
  },
  {
    id: 'sup-us-atlas',
    name: 'Atlas Global Carrier',
    apiMode: 'official_api',
    active: true,
    countryCode: 'US',
    countryName: 'Amerika Birleşik Devletleri',
    serviceType: 'e-SIM 15 GB Veri Paketi',
    costTry: 140,
    availableCount: 35,
    latencyMs: 135,
  },
  {
    id: 'sup-gb-london',
    name: 'Thames Voice & e-SIM Gateway',
    apiMode: 'official_api',
    active: true,
    countryCode: 'GB',
    countryName: 'Birleşik Krallık',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 115,
    availableCount: 32,
    latencyMs: 120,
  },
  {
    id: 'sup-de-euro',
    name: 'EuroConnect Reseller API',
    apiMode: 'official_api',
    active: true,
    countryCode: 'DE',
    countryName: 'Almanya',
    serviceType: 'Kurumsal Doğrulama Hattı',
    costTry: 50,
    availableCount: 40,
    latencyMs: 118,
  },
  {
    id: 'sup-de-esim',
    name: 'Rhein Mobil e-SIM',
    apiMode: 'official_api',
    active: true,
    countryCode: 'DE',
    countryName: 'Almanya',
    serviceType: 'e-SIM 20 GB Veri Paketi',
    costTry: 165,
    availableCount: 27,
    latencyMs: 125,
  },
  {
    id: 'sup-ae-gulf',
    name: 'Gulf Telecom Exchange',
    apiMode: 'official_api',
    active: true,
    countryCode: 'AE',
    countryName: 'Birleşik Arap Emirlikleri',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 190,
    availableCount: 18,
    latencyMs: 160,
  },
  {
    id: 'sup-jp-tokyo',
    name: 'Nippon Roaming Partner',
    apiMode: 'official_api',
    active: true,
    countryCode: 'JP',
    countryName: 'Japonya',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 175,
    availableCount: 21,
    latencyMs: 190,
  },
  {
    id: 'sup-nl-nord',
    name: 'Nordic Carrier Hub',
    apiMode: 'official_api',
    active: true,
    countryCode: 'NL',
    countryName: 'Hollanda',
    serviceType: 'Sesli & SMS Bildirim Kanalı',
    costTry: 45,
    availableCount: 31,
    latencyMs: 130,
  },
  {
    id: 'sup-fr-paris',
    name: 'Hexagone e-SIM Connect',
    apiMode: 'official_api',
    active: true,
    countryCode: 'FR',
    countryName: 'Fransa',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 110,
    availableCount: 26,
    latencyMs: 132,
  },
];

const EXTRA_COUNTRY_SUPPLIERS: Array<Omit<Supplier, 'updatedAt'>> = [
  {
    id: 'sup-tr-marmara',
    name: 'Marmara İletişim Ağı',
    apiMode: 'official_api',
    active: true,
    countryCode: 'TR',
    countryName: 'Türkiye',
    serviceType: 'Kurumsal Doğrulama Hattı',
    costTry: 48,
    availableCount: 22,
    latencyMs: 155,
  },
  {
    id: 'sup-us-vox',
    name: 'Liberty SIP & SMS Gateway',
    apiMode: 'official_api',
    active: true,
    countryCode: 'US',
    countryName: 'Amerika Birleşik Devletleri',
    serviceType: 'Kurumsal Doğrulama Hattı',
    costTry: 55,
    availableCount: 29,
    latencyMs: 145,
  },
  {
    id: 'sup-ca-maple',
    name: 'NorthLink Reseller API',
    apiMode: 'official_api',
    active: true,
    countryCode: 'CA',
    countryName: 'Kanada',
    serviceType: 'Kurumsal Doğrulama Hattı',
    costTry: 60,
    availableCount: 19,
    latencyMs: 150,
  },
  {
    id: 'sup-sg-lion',
    name: 'SingaTel Data Bridge',
    apiMode: 'official_api',
    active: true,
    countryCode: 'SG',
    countryName: 'Singapur',
    serviceType: 'e-SIM 15 GB Veri Paketi',
    costTry: 160,
    availableCount: 24,
    latencyMs: 175,
  },
  {
    id: 'sup-es-iberia',
    name: 'Iberia Mobil Gateway',
    apiMode: 'official_api',
    active: true,
    countryCode: 'ES',
    countryName: 'İspanya',
    serviceType: 'e-SIM 10 GB Veri Paketi',
    costTry: 105,
    availableCount: 30,
    latencyMs: 128,
  },
  {
    id: 'sup-ch-alpine',
    name: 'Helvetia Secure Line',
    apiMode: 'official_api',
    active: true,
    countryCode: 'CH',
    countryName: 'İsviçre',
    serviceType: 'Sesli & SMS Bildirim Kanalı',
    costTry: 75,
    availableCount: 16,
    latencyMs: 112,
  },
];

export async function ensureCloudUserProfile(firebaseUser: {
  uid: string;
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
}): Promise<UserAccount> {
  const userPath = `users/${firebaseUser.uid}`;
  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);
    const strictAdmin = isStrictAdminEmail(firebaseUser.email, firebaseUser.emailVerified);

    if (!snap.exists()) {
      const displayName = (firebaseUser.displayName?.trim() || 'YÜCE MARKOS Kullanıcısı').slice(
        0,
        100
      );
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: firebaseUser.uid,
        displayName,
        role: 'customer',
        balanceTry: 0,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
        uid: firebaseUser.uid,
        email: (firebaseUser.email || 'user@yucemarkos.local').slice(0, 160),
        kvkkAccepted: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      return {
        uid: firebaseUser.uid,
        displayName,
        email: firebaseUser.email || undefined,
        role: strictAdmin ? 'admin' : 'customer',
        balanceTry: 0,
        status: 'active',
        kvkkAccepted: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = snap.data();
    let privateEmail = firebaseUser.email || undefined;
    try {
      const privSnap = await getDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'));
      if (privSnap.exists()) {
        privateEmail = privSnap.data().email || privateEmail;
      }
    } catch {
      // Ignore private subdoc if missing
    }

    return {
      uid: data.uid,
      displayName: data.displayName,
      email: privateEmail,
      role: strictAdmin ? 'admin' : 'customer',
      balanceTry: Number(data.balanceTry) || 0,
      status: data.status || 'active',
      kvkkAccepted: true,
      lastTxId: data.lastTxId,
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function fetchCloudPlatformSettings(): Promise<PlatformSettings> {
  const path = 'platform_settings/default';
  try {
    const snap = await getDoc(doc(db, 'platform_settings', 'default'));
    if (!snap.exists()) {
      return { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() };
    }
    const d = snap.data();
    return {
      bankIban: d.bankIban || DEFAULT_SETTINGS.bankIban,
      bankAccountHolder: d.bankAccountHolder || DEFAULT_SETTINGS.bankAccountHolder,
      bankName: d.bankName || DEFAULT_SETTINGS.bankName,
      btcAddress: d.btcAddress || DEFAULT_SETTINGS.btcAddress,
      btcNetwork: d.btcNetwork || DEFAULT_SETTINGS.btcNetwork,
      requiredConfirmations:
        d.requiredConfirmations !== undefined
          ? Number(d.requiredConfirmations)
          : DEFAULT_SETTINGS.requiredConfirmations,
      whatsappNumber: d.whatsappNumber || DEFAULT_SETTINGS.whatsappNumber,
      profitPercent:
        d.profitPercent !== undefined ? Number(d.profitPercent) : DEFAULT_SETTINGS.profitPercent,
      profitFixedTry:
        d.profitFixedTry !== undefined ? Number(d.profitFixedTry) : DEFAULT_SETTINGS.profitFixedTry,
      updatedAt: tsToIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPlatformSettings(
  settings: Omit<PlatformSettings, 'updatedAt'>
): Promise<void> {
  const path = 'platform_settings/default';
  try {
    await setDoc(doc(db, 'platform_settings', 'default'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudSuppliers(): Promise<Supplier[]> {
  const path = 'suppliers';
  try {
    const q = query(collection(db, 'suppliers'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        apiMode: data.apiMode,
        active: Boolean(data.active),
        countryCode: data.countryCode,
        countryName: data.countryName,
        serviceType: data.serviceType,
        costTry: Number(data.costTry),
        availableCount: Number(data.availableCount),
        latencyMs: Number(data.latencyMs),
        updatedAt: tsToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedInitialCloudCatalogIfAdmin(): Promise<void> {
  try {
    const settingsSnap = await getDoc(doc(db, 'platform_settings', 'default'));
    if (!settingsSnap.exists()) {
      await setDoc(doc(db, 'platform_settings', 'default'), {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      const supSnap = await getDocs(query(collection(db, 'suppliers'), limit(1)));
      if (supSnap.empty) {
        const batch = writeBatch(db);
        for (const s of INITIAL_CORE_SUPPLIERS) {
          const { id, ...rest } = s;
          batch.set(doc(db, 'suppliers', id), { ...rest, updatedAt: serverTimestamp() });
        }
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform_settings');
  }
}

export async function syncFull12CountryCatalogIfAdmin(): Promise<number> {
  try {
    const existingSnap = await getDocs(query(collection(db, 'suppliers'), limit(50)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const allCatalog = [...INITIAL_CORE_SUPPLIERS, ...EXTRA_COUNTRY_SUPPLIERS];
    const missing = allCatalog.filter((item) => !existingIds.has(item.id));
    if (missing.length === 0) return 0;

    const batch = writeBatch(db);
    for (const s of missing) {
      const { id, ...rest } = s;
      batch.set(doc(db, 'suppliers', id), { ...rest, updatedAt: serverTimestamp() });
    }
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'suppliers');
  }
}

export async function createCloudSupplier(
  supplier: Omit<Supplier, 'id' | 'updatedAt'>
): Promise<string> {
  const id = `sup-${Date.now()}`;
  try {
    await setDoc(doc(db, 'suppliers', id), {
      name: supplier.name.trim().slice(0, 80),
      apiMode: supplier.apiMode,
      active: Boolean(supplier.active),
      countryCode: supplier.countryCode.trim().toUpperCase().slice(0, 8),
      countryName: supplier.countryName.trim().slice(0, 60),
      serviceType: supplier.serviceType.trim().slice(0, 80),
      costTry: Math.max(0, Number(supplier.costTry) || 0),
      availableCount: Math.max(0, Math.floor(Number(supplier.availableCount) || 0)),
      latencyMs: Math.max(10, Math.floor(Number(supplier.latencyMs) || 120)),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `suppliers/${id}`);
  }
}

export async function updateCloudSupplier(
  id: string,
  patch: Partial<Omit<Supplier, 'id' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'suppliers', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suppliers/${id}`);
  }
}

export async function deleteCloudSupplier(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suppliers/${id}`);
  }
}

export async function fetchCloudUserData(uid: string, isAdmin: boolean) {
  try {
    const paymentsQuery = isAdmin
      ? query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'payments'), where('userId', '==', uid), limit(50));

    const txQuery = isAdmin
      ? query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'transactions'), where('userId', '==', uid), limit(50));

    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'orders'), where('userId', '==', uid), limit(50));

    const supportQuery = isAdmin
      ? query(collection(db, 'support_logs'), orderBy('createdAt', 'desc'), limit(40))
      : query(collection(db, 'support_logs'), where('userId', '==', uid), limit(40));

    const [pSnap, tSnap, oSnap, sSnap] = await Promise.all([
      getDocs(paymentsQuery),
      getDocs(txQuery),
      getDocs(ordersQuery),
      getDocs(supportQuery),
    ]);

    let users: UserAccount[] = [];
    let securityLogs: SecurityLog[] = [];
    const userDisplayMap = new Map<string, string>();

    if (isAdmin) {
      const [uSnap, secSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'security_logs'), orderBy('createdAt', 'desc'), limit(50))),
      ]);
      users = uSnap.docs.map((d) => {
        const x = d.data();
        userDisplayMap.set(x.uid, x.displayName);
        return {
          uid: x.uid,
          displayName: x.displayName,
          role: x.role,
          balanceTry: Number(x.balanceTry) || 0,
          status: x.status,
          lastTxId: x.lastTxId,
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      });
      securityLogs = secSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          actorUid: x.actorUid,
          eventType: x.eventType,
          severity: x.severity,
          detail: x.detail,
          createdAt: tsToIso(x.createdAt),
        };
      });
    }

    const payments: PaymentRequest[] = pSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          userId: x.userId,
          userDisplayName: userDisplayMap.get(x.userId),
          method: x.method,
          amountTry: Number(x.amountTry),
          status: x.status,
          senderName: x.senderName,
          paymentNote: x.paymentNote,
          receiptFileName: x.receiptFileName,
          btcAddress: x.btcAddress,
          txHash: x.txHash,
          confirmations: x.confirmations !== undefined ? Number(x.confirmations) : undefined,
          requiredConfirmations:
            x.requiredConfirmations !== undefined ? Number(x.requiredConfirmations) : undefined,
          reviewNote: x.reviewNote,
          idempotencyKey: x.idempotencyKey,
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const transactions: BalanceTransaction[] = tSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          userId: x.userId,
          type: x.type,
          amountTry: Number(x.amountTry),
          balanceBefore: Number(x.balanceBefore),
          balanceAfter: Number(x.balanceAfter),
          description: x.description,
          referenceId: x.referenceId,
          idempotencyKey: x.idempotencyKey,
          createdAt: tsToIso(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const orders: ServiceOrder[] = oSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          userId: x.userId,
          userDisplayName: userDisplayMap.get(x.userId),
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
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const supportLogs: SupportLog[] = sSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          userId: x.userId,
          userDisplayName: userDisplayMap.get(x.userId),
          userMessage: x.userMessage,
          assistantReply: x.assistantReply,
          category: x.category,
          urgencyScore: Number(x.urgencyScore),
          escalatedToWhatsapp: Boolean(x.escalatedToWhatsapp),
          policyBlocked: Boolean(x.policyBlocked),
          createdAt: tsToIso(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return { payments, transactions, orders, supportLogs, users, securityLogs };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function createCloudPaymentRequest(input: {
  userId: string;
  method: PaymentMethod;
  amountTry: number;
  senderName?: string;
  paymentNote?: string;
  receiptFileName?: string;
  btcAddress?: string;
  txHash?: string;
  requiredConfirmations?: number;
  idempotencyKey: string;
}): Promise<string> {
  const id = `pay-${input.idempotencyKey}`;
  try {
    const payload: Record<string, unknown> = {
      userId: input.userId,
      method: input.method,
      amountTry: Math.round(input.amountTry * 100) / 100,
      status: 'pending',
      idempotencyKey: input.idempotencyKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.senderName) payload.senderName = input.senderName.slice(0, 120);
    if (input.paymentNote) payload.paymentNote = input.paymentNote.slice(0, 240);
    if (input.receiptFileName) payload.receiptFileName = input.receiptFileName.slice(0, 120);
    if (input.btcAddress) payload.btcAddress = input.btcAddress.slice(0, 120);
    if (input.txHash) payload.txHash = input.txHash.slice(0, 128);
    if (input.method === 'bitcoin') {
      payload.confirmations = 0;
      payload.requiredConfirmations = input.requiredConfirmations || 3;
    }

    await setDoc(doc(db, 'payments', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payments/${id}`);
  }
}

export async function syncCloudBtcConfirmations(
  payment: PaymentRequest,
  confirmations: number
): Promise<void> {
  const payPath = `payments/${payment.id}`;
  try {
    const bounded = Math.max(0, Math.min(100, Math.floor(confirmations)));
    await updateDoc(doc(db, 'payments', payment.id), {
      confirmations: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, payPath);
  }
}

export async function reviewCloudPaymentRequest(
  payment: PaymentRequest,
  action: 'approve' | 'reject',
  reviewNote: string,
  adminUid: string
): Promise<void> {
  const payPath = `payments/${payment.id}`;
  try {
    const payRef = doc(db, 'payments', payment.id);
    const paySnap = await getDoc(payRef);
    if (!paySnap.exists()) {
      throw new Error('Ödeme bildirimi Firestore üzerinde bulunamadı.');
    }
    if (paySnap.data().status !== 'pending') {
      throw new Error('Bu ödeme bildirimi zaten sonuçlandırılmış (çift işlem engellendi).');
    }

    if (action === 'reject') {
      await updateDoc(payRef, {
        status: 'rejected',
        reviewNote: reviewNote.slice(0, 240) || 'Ödeme reddedildi.',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const reqConf = Number(paySnap.data().requiredConfirmations) || 3;
    const curConf = Number(paySnap.data().confirmations) || 0;
    if (payment.method === 'bitcoin' && curConf < reqConf) {
      throw new Error(
        `Bitcoin ödemesi için en az ${reqConf} ağ onayı doğrulanmadan bakiye eklenemez.`
      );
    }

    const userRef = doc(db, 'users', payment.userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('Kullanıcı hesabı Firestore üzerinde bulunamadı.');
    }
    const currentBalance = Number(userSnap.data().balanceTry) || 0;
    const nextBalance = Math.round((currentBalance + payment.amountTry) * 100) / 100;
    const txId = `tx-app-${payment.id}`;

    const batch = writeBatch(db);
    batch.update(payRef, {
      status: 'approved',
      reviewNote: reviewNote.slice(0, 240) || 'Yönetici tarafından doğrulandı.',
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      balanceTry: nextBalance,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'transactions', txId), {
      userId: payment.userId,
      type: 'topup',
      amountTry: payment.amountTry,
      balanceBefore: currentBalance,
      balanceAfter: nextBalance,
      description: `${payment.method === 'bitcoin' ? 'Bitcoin (BTC)' : 'Banka Havalesi'} Onayı`,
      referenceId: payment.id,
      idempotencyKey: `idem-${txId}`,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'security_logs', `sec-${Date.now()}`), {
      actorUid: adminUid,
      eventType: 'CLOUD_PAYMENT_APPROVED',
      severity: 'info',
      detail: `${payment.id} onaylandı (${payment.amountTry.toFixed(2)} TL).`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, payPath);
  }
}

export async function placeCloudAtomicOrder(input: {
  userId: string;
  currentBalance: number;
  supplier: Supplier;
  profitPercent: number;
  profitFixedTry: number;
  totalTry: number;
  idempotencyKey: string;
}): Promise<void> {
  const orderId = `ord-${input.idempotencyKey}`;
  const txId = `tx-${input.idempotencyKey}`;

  try {
    const userRef = doc(db, 'users', input.userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('Kullanıcı profili bulunamadı.');
    }
    const liveBalance = Number(userSnap.data().balanceTry) || 0;
    const nextBalance = Math.round((liveBalance - input.totalTry) * 100) / 100;
    if (nextBalance < 0) {
      throw new Error(
        `Yetersiz bakiye. Mevcut bakiyeniz: ${liveBalance.toFixed(2)} TL, gereken tutar: ${input.totalTry.toFixed(2)} TL.`
      );
    }

    const dialMap: Record<string, string> = {
      TR: '+90',
      US: '+1',
      GB: '+44',
      DE: '+49',
      AE: '+971',
      JP: '+81',
      NL: '+31',
      FR: '+33',
      CA: '+1',
      SG: '+65',
      ES: '+34',
      CH: '+41',
    };
    const isEsim = input.supplier.serviceType.toLowerCase().includes('e-sim');
    const randCode = Math.floor(1000 + Math.random() * 8999);
    const assignedLabel = isEsim
      ? `eSIM-8990-${input.supplier.countryCode}-${randCode}`
      : `${dialMap[input.supplier.countryCode] || '+90'} XXX ${randCode}`;

    const batch = writeBatch(db);
    batch.set(doc(db, 'transactions', txId), {
      userId: input.userId,
      type: 'spend',
      amountTry: -input.totalTry,
      balanceBefore: liveBalance,
      balanceAfter: nextBalance,
      description: `${input.supplier.countryName} · ${input.supplier.serviceType}`.slice(0, 240),
      referenceId: orderId,
      idempotencyKey: `idem-${txId}`,
      createdAt: serverTimestamp(),
    });
    batch.update(userRef, {
      balanceTry: nextBalance,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'orders', orderId), {
      userId: input.userId,
      supplierId: input.supplier.id,
      supplierName: input.supplier.name.slice(0, 80),
      countryName: input.supplier.countryName.slice(0, 60),
      serviceType: input.supplier.serviceType.slice(0, 80),
      costTry: input.supplier.costTry,
      profitPercentApplied: input.profitPercent,
      profitFixedTryApplied: input.profitFixedTry,
      totalTry: input.totalTry,
      assignedLabel,
      status: 'active',
      idempotencyKey: input.idempotencyKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function refundCloudOrder(order: ServiceOrder, adminUid: string): Promise<void> {
  const orderPath = `orders/${order.id}`;
  try {
    const orderRef = doc(db, 'orders', order.id);
    const orderSnap = await getDoc(orderRef);
    if (!orderSnap.exists()) {
      throw new Error('Sipariş kaydı bulunamadı.');
    }
    if (orderSnap.data().status === 'refunded') {
      throw new Error('Bu sipariş zaten iade edilmiş.');
    }

    const userRef = doc(db, 'users', order.userId);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('Kullanıcı hesabı bulunamadı.');
    }

    const currentBalance = Number(userSnap.data().balanceTry) || 0;
    const nextBalance = Math.round((currentBalance + order.totalTry) * 100) / 100;
    const txId = `tx-ref-${order.id}`;

    const batch = writeBatch(db);
    batch.update(orderRef, {
      status: 'refunded',
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      balanceTry: nextBalance,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'transactions', txId), {
      userId: order.userId,
      type: 'refund',
      amountTry: order.totalTry,
      balanceBefore: currentBalance,
      balanceAfter: nextBalance,
      description: `Sipariş İadesi (${order.id})`.slice(0, 240),
      referenceId: order.id,
      idempotencyKey: `idem-${txId}`,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'security_logs', `sec-${Date.now()}`), {
      actorUid: adminUid,
      eventType: 'ORDER_REFUNDED',
      severity: 'info',
      detail: `${order.id} tutarı (${order.totalTry.toFixed(2)} TL) iade edildi.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function adjustCloudUserBalance(
  targetUid: string,
  amountTry: number,
  reason: string,
  adminUid: string
): Promise<void> {
  if (typeof amountTry !== 'number' || Number.isNaN(amountTry) || amountTry === 0) {
    throw new Error('Geçerli bir bakiye farkı girin.');
  }
  const userPath = `users/${targetUid}`;
  try {
    const userRef = doc(db, 'users', targetUid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('Kullanıcı hesabı Firestore üzerinde bulunamadı.');
    }

    const currentBalance = Number(userSnap.data().balanceTry) || 0;
    const nextBalance = Math.max(0, Math.round((currentBalance + amountTry) * 100) / 100);
    const delta = Math.round((nextBalance - currentBalance) * 100) / 100;
    const stamp = Date.now();
    const txId = `tx-adj-${stamp}`;

    const batch = writeBatch(db);
    batch.update(userRef, {
      balanceTry: nextBalance,
      lastTxId: txId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'transactions', txId), {
      userId: targetUid,
      type: 'admin_adjustment',
      amountTry: delta,
      balanceBefore: currentBalance,
      balanceAfter: nextBalance,
      description: (reason.trim() || 'Yönetici bakiye düzenlemesi').slice(0, 240),
      referenceId: `adj-${stamp}`,
      idempotencyKey: `idem-${txId}`,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'security_logs', `sec-${stamp}`), {
      actorUid: adminUid,
      eventType: 'ADMIN_BALANCE_ADJUSTMENT',
      severity: 'warning',
      detail: `${targetUid} bakiyesi güncellendi: ${currentBalance.toFixed(2)} TL -> ${nextBalance.toFixed(2)} TL.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function logCloudSupportMessage(
  entry: Omit<SupportLog, 'id' | 'createdAt'>
): Promise<void> {
  const id = `sup-${Date.now()}`;
  try {
    await setDoc(doc(db, 'support_logs', id), {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_logs/${id}`);
  }
}
