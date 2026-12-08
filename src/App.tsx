import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bot,
  CheckCircle2,
  Home,
  Layers,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { MobileAndComplianceView } from './components/MobileAndComplianceView';
import { ServicesOrderView } from './components/ServicesOrderView';
import { ShowcaseView, type AppSection } from './components/ShowcaseView';
import { SupportView } from './components/SupportView';
import { WalletPaymentsView } from './components/WalletPaymentsView';
import { authorizedFetch } from './lib/apiClient';
import {
  auth,
  signInWithGoogle,
  signOutFirebase,
  testFirestoreConnection,
} from './lib/firebase';
import {
  adjustCloudUserBalance,
  createCloudPaymentRequest,
  createCloudSupplier,
  DEFAULT_SETTINGS,
  deleteCloudSupplier,
  ensureCloudUserProfile,
  fetchCloudPlatformSettings,
  fetchCloudSuppliers,
  fetchCloudUserData,
  isStrictAdminEmail,
  logCloudSupportMessage,
  placeCloudAtomicOrder,
  refundCloudOrder,
  reviewCloudPaymentRequest,
  saveCloudPlatformSettings,
  seedInitialCloudCatalogIfAdmin,
  syncCloudBtcConfirmations,
  syncFull12CountryCatalogIfAdmin,
  updateCloudSupplier,
} from './lib/firestoreService';
import { formatTry } from './shared/pricing';
import type {
  BalanceTransaction,
  PaymentMethod,
  PaymentRequest,
  PlatformSettings,
  SecurityLog,
  ServiceOrder,
  Supplier,
  SupplierQuote,
  SupportLog,
  UserAccount,
} from './shared/types';

export default function App() {
  const [section, setSection] = useState<AppSection>('vitrin');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Live Cloud State (synced per authenticated Gmail account from Firestore)
  const [cloudProfile, setCloudProfile] = useState<UserAccount | null>(null);
  const [cloudSettings, setCloudSettings] = useState<PlatformSettings>({
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  });
  const [cloudSuppliers, setCloudSuppliers] = useState<Supplier[]>([]);
  const [cloudPayments, setCloudPayments] = useState<PaymentRequest[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<BalanceTransaction[]>([]);
  const [cloudOrders, setCloudOrders] = useState<ServiceOrder[]>([]);
  const [cloudSupportLogs, setCloudSupportLogs] = useState<SupportLog[]>([]);
  const [cloudUsers, setCloudUsers] = useState<UserAccount[]>([]);
  const [cloudSecurityLogs, setCloudSecurityLogs] = useState<SecurityLog[]>([]);

  const clearCloudWorkspace = useCallback(() => {
    setCloudProfile(null);
    setCloudSuppliers([]);
    setCloudPayments([]);
    setCloudTransactions([]);
    setCloudOrders([]);
    setCloudSupportLogs([]);
    setCloudUsers([]);
    setCloudSecurityLogs([]);
    setSection('vitrin');
  }, []);

  const loadCloudData = useCallback(async (user: User) => {
    setLoadingCloud(true);
    setCloudError(null);
    try {
      const strictAdmin = isStrictAdminEmail(user.email, user.emailVerified);
      const profile = await ensureCloudUserProfile({
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        emailVerified: user.emailVerified,
      });
      setCloudProfile(profile);

      if (strictAdmin) {
        await seedInitialCloudCatalogIfAdmin();
      }

      const [settingsRes, suppliersRes, userDataRes] = await Promise.all([
        fetchCloudPlatformSettings(),
        fetchCloudSuppliers(),
        fetchCloudUserData(user.uid, strictAdmin),
      ]);

      setCloudSettings(settingsRes);
      setCloudSuppliers(suppliersRes);
      setCloudPayments(userDataRes.payments);
      setCloudTransactions(userDataRes.transactions);
      setCloudOrders(userDataRes.orders);
      setCloudSupportLogs(userDataRes.supportLogs);
      setCloudUsers(userDataRes.users.length > 0 ? userDataRes.users : [profile]);
      setCloudSecurityLogs(userDataRes.securityLogs);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Bulut verileri yüklenemedi.');
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        clearCloudWorkspace();
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified || !user.email) {
        clearCloudWorkspace();
        setCloudError('Lütfen doğrulanmış bir Gmail / Google hesabı ile giriş yapın.');
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      await loadCloudData(user);
    });

    return unsub;
  }, [clearCloudWorkspace, loadCloudData]);

  const isVerifiedSignedIn = Boolean(
    firebaseUser && firebaseUser.emailVerified && firebaseUser.email
  );
  const isAdmin = isStrictAdminEmail(firebaseUser?.email, firebaseUser?.emailVerified);

  // Never allow non-admin users to stay on the admin section
  useEffect(() => {
    if (!isAdmin && section === 'yonetim') {
      setSection('vitrin');
    }
  }, [isAdmin, section]);

  const activeUser: UserAccount = cloudProfile || {
    uid: firebaseUser?.uid || '',
    displayName: firebaseUser?.displayName || 'YÜCE MARKOS Kullanıcısı',
    email: firebaseUser?.email || undefined,
    role: isAdmin ? 'admin' : 'customer',
    balanceTry: 0,
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const handleGoogleLogin = async () => {
    setCloudError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithGoogle();
      if (!cred.user.emailVerified || !cred.user.email) {
        await signOutFirebase();
        throw new Error('Yalnızca e-posta adresi doğrulanmış Google hesapları kabul edilir.');
      }
      setAccountModalOpen(false);
      await loadCloudData(cred.user);
    } catch (err) {
      setCloudError(
        err instanceof Error ? err.message : 'Google ile oturum açma iptal edildi veya başarısız oldu.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    clearCloudWorkspace();
    setAccountModalOpen(false);
  };

  const handlePlaceOrder = async (supplier: SupplierQuote, purpose: string) => {
    if (!firebaseUser || !isVerifiedSignedIn) {
      throw new Error('Sipariş oluşturmak için Gmail (Google) hesabınızla giriş yapmalısınız.');
    }

    const triageRes = await authorizedFetch('/api/ai/triage-order', {
      method: 'POST',
      body: JSON.stringify({
        purpose,
        countryName: supplier.countryName,
        serviceType: supplier.serviceType,
      }),
    });
    const triageData = await triageRes.json();
    if (!triageRes.ok) {
      throw new Error(triageData.error || 'Sipariş güvenlik denetimi tamamlanamadı.');
    }
    if (!triageData.allowed) {
      throw new Error(
        'Belirtilen kullanım amacı platform güvenlik ve yasal uyum politikalarına aykırı bulunduğu için sipariş engellendi.'
      );
    }

    const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await placeCloudAtomicOrder({
      userId: firebaseUser.uid,
      currentBalance: activeUser.balanceTry,
      supplier,
      profitPercent: cloudSettings.profitPercent,
      profitFixedTry: cloudSettings.profitFixedTry,
      totalTry: supplier.salePriceTry,
      idempotencyKey,
    });
    await loadCloudData(firebaseUser);
  };

  const handleSubmitPayment = async (payload: {
    method: PaymentMethod;
    amountTry: number;
    senderName?: string;
    paymentNote?: string;
    receiptFileName?: string;
    receiptPreviewDataUrl?: string;
    txHash?: string;
  }) => {
    if (!firebaseUser || !isVerifiedSignedIn) {
      throw new Error('Ödeme bildirimi oluşturmak için Gmail (Google) hesabınızla giriş yapmalısınız.');
    }

    const idempotencyKey = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await createCloudPaymentRequest({
      userId: firebaseUser.uid,
      method: payload.method,
      amountTry: payload.amountTry,
      senderName: payload.senderName,
      paymentNote: payload.paymentNote,
      receiptFileName: payload.receiptFileName,
      btcAddress: payload.method === 'bitcoin' ? cloudSettings.btcAddress : undefined,
      txHash: payload.txHash,
      requiredConfirmations: cloudSettings.requiredConfirmations,
      idempotencyKey,
    });
    await loadCloudData(firebaseUser);
  };

  const handleCheckBtcStatus = async (txHash: string, _currentConfirmations?: number) => {
    const res = await authorizedFetch('/api/payments/btc/verify', {
      method: 'POST',
      body: JSON.stringify({
        txHash,
        expectedAddress: cloudSettings.btcAddress,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Blockchain sorgusu başarısız.');
    return data;
  };

  const handleSyncBtcVerification = async (payment: PaymentRequest) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Bu işlem için yönetici yetkisi gereklidir.');
    }
    if (!payment.txHash) {
      throw new Error('Bu ödeme bildiriminde geçerli bir TXID bulunmuyor.');
    }
    const res = await authorizedFetch('/api/payments/btc/verify', {
      method: 'POST',
      body: JSON.stringify({
        txHash: payment.txHash,
        expectedAddress: payment.btcAddress || cloudSettings.btcAddress,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Blockchain doğrulama servisine ulaşılamadı.');
    await syncCloudBtcConfirmations(payment, Number(data.confirmations) || 0);
    await loadCloudData(firebaseUser);
  };

  const handleReviewPayment = async (
    payment: PaymentRequest,
    action: 'approve' | 'reject',
    reviewNote: string
  ) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Ödeme onaylama veya reddetme yetkisi yalnızca yetkili yöneticiye aittir.');
    }
    await reviewCloudPaymentRequest(payment, action, reviewNote, firebaseUser.uid);
    await loadCloudData(firebaseUser);
  };

  const handleSyncFullCatalog = async (): Promise<number> => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Katalog senkronizasyonu için yönetici yetkisi gereklidir.');
    }
    const added = await syncFull12CountryCatalogIfAdmin();
    await loadCloudData(firebaseUser);
    return added;
  };

  const handleAddSupplier = async (supplier: Omit<Supplier, 'id' | 'updatedAt'>) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Tedarikçi ekleme yetkisi yalnızca yöneticiye aittir.');
    }
    await createCloudSupplier(supplier);
    await loadCloudData(firebaseUser);
  };

  const handleToggleSupplier = async (supplier: Supplier) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Tedarikçi güncelleme yetkisi yalnızca yöneticiye aittir.');
    }
    await updateCloudSupplier(supplier.id, { active: !supplier.active });
    await loadCloudData(firebaseUser);
  };

  const handleDeleteSupplier = async (id: string) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Tedarikçi silme yetkisi yalnızca yöneticiye aittir.');
    }
    await deleteCloudSupplier(id);
    await loadCloudData(firebaseUser);
  };

  const handleUpdateSettings = async (next: Omit<PlatformSettings, 'updatedAt'>) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Platform ayarlarını değiştirme yetkisi yalnızca yöneticiye aittir.');
    }
    await saveCloudPlatformSettings(next);
    await loadCloudData(firebaseUser);
  };

  const handleRefundOrder = async (order: ServiceOrder) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Sipariş iadesi yetkisi yalnızca yöneticiye aittir.');
    }
    await refundCloudOrder(order, firebaseUser.uid);
    await loadCloudData(firebaseUser);
  };

  const handleAdjustUserBalance = async (uid: string, amountTry: number, reason: string) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Bakiye düzenleme yetkisi yalnızca yöneticiye aittir.');
    }
    await adjustCloudUserBalance(uid, amountTry, reason, firebaseUser.uid);
    await loadCloudData(firebaseUser);
  };

  const handleRecordSupportLog = async (payload: {
    userMessage: string;
    assistantReply: string;
    category: string;
    urgencyScore: number;
    escalatedToWhatsapp: boolean;
    policyBlocked: boolean;
  }) => {
    if (!firebaseUser || !isVerifiedSignedIn) return;
    await logCloudSupportMessage({
      userId: firebaseUser.uid,
      ...payload,
    });
    await loadCloudData(firebaseUser);
  };

  // --- Auth Gate 1: Initial Session Check ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="text-2xl font-display font-extrabold tracking-tight text-blue-700">
          YÜCE MARKOS
        </div>
        <div className="text-sm text-slate-600">Güvenli Gmail oturumu kontrol ediliyor...</div>
      </div>
    );
  }

  // --- Auth Gate 2: Mandatory Verified Google Sign-In ---
  if (!isVerifiedSignedIn) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
            <span className="text-lg font-display font-extrabold tracking-tight text-blue-700">
              YÜCE MARKOS
            </span>
            <a
              href={`https://wa.me/${DEFAULT_SETTINGS.whatsappNumber.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              WhatsApp: {DEFAULT_SETTINGS.whatsappNumber}
            </a>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
                <Lock className="w-4 h-4" />
                <span>Zorunlu Gmail Kimlik Doğrulaması</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                YÜCE MARKOS Platformuna Giriş Yapın
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Bakiyenize, 12+ ülke e-SIM ve yetkili hat siparişlerinize, Havale/EFT ile Bitcoin
                ödeme bildirimlerinize erişmek için Google (Gmail) hesabınızla giriş yapmanız
                gerekmektedir.
              </p>
            </div>

            {cloudError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
                {cloudError}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Her yeni kullanıcı <strong>0,00 TL</strong> bakiye ile başlar; gerçek ödeme
                  onayı olmadan bakiye tanımlanmaz.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Aynı Gmail hesabıyla farklı telefon veya tarayıcıdan giriş yaptığınızda gerçek
                  bakiyeniz ve siparişleriniz bulutta senkronize yüklenir.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Yönetici paneli ve finansal onay yetkileri yalnızca doğrulanmış yönetici hesabına
                  kilitlidir.
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleLogin}
                className="w-full inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {signingIn ? 'Google Oturumu Açılıyor...' : 'Gmail (Google Hesabı) ile Giriş Yap'}
                </span>
              </button>

              {firebaseUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Mevcut Oturumu Kapat ve Farklı Hesap Seç
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'vitrin', label: 'Vitrin', icon: Home },
    { id: 'hizmetler', label: 'Hizmetler', icon: Layers },
    { id: 'bakiye', label: 'Bakiye', icon: Wallet },
    { id: 'destek', label: 'Destek', icon: Bot },
    ...(isAdmin ? [{ id: 'yonetim' as AppSection, label: 'Yönetim', icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setSection('vitrin')}
            className="text-lg font-display font-extrabold tracking-tight text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            YÜCE MARKOS
          </button>

          {/* Zone 2: Concise single-line nav links (Admin shown strictly to figankerim@gmail.com) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  section === item.id
                    ? 'text-blue-700 border-blue-700 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <span>
                {isAdmin ? `Yönetici · ${formatTry(activeUser.balanceTry)}` : formatTry(activeUser.balanceTry)}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        {cloudError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
            Bulut senkronizasyonu hatası: {cloudError}
          </div>
        )}

        {loadingCloud && !cloudProfile ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Hesabınıza ait gerçek bakiye ve siparişler yükleniyor...
          </div>
        ) : (
          <>
            {section === 'vitrin' && (
              <ShowcaseView
                settings={cloudSettings}
                userEmail={firebaseUser?.email || activeUser.email}
                userBalanceTry={activeUser.balanceTry}
                isAdmin={isAdmin}
                onNavigate={(next) => {
                  if (next === 'yonetim' && !isAdmin) return;
                  setSection(next);
                }}
              />
            )}

            {section === 'hizmetler' && (
              <ServicesOrderView
                suppliers={cloudSuppliers}
                settings={cloudSettings}
                orders={cloudOrders}
                userBalanceTry={activeUser.balanceTry}
                onPlaceOrder={handlePlaceOrder}
                onGoToWallet={() => setSection('bakiye')}
              />
            )}

            {section === 'bakiye' && (
              <WalletPaymentsView
                settings={cloudSettings}
                userBalanceTry={activeUser.balanceTry}
                payments={cloudPayments}
                transactions={cloudTransactions}
                onSubmitPayment={handleSubmitPayment}
                onCheckBtcStatus={handleCheckBtcStatus}
              />
            )}

            {section === 'destek' && (
              <SupportView
                settings={cloudSettings}
                userId={activeUser.uid}
                userName={activeUser.displayName}
                userBalanceTry={activeUser.balanceTry}
                payments={cloudPayments}
                orders={cloudOrders}
                onRecordSupportLog={handleRecordSupportLog}
              />
            )}

            {section === 'yonetim' && isAdmin && (
              <AdminPanelView
                settings={cloudSettings}
                users={cloudUsers}
                suppliers={cloudSuppliers}
                payments={cloudPayments}
                orders={cloudOrders}
                supportLogs={cloudSupportLogs}
                securityLogs={cloudSecurityLogs}
                onReviewPayment={handleReviewPayment}
                onSyncBtcVerification={handleSyncBtcVerification}
                onSyncFullCatalog={handleSyncFullCatalog}
                onAddSupplier={handleAddSupplier}
                onToggleSupplier={handleToggleSupplier}
                onDeleteSupplier={handleDeleteSupplier}
                onUpdateSettings={handleUpdateSettings}
                onRefundOrder={handleRefundOrder}
                onAdjustUserBalance={handleAdjustUserBalance}
              />
            )}

            {section === 'mobil-kvkk' && (
              <MobileAndComplianceView
                settings={cloudSettings}
                userBalanceTry={activeUser.balanceTry}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-slate-50/70 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="font-semibold text-slate-800">
            YÜCE MARKOS · Web, Android ve iOS İletişim Platformu
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setSection('mobil-kvkk')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Mobil Uygulamalar (Expo) & KVKK
            </button>
            <a
              href={`https://wa.me/${cloudSettings.whatsappNumber.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900"
            >
              Resmî WhatsApp: {cloudSettings.whatsappNumber}
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid h-16 ${
          isAdmin ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-blue-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Info & Cloud Controls Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Google Hesap Bilgileri</h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Kapat
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-sm">
              <div className="font-semibold text-slate-900">{activeUser.displayName}</div>
              <div className="text-xs text-slate-600">{firebaseUser?.email}</div>
              <div className="text-xs text-slate-500">
                Yetki: {isAdmin ? 'Yetkili Yönetici' : 'Müşteri'} · Gerçek Bakiye:{' '}
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatTry(activeUser.balanceTry)}
                </span>
              </div>
              <div className="text-xs text-blue-700">
                Firebase Bulut Senkronizasyonu Aktif
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  if (firebaseUser) {
                    await loadCloudData(firebaseUser);
                  }
                  setAccountModalOpen(false);
                }}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 text-sm font-medium border border-slate-200 hover:border-blue-700 rounded-xl cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-blue-700" />
                  Bakiye ve Siparişleri Yenile
                </span>
                <span className="text-xs text-slate-500">Bulut Eşitle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAccountModalOpen(false);
                  setSection('mobil-kvkk');
                }}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 text-sm font-medium border border-slate-200 hover:border-blue-700 rounded-xl cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-700" />
                  Android / iOS Expo & KVKK
                </span>
                <span className="text-xs text-slate-500">Yasal & Mobil</span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Güvenli Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
