import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trash2,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { calculateSalePrice, formatTry } from '../shared/pricing';
import type {
  PaymentRequest,
  PlatformSettings,
  SecurityLog,
  ServiceOrder,
  Supplier,
  SupportLog,
  UserAccount,
} from '../shared/types';

interface AdminPanelViewProps {
  settings: PlatformSettings;
  users: UserAccount[];
  suppliers: Supplier[];
  payments: PaymentRequest[];
  orders: ServiceOrder[];
  supportLogs: SupportLog[];
  securityLogs: SecurityLog[];
  onReviewPayment: (payment: PaymentRequest, action: 'approve' | 'reject', reviewNote: string) => Promise<void>;
  onSyncBtcVerification: (payment: PaymentRequest) => Promise<void>;
  onSyncFullCatalog: () => Promise<number>;
  onAddSupplier: (supplier: Omit<Supplier, 'id' | 'updatedAt'>) => Promise<void>;
  onToggleSupplier: (supplier: Supplier) => Promise<void>;
  onDeleteSupplier: (id: string) => Promise<void>;
  onUpdateSettings: (next: Omit<PlatformSettings, 'updatedAt'>) => Promise<void>;
  onRefundOrder: (order: ServiceOrder) => Promise<void>;
  onAdjustUserBalance: (uid: string, amountTry: number, reason: string) => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  settings,
  users,
  suppliers,
  payments,
  orders,
  supportLogs,
  securityLogs,
  onReviewPayment,
  onSyncBtcVerification,
  onSyncFullCatalog,
  onAddSupplier,
  onToggleSupplier,
  onDeleteSupplier,
  onUpdateSettings,
  onRefundOrder,
  onAdjustUserBalance,
}) => {
  const [tab, setTab] = useState<'payments' | 'suppliers' | 'orders_users' | 'logs_settings'>('payments');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Enhanced Receipt Inspection Workspace state
  const [receiptModal, setReceiptModal] = useState<PaymentRequest | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [checkSender, setCheckSender] = useState(false);
  const [checkAmountAndNote, setCheckAmountAndNote] = useState(false);
  const [checkIbanMatch, setCheckIbanMatch] = useState(false);
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Add Supplier state
  const [supName, setSupName] = useState('');
  const [supCountryCode, setSupCountryCode] = useState('TR');
  const [supCountryName, setSupCountryName] = useState('Türkiye');
  const [supService, setSupService] = useState('e-SIM 10 GB Veri Paketi');
  const [supCost, setSupCost] = useState('80');
  const [supStock, setSupStock] = useState('25');

  // Settings & Profit state
  const [profitPercent, setProfitPercent] = useState(String(settings.profitPercent));
  const [profitFixedTry, setProfitFixedTry] = useState(String(settings.profitFixedTry));
  const [bankIban, setBankIban] = useState(settings.bankIban);
  const [bankAccountHolder, setBankAccountHolder] = useState(settings.bankAccountHolder);
  const [bankName, setBankName] = useState(settings.bankName);
  const [btcAddress, setBtcAddress] = useState(settings.btcAddress);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [requiredConf, setRequiredConf] = useState(String(settings.requiredConfirmations));

  useEffect(() => {
    setProfitPercent(String(settings.profitPercent));
    setProfitFixedTry(String(settings.profitFixedTry));
    setBankIban(settings.bankIban);
    setBankAccountHolder(settings.bankAccountHolder);
    setBankName(settings.bankName);
    setBtcAddress(settings.btcAddress);
    setWhatsappNumber(settings.whatsappNumber);
    setRequiredConf(String(settings.requiredConfirmations));
  }, [settings]);

  // Balance adjustment state
  const [adjUid, setAdjUid] = useState(users[0]?.uid || '');
  const [adjAmount, setAdjAmount] = useState('100');
  const [adjReason, setAdjReason] = useState('Yönetici bakiye düzenlemesi');

  const todayIso = new Date().toISOString().slice(0, 10);
  const monthIso = new Date().toISOString().slice(0, 7);

  const validOrders = orders.filter((o) => o.status !== 'refunded' && o.status !== 'blocked');
  const dailyProfit = validOrders
    .filter((o) => o.createdAt.startsWith(todayIso))
    .reduce((sum, o) => sum + (o.totalTry - o.costTry), 0);
  const monthlyProfit = validOrders
    .filter((o) => o.createdAt.startsWith(monthIso))
    .reduce((sum, o) => sum + (o.totalTry - o.costTry), 0);
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalTry, 0);
  const pendingCount = payments.filter((p) => p.status === 'pending').length;

  const examplePreview = calculateSalePrice(
    50,
    Number(profitPercent) || 0,
    Number(profitFixedTry) || 0
  );

  const openReceiptInspector = (payment: PaymentRequest) => {
    setReceiptModal(payment);
    setZoomLevel(1);
    setCheckSender(false);
    setCheckAmountAndNote(false);
    setCheckIbanMatch(false);
    setReviewNoteInput(payment.reviewNote || '');
  };

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'success', text: successText });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'İşlem başarısız.' });
    }
  };

  const allChecklistChecked = checkSender && checkAmountAndNote && checkIbanMatch;

  return (
    <div className="space-y-8 pb-16">
      {/* Admin Header & Financial KPIs */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-blue-700">Yetkili Yönetici Konsolu</div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              YÜCE MARKOS Yönetim ve Denetim Paneli
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {[
              { id: 'payments', label: `Ödemeler (${pendingCount})` },
              { id: 'suppliers', label: 'Tedarikçiler & Kâr' },
              { id: 'orders_users', label: 'Sipariş & Kullanıcılar' },
              { id: 'logs_settings', label: 'Kayıtlar & Ayarlar' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <div className="text-xs text-slate-500">Günlük Net Kâr</div>
            <div className="text-xl font-mono font-bold text-slate-900 tabular-nums mt-1">
              {formatTry(dailyProfit)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Aylık Net Kâr</div>
            <div className="text-xl font-mono font-bold text-blue-700 tabular-nums mt-1">
              {formatTry(monthlyProfit)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Toplam Sipariş Cirosu</div>
            <div className="text-xl font-mono font-bold text-slate-900 tabular-nums mt-1">
              {formatTry(totalRevenue)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Bekleyen Ödeme Onayı</div>
            <div className="text-xl font-mono font-bold text-amber-700 tabular-nums mt-1">
              {pendingCount} talep
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: Payments & Receipt / BTC Verification */}
      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Havale Dekontu İnceleme ve Bitcoin Ödeme Takibi
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">{payments.length} bildirim</span>
          </div>
          <div className="divide-y divide-slate-200">
            {payments.map((p) => (
              <div
                key={p.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                    <span>{p.userDisplayName || p.userId}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-blue-700">
                      {p.method === 'bitcoin' ? 'Bitcoin (BTC Mainnet)' : 'Banka Havalesi / EFT'}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono tabular-nums">{formatTry(p.amountTry)}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-xs font-normal text-slate-500">
                      {new Date(p.createdAt).toLocaleString('tr-TR')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 font-mono break-all">
                    {p.method === 'bitcoin'
                      ? `TXID: ${p.txHash || '-'} · Onay: ${p.confirmations ?? 0}/${p.requiredConfirmations ?? settings.requiredConfirmations}`
                      : `Gönderen: ${p.senderName || '-'} · Açıklama: ${p.paymentNote || '-'} · Dekont: ${p.receiptFileName || '-'}`}
                  </div>
                  {p.reviewNote && (
                    <div className="text-xs text-slate-500">İnceleme Notu: {p.reviewNote}</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {p.method === 'bank_transfer' && (
                    <button
                      type="button"
                      onClick={() => openReceiptInspector(p)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {p.status === 'pending' ? 'Dekontu İncele & Onayla' : 'Dekontu Görüntüle'}
                    </button>
                  )}
                  {p.method === 'bitcoin' && p.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () => onSyncBtcVerification(p),
                            `${p.id} için BTC Mainnet ağ onay durumu güncellendi.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Blockchain Sorgula
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () =>
                              onReviewPayment(
                                p,
                                'approve',
                                'BTC ağ onayları doğrulandı ve bakiyeye eklendi.'
                              ),
                            `${p.id} onaylandı ve ${formatTry(p.amountTry)} bakiye eklendi.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Onayla
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () =>
                              onReviewPayment(
                                p,
                                'reject',
                                'BTC işlem doğrulaması başarısız.'
                              ),
                            `${p.id} reddedildi.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reddet
                      </button>
                    </>
                  )}
                  {p.status !== 'pending' && (
                    <span
                      className={`text-xs font-semibold ${
                        p.status === 'approved' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {p.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Suppliers & Dual Profit Model */}
      {tab === 'suppliers' && (
        <div className="space-y-6">
          {/* Dual Profit Control */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Yüksek Kâr Marjı Kontrolü (Yüzdesel + Sabit TL)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Her iki kâr modeli aynı anda uygulanır ve 12+ ülkenin e-SIM/numara fiyatları anlık güncellenir.
                </p>
              </div>
              <div className="text-xs font-mono bg-blue-50 border border-blue-200 text-blue-800 px-3 py-2 rounded-xl tabular-nums">
                Örnek: 50 TL alış → {formatTry(examplePreview.salePriceTry)} satış (+{formatTry(examplePreview.profitAmountTry)} kâr)
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    onUpdateSettings({
                      bankIban,
                      bankAccountHolder,
                      bankName,
                      btcAddress,
                      btcNetwork: settings.btcNetwork,
                      requiredConfirmations: Number(requiredConf) || 3,
                      whatsappNumber,
                      profitPercent: Math.max(0, Number(profitPercent) || 0),
                      profitFixedTry: Math.max(0, Number(profitFixedTry) || 0),
                    }),
                  'Kâr oranları güncellendi ve tüm ülke fiyatlarına uygulandı.'
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Yüzdesel Kâr (%)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={profitPercent}
                  onChange={(e) => setProfitPercent(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Sabit Kâr (TL)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={profitFixedTry}
                  onChange={(e) => setProfitFixedTry(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
              >
                Kâr Oranlarını Kaydet
              </button>
            </form>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-600">
                12 ülkelik standart e-SIM ve kurumsal hat kataloğundaki eksik paketleri tek tıkla Firestore&apos;a ekleyin.
              </span>
              <button
                type="button"
                onClick={() =>
                  runAction(async () => {
                    await onSyncFullCatalog();
                  }, '12 ülkelik standart katalog Firestore ile senkronize edildi.')
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                12 Ülke Kataloğunu Tamamla
              </button>
            </div>
          </div>

          {/* Add Supplier */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await onAddSupplier({
                  name: supName.trim(),
                  apiMode: 'official_api',
                  active: true,
                  countryCode: supCountryCode.trim().toUpperCase(),
                  countryName: supCountryName.trim(),
                  serviceType: supService.trim(),
                  costTry: Math.max(0, Number(supCost) || 0),
                  availableCount: Math.max(0, Number(supStock) || 0),
                  latencyMs: 120,
                });
                setSupName('');
              }, 'Yeni tedarikçi eklendi.');
            }}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">Yeni Tedarikçi Ekle (Modüler API)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input
                type="text"
                required
                placeholder="Sağlayıcı Adı"
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                className="lg:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="Ülke Kodu (TR)"
                value={supCountryCode}
                onChange={(e) => setSupCountryCode(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="text"
                required
                placeholder="Ülke Adı"
                value={supCountryName}
                onChange={(e) => setSupCountryName(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <input
                type="number"
                required
                min={1}
                step="0.5"
                placeholder="Alış (TL)"
                value={supCost}
                onChange={(e) => setSupCost(e.target.value)}
                className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Stok"
                value={supStock}
                onChange={(e) => setSupStock(e.target.value)}
                className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                required
                placeholder="Hizmet Türü"
                value={supService}
                onChange={(e) => setSupService(e.target.value)}
                className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Sağlayıcı Ekle
              </button>
            </div>
          </form>

          {/* Suppliers List */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Mevcut Sağlayıcılar</h3>
              <span className="text-xs text-slate-500 tabular-nums">{suppliers.length} sağlayıcı</span>
            </div>
            <div className="divide-y divide-slate-200">
              {suppliers.map((s) => {
                const { salePriceTry } = calculateSalePrice(
                  s.costTry,
                  settings.profitPercent,
                  settings.profitFixedTry
                );
                return (
                  <div
                    key={s.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {s.countryName} ({s.countryCode}) · {s.serviceType} · Alış: {formatTry(s.costTry)} → Satış:{' '}
                        {formatTry(salePriceTry)} · Stok: {s.availableCount}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () => onToggleSupplier(s),
                            `${s.name} ${s.active ? 'pasifleştirildi' : 'aktifleştirildi'}.`
                          )
                        }
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                          s.active
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {s.active ? 'Aktif' : 'Pasif'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() => onDeleteSupplier(s.id), `${s.name} silindi.`)
                        }
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label={`${s.name} sil`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Orders & User Management */}
      {tab === 'orders_users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Orders & Refunds */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Sipariş Yönetimi ve İadeler</h2>
            </div>
            <div className="divide-y divide-slate-200">
              {orders.map((ord) => (
                <div key={ord.id} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">
                      {ord.countryName} · {ord.serviceType}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {ord.userDisplayName || ord.userId} · {ord.assignedLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatTry(ord.totalTry)}
                    </span>
                    {ord.status !== 'refunded' ? (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () => onRefundOrder(ord),
                            `${ord.id} için ${formatTry(ord.totalTry)} iade edildi.`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        İade Et
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-amber-700">İade Edildi</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Users & Manual Balance Adjustment */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targetId = adjUid || users[0]?.uid;
                if (!targetId) return;
                runAction(
                  () => onAdjustUserBalance(targetId, Number(adjAmount), adjReason),
                  'Kullanıcı bakiyesi düzenlendi.'
                );
              }}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Coins className="w-4 h-4 text-blue-700" />
                <span>Yönetici Bakiye Düzenleme</span>
              </div>
              <select
                value={adjUid || users[0]?.uid || ''}
                onChange={(e) => setAdjUid(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({formatTry(u.balanceTry)})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.5"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  placeholder="+100 veya -20"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="İşlem açıklaması"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
              >
                Bakiye İşlemini Uygula
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">Kayıtlı Kullanıcılar</h3>
              </div>
              <div className="divide-y divide-slate-200">
                {users.map((u) => (
                  <div key={u.uid} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{u.displayName}</div>
                      <div className="text-xs text-slate-500">
                        {u.role === 'admin' ? 'Yönetici' : 'Müşteri'} · {u.email || u.uid}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatTry(u.balanceTry)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AI Support Logs, Security Logs & Editable Payment Config */}
      {tab === 'logs_settings' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  onUpdateSettings({
                    bankIban,
                    bankAccountHolder,
                    bankName,
                    btcAddress,
                    btcNetwork: settings.btcNetwork,
                    requiredConfirmations: Number(requiredConf) || 3,
                    whatsappNumber,
                    profitPercent: Number(profitPercent) || 0,
                    profitFixedTry: Number(profitFixedTry) || 0,
                  }),
                'Ödeme ve iletişim ayarları güncellendi.'
              );
            }}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Settings className="w-4 h-4 text-blue-700" />
              <span>Ödeme Bilgileri ve WhatsApp Yapılandırması</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">IBAN</label>
                <input
                  type="text"
                  value={bankIban}
                  onChange={(e) => setBankIban(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Hesap Sahibi</label>
                <input
                  type="text"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Banka Adı</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Bitcoin (BTC Mainnet) Adresi</label>
                <input
                  type="text"
                  value={btcAddress}
                  onChange={(e) => setBtcAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Resmî WhatsApp Numarası</label>
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Gerekli BTC Ağ Onayı</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={requiredConf}
                  onChange={(e) => setRequiredConf(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
              >
                Ödeme Bilgilerini Güncelle
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">AI Destek Kayıtları</h3>
              </div>
              <div className="divide-y divide-slate-200 max-h-96 overflow-y-auto">
                {supportLogs.map((log) => (
                  <div key={log.id} className="p-4 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-800">{log.userDisplayName || log.userId}</span>
                      <span>
                        {log.category} · Öncelik {log.urgencyScore}/3
                        {log.policyBlocked ? ' · Engellendi' : ''}
                      </span>
                    </div>
                    <div className="text-slate-900 font-medium">Soru: {log.userMessage}</div>
                    <div className="text-slate-600 line-clamp-2">Yanıt: {log.assistantReply}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">Sistem Güvenlik Kayıtları</h3>
              </div>
              <div className="divide-y divide-slate-200 max-h-96 overflow-y-auto">
                {securityLogs.map((sec) => (
                  <div key={sec.id} className="p-4 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">{sec.eventType}</span>
                      <span
                        className={`font-semibold ${
                          sec.severity === 'critical'
                            ? 'text-red-700'
                            : sec.severity === 'warning'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                        }`}
                      >
                        {sec.severity}
                      </span>
                    </div>
                    <div className="text-slate-600">{sec.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Side-by-Side Receipt Inspection & Checklist Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs font-medium text-blue-700">Yönetici Dekont Doğrulama Masası</div>
                <h3 className="text-lg font-bold text-slate-900">
                  Havale / EFT Bildirimi — {receiptModal.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg cursor-pointer"
              >
                Kapat
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Zoomable Large Receipt Preview */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Dekont Önizleme ({Math.round(zoomLevel * 100)}%)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                      Uzaklaştır
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      Yakınlaştır
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomLevel(1)}
                      className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                    >
                      Sıfırla
                    </button>
                  </div>
                </div>

                <div className="h-80 overflow-auto border border-slate-200 rounded-xl bg-slate-50 flex items-center justify-center p-4">
                  {receiptModal.receiptPreviewDataUrl ? (
                    <img
                      src={receiptModal.receiptPreviewDataUrl}
                      alt="Yüklenen banka havalesi dekontu"
                      referrerPolicy="no-referrer"
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                      className="max-w-full max-h-full object-contain transition-transform duration-150"
                    />
                  ) : (
                    <div
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                      className="w-full max-w-sm bg-white border border-slate-300 rounded-xl p-5 space-y-3 text-xs transition-transform duration-150"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <span className="font-bold text-slate-900">{settings.bankName}</span>
                        <span className="font-mono text-slate-500">EFT / FAST</span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Dosya:</span>
                          <span className="font-mono text-slate-900">{receiptModal.receiptFileName || 'dekont.pdf'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Gönderen:</span>
                          <span className="font-semibold text-slate-900">{receiptModal.senderName || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Alıcı:</span>
                          <span className="font-semibold text-slate-900">{settings.bankAccountHolder}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Tutar:</span>
                          <span className="font-mono font-bold text-blue-700 tabular-nums">
                            {formatTry(receiptModal.amountTry)}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-slate-600">
                          Açıklama: {receiptModal.paymentNote || '-'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Side-by-Side Comparison & Verification Checklist */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                  <div className="font-semibold text-slate-900 text-sm mb-1">
                    Eşleştirme Bilgileri
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Gönderen Adı</span>
                    <span className="font-semibold text-slate-900">{receiptModal.senderName || '-'}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Yatırılan Tutar</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatTry(receiptModal.amountTry)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Bildirim Tarih / Saat</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {new Date(receiptModal.createdAt).toLocaleString('tr-TR')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Ödeme Açıklaması</span>
                    <span className="font-mono text-slate-900">{receiptModal.paymentNote || '-'}</span>
                  </div>
                  <div className="flex justify-between gap-3 pt-1 border-t border-slate-200">
                    <span className="text-slate-500">Hedef IBAN</span>
                    <span className="font-mono text-blue-700">{settings.bankIban}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Hesap Sahibi</span>
                    <span className="font-semibold text-slate-900">{settings.bankAccountHolder}</span>
                  </div>
                </div>

                {receiptModal.status === 'pending' ? (
                  <>
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-900">
                        Zorunlu Yönetici Kontrol Listesi
                      </div>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checkSender}
                          onChange={(e) => setCheckSender(e.target.checked)}
                          className="w-4 h-4 accent-blue-700"
                        />
                        <span>Gönderen adı banka hesap hareketi ile eşleşiyor</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checkAmountAndNote}
                          onChange={(e) => setCheckAmountAndNote(e.target.checked)}
                          className="w-4 h-4 accent-blue-700"
                        />
                        <span>Yatırılan tutar ({formatTry(receiptModal.amountTry)}) ve açıklama kodu doğrulandı</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checkIbanMatch}
                          onChange={(e) => setCheckIbanMatch(e.target.checked)}
                          className="w-4 h-4 accent-blue-700"
                        />
                        <span>Hedef IBAN ve hesap sahibi ({settings.bankAccountHolder}) doğrulandı</span>
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        İnceleme / Ret Sebebi Notu
                      </label>
                      <input
                        type="text"
                        value={reviewNoteInput}
                        onChange={(e) => setReviewNoteInput(e.target.value)}
                        placeholder="Onay notu veya ret gerekçesini yazın..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {['Tutar uyuşmazlığı', 'Dekont okunaksız', 'Açıklama kodu eksik'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setReviewNoteInput(preset)}
                            className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        disabled={reviewSubmitting}
                        onClick={() => {
                          if (reviewSubmitting) return;
                          const reason = reviewNoteInput.trim() || 'Dekont banka hareketi ile eşleşmedi.';
                          runAction(async () => {
                            setReviewSubmitting(true);
                            try {
                              await onReviewPayment(receiptModal, 'reject', reason);
                              setReceiptModal(null);
                            } finally {
                              setReviewSubmitting(false);
                            }
                          }, `${receiptModal.id} reddedildi (${reason}).`);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-40 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        {reviewSubmitting ? 'İşleniyor...' : 'Reddet'}
                      </button>
                      <button
                        type="button"
                        disabled={!allChecklistChecked || reviewSubmitting}
                        onClick={() => {
                          if (reviewSubmitting) return;
                          const note = reviewNoteInput.trim() || 'Dekont kontrol listesi doğrulandı ve bakiye eklendi.';
                          runAction(async () => {
                            setReviewSubmitting(true);
                            try {
                              await onReviewPayment(receiptModal, 'approve', note);
                              setReceiptModal(null);
                            } finally {
                              setReviewSubmitting(false);
                            }
                          }, `${receiptModal.id} onaylandı ve ${formatTry(receiptModal.amountTry)} bakiye eklendi.`);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {reviewSubmitting ? 'Onaylanıyor...' : 'Kontrol Edildi — Onayla'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-700">
                    Bu ödeme bildirimi <strong>{receiptModal.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}</strong>{' '}
                    durumundadır. Not: {receiptModal.reviewNote || '-'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
