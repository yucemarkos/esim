import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Globe2,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Signal,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { compareAndSelectSuppliers, formatTry } from '../shared/pricing';
import type { PlatformSettings, ServiceOrder, Supplier, SupplierQuote } from '../shared/types';

interface ServicesOrderViewProps {
  suppliers: Supplier[];
  settings: PlatformSettings;
  orders: ServiceOrder[];
  userBalanceTry: number;
  onPlaceOrder: (supplier: SupplierQuote, purpose: string) => Promise<void>;
  onGoToWallet: () => void;
}

type PackageFilter = 'ALL' | 'ESIM' | 'LINE';

export const ServicesOrderView: React.FC<ServicesOrderViewProps> = ({
  suppliers,
  settings,
  orders,
  userBalanceTry,
  onPlaceOrder,
  onGoToWallet,
}) => {
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>('TR');
  const [packageFilter, setPackageFilter] = useState<PackageFilter>('ALL');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>('');
  const [declaredPurpose, setDeclaredPurpose] = useState<string>(
    'Kurumsal iletişim, seyahat e-SIM veri bağlantısı ve müşteri bilgilendirme hattı'
  );
  const [submitting, setSubmitting] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const allQuotes = useMemo(() => {
    return compareAndSelectSuppliers(suppliers, settings);
  }, [suppliers, settings]);

  // Summarize all 12+ countries with min price, active package count, and e-SIM availability
  const countrySummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        name: string;
        minPriceTry: number;
        activeCount: number;
        hasEsim: boolean;
        hasLine: boolean;
      }
    >();

    for (const q of allQuotes) {
      const isEsim = q.serviceType.toLowerCase().includes('e-sim');
      const existing = map.get(q.countryCode);
      const isAvailable = q.active && q.availableCount > 0;
      if (!existing) {
        map.set(q.countryCode, {
          code: q.countryCode,
          name: q.countryName,
          minPriceTry: isAvailable ? q.salePriceTry : Infinity,
          activeCount: isAvailable ? 1 : 0,
          hasEsim: isEsim,
          hasLine: !isEsim,
        });
      } else {
        if (isAvailable) {
          existing.minPriceTry = Math.min(existing.minPriceTry, q.salePriceTry);
          existing.activeCount += 1;
        }
        if (isEsim) existing.hasEsim = true;
        else existing.hasLine = true;
      }
    }

    return Array.from(map.values()).filter((c) => {
      const term = countrySearch.trim().toLocaleLowerCase('tr-TR');
      if (!term) return true;
      return (
        c.name.toLocaleLowerCase('tr-TR').includes(term) ||
        c.code.toLocaleLowerCase('tr-TR').includes(term)
      );
    });
  }, [allQuotes, countrySearch]);

  const filteredQuotes = useMemo(() => {
    return allQuotes.filter((q) => {
      if (selectedCountry !== 'ALL' && q.countryCode !== selectedCountry) return false;
      const isEsim = q.serviceType.toLowerCase().includes('e-sim');
      if (packageFilter === 'ESIM' && !isEsim) return false;
      if (packageFilter === 'LINE' && isEsim) return false;
      return true;
    });
  }, [allQuotes, selectedCountry, packageFilter]);

  const activeSelection = useMemo(() => {
    const explicit = filteredQuotes.find(
      (q) => q.id === selectedQuoteId && q.active && q.availableCount > 0
    );
    if (explicit) return explicit;
    return (
      filteredQuotes.find((q) => q.isOptimal && q.active && q.availableCount > 0) ||
      filteredQuotes.find((q) => q.active && q.availableCount > 0) ||
      filteredQuotes[0] ||
      null
    );
  }, [filteredQuotes, selectedQuoteId]);

  useEffect(() => {
    if (activeSelection && activeSelection.id !== selectedQuoteId) {
      setSelectedQuoteId(activeSelection.id);
    }
  }, [activeSelection, selectedQuoteId]);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSelection || !activeSelection.active || activeSelection.availableCount <= 0) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onPlaceOrder(activeSelection, declaredPurpose);
      setFeedback({
        type: 'success',
        text: `${activeSelection.countryName} · ${activeSelection.serviceType} siparişi başarıyla oluşturuldu.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Sipariş oluşturulurken bir hata oluştu.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLabel = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOrderId(id);
      setTimeout(() => setCopiedOrderId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const insufficientBalance = activeSelection ? userBalanceTry < activeSelection.salePriceTry : false;

  return (
    <div className="space-y-8 pb-16">
      {/* Header & Live Balance Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-blue-700">
            12+ Ülke · e-SIM Veri Paketleri ve Yetkili Hatlar
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Hizmet ve e-SIM Sipariş Merkezi
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Ülkenizi seçin, çoklu tedarikçi maliyet ve yanıt hızı karşılaştırmasından en avantajlı
            paketi belirleyin; bakiyenizle tek adımda güvenli sipariş oluşturun.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3">
          <div>
            <div className="text-xs text-slate-500">Kullanılabilir Bakiye</div>
            <div className="text-lg font-mono font-bold text-slate-900 tabular-nums">
              {formatTry(userBalanceTry)}
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToWallet}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bakiye Yükle
          </button>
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

      {/* STEP 1: Country Selection Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-blue-700">1. Adım</div>
            <h2 className="text-lg font-bold text-slate-900">Ülke ve Bölge Seçimi</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Ülke veya kod ara (TR, DE...)"
                className="pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-blue-700 w-56"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'ALL', label: 'Tümü' },
                  { id: 'ESIM', label: 'e-SIM Paketleri' },
                  { id: 'LINE', label: 'Yetkili Hatlar' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPackageFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    packageFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => setSelectedCountry('ALL')}
            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
              selectedCountry === 'ALL'
                ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-mono text-blue-700">
              <span>GLOBAL</span>
              <Globe2 className="w-3.5 h-3.5" />
            </div>
            <div className="font-semibold text-sm text-slate-900 mt-1">Tüm Ülkeler</div>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {allQuotes.length} aktif teklif
            </div>
          </button>

          {countrySummaries.map((c) => {
            const active = selectedCountry === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCountry(c.code)}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                  <span className={active ? 'text-blue-700 font-bold' : 'font-semibold'}>
                    {c.code}
                  </span>
                  <span className="tabular-nums">{c.activeCount} seçenek</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 mt-1 truncate" title={c.name}>
                  {c.name}
                </div>
                <div className="text-xs font-mono font-semibold text-blue-700 mt-0.5 tabular-nums">
                  {Number.isFinite(c.minPriceTry) ? `${formatTry(c.minPriceTry)}'den` : 'Stok yok'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 2 & 3: Package/Supplier Comparison + Sticky Checkout Module */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Package & Supplier Selection List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-blue-700">2. Adım</div>
              <h2 className="text-lg font-bold text-slate-900">
                Paket ve Tedarikçi Seçimi ({filteredQuotes.length} teklif)
              </h2>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Kâr Politikası: %{settings.profitPercent} + {formatTry(settings.profitFixedTry)}
            </div>
          </div>

          {filteredQuotes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              Seçili ülke ve paket filtresi için aktif tedarikçi bulunamadı.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuotes.map((q) => {
                const isSelected = activeSelection?.id === q.id;
                const isAvailable = q.active && q.availableCount > 0;
                const isEsim = q.serviceType.toLowerCase().includes('e-sim');

                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => setSelectedQuoteId(q.id)}
                    className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/50 ring-1 ring-blue-700'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
                          {isEsim ? (
                            <Smartphone className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Signal className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {q.countryName} ({q.countryCode}) · {q.serviceType}
                          </span>
                          {q.isOptimal && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              · <Sparkles className="w-3 h-3" /> En Avantajlı
                            </span>
                          )}
                        </div>

                        <div className="text-base font-bold text-slate-900">{q.name}</div>

                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          Alış: {formatTry(q.costTry)} · Kâr: +{formatTry(q.profitAmountTry)} ·{' '}
                          {q.latencyMs} ms · Stok: {q.availableCount}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                        <div className="text-xs text-slate-500">Satış Fiyatı</div>
                        <div className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                          {formatTry(q.salePriceTry)}
                        </div>
                        <div className="text-xs font-semibold text-blue-700">
                          {isSelected ? 'Seçili Paket' : isAvailable ? 'Seç' : 'Uygun Değil'}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky Adjacent Checkout & Compliance Screening Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <div className="text-xs font-semibold text-blue-700">3. Adım</div>
            <h2 className="text-lg font-bold text-slate-900">Sipariş Özeti ve Güvenli Ödeme</h2>
          </div>

          {!activeSelection ? (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-500 text-center">
              Sipariş özetini görmek için soldan bir paket seçin.
            </div>
          ) : (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Ülke / Paket</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {activeSelection.countryName} · {activeSelection.serviceType}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Seçili Tedarikçi</span>
                  <span className="font-medium text-slate-900 text-right">
                    {activeSelection.name}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Tedarikçi Alış</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {formatTry(activeSelection.costTry)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">
                    Platform Kârı (%{activeSelection.profitPercentApplied} +{' '}
                    {formatTry(activeSelection.profitFixedTryApplied)})
                  </span>
                  <span className="font-mono text-blue-700 tabular-nums">
                    +{formatTry(activeSelection.profitAmountTry)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline border-t border-slate-200 pt-2.5">
                  <span className="font-bold text-slate-900">Toplam Ödenecek</span>
                  <span className="text-xl font-mono font-bold text-blue-700 tabular-nums">
                    {formatTry(activeSelection.salePriceTry)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleConfirmOrder} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="declared-purpose" className="block text-xs font-semibold text-slate-700">
                    Yetkili Kullanım Amacı (Otomatik Güvenlik Denetimi)
                  </label>
                  <textarea
                    id="declared-purpose"
                    rows={2}
                    required
                    value={declaredPurpose}
                    onChange={(e) => setDeclaredPurpose(e.target.value)}
                    placeholder="Örn: Yurt dışı seyahat e-SIM veri bağlantısı veya kurumsal CRM bildirimi"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700"
                  />
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>
                      Dolandırıcılık, sahte hesap veya üçüncü taraf doğrulama aşımı içeren talepler engellenir.
                    </span>
                  </p>
                </div>

                {insufficientBalance ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                    <div className="text-xs text-amber-900">
                      Bakiyeniz bu paket için yetersiz. Mevcut bakiye:{' '}
                      <strong className="font-mono tabular-nums">{formatTry(userBalanceTry)}</strong>,
                      gereken tutar:{' '}
                      <strong className="font-mono tabular-nums">
                        {formatTry(activeSelection.salePriceTry)}
                      </strong>
                      .
                    </div>
                    <button
                      type="button"
                      onClick={onGoToWallet}
                      className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Bakiye Yükleme Ekranına Git
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || !activeSelection.active || activeSelection.availableCount <= 0}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Güvenlik Kontrolü ve Onay İşleniyor...'
                        : `Satın Almayı Tamamla (${formatTry(activeSelection.salePriceTry)})`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </form>
            </>
          )}
        </div>
      </section>

      {/* STEP 4: Order Tracking & History */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-blue-700">4. Adım</div>
            <h2 className="text-base font-semibold text-slate-900">
              Sipariş Takibi ve Aktivasyon Geçmişi
            </h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">{orders.length} kayıt</span>
        </div>

        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Henüz bir siparişiniz bulunmuyor. Yukarıdan ülke ve paket seçerek ilk siparişinizi
            oluşturabilirsiniz.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {orders.map((ord) => {
              const stepLevel =
                ord.status === 'completed'
                  ? 3
                  : ord.status === 'active'
                    ? 2
                    : 1;
              return (
                <div
                  key={ord.id}
                  className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-900">
                      {ord.countryName} · {ord.serviceType}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono">
                      <span>{ord.assignedLabel}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyLabel(ord.id, ord.assignedLabel)}
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 cursor-pointer"
                      >
                        {copiedOrderId === ord.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Kopyalandı</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Kopyala</span>
                          </>
                        )}
                      </button>
                      <span className="text-slate-400">·</span>
                      <span>{ord.supplierName}</span>
                    </div>
                  </div>

                  {/* Step Progress + Status + Price */}
                  <div className="flex flex-wrap items-center gap-5 shrink-0">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                      <span className="text-emerald-700 font-semibold">1. Alındı</span>
                      <span>→</span>
                      <span className={stepLevel >= 2 ? 'text-blue-700 font-semibold' : ''}>
                        2. Atandı
                      </span>
                      <span>→</span>
                      <span
                        className={
                          ord.status === 'completed'
                            ? 'text-emerald-700 font-semibold'
                            : ord.status === 'refunded'
                              ? 'text-amber-700 font-semibold'
                              : ''
                        }
                      >
                        {ord.status === 'refunded'
                          ? '3. İade Edildi'
                          : ord.status === 'blocked'
                            ? '3. Engellendi'
                            : '3. Tamamlandı'}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-semibold ${
                        ord.status === 'active'
                          ? 'text-blue-700'
                          : ord.status === 'completed'
                            ? 'text-emerald-700'
                            : ord.status === 'refunded'
                              ? 'text-amber-700'
                              : 'text-red-700'
                      }`}
                    >
                      {ord.status === 'active'
                        ? 'Aktif'
                        : ord.status === 'completed'
                          ? 'Tamamlandı'
                          : ord.status === 'refunded'
                            ? 'İade Edildi'
                            : 'Engellendi'}
                    </span>

                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatTry(ord.totalTry)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
