import React, { useState } from 'react';
import {
  AlertCircle,
  Bitcoin,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileUp,
  Landmark,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { formatTry } from '../shared/pricing';
import type { BalanceTransaction, PaymentMethod, PaymentRequest, PlatformSettings } from '../shared/types';
import { QrCodeMatrix } from './QrCodeMatrix';

interface WalletPaymentsViewProps {
  settings: PlatformSettings;
  userBalanceTry: number;
  payments: PaymentRequest[];
  transactions: BalanceTransaction[];
  onSubmitPayment: (payload: {
    method: PaymentMethod;
    amountTry: number;
    senderName?: string;
    paymentNote?: string;
    receiptFileName?: string;
    receiptPreviewDataUrl?: string;
    txHash?: string;
  }) => Promise<void>;
  onCheckBtcStatus: (txHash: string, currentConfirmations?: number) => Promise<{
    network: string;
    confirmations: number;
    requiredConfirmations: number;
    verifiedOnChain: boolean;
    statusText: string;
  }>;
}

export const WalletPaymentsView: React.FC<WalletPaymentsViewProps> = ({
  settings,
  userBalanceTry,
  payments,
  transactions,
  onSubmitPayment,
  onCheckBtcStatus,
}) => {
  const [activeMethod, setActiveMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Bank form state
  const [bankAmount, setBankAmount] = useState<string>('500');
  const [senderName, setSenderName] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [receiptPreviewDataUrl, setReceiptPreviewDataUrl] = useState<string>('');

  // BTC form state
  const [btcAmount, setBtcAmount] = useState<string>('750');
  const [txHash, setTxHash] = useState<string>('');
  const [btcCheckResult, setBtcCheckResult] = useState<string | null>(null);
  const [checkingBtc, setCheckingBtc] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const pendingTotal = payments
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.amountTry, 0);
  const approvedTotal = payments
    .filter((p) => p.status === 'approved')
    .reduce((sum, p) => sum + p.amountTry, 0);

  const filteredPayments = payments.filter((p) =>
    paymentFilter === 'all' ? true : p.status === paymentFilter
  );

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setFeedback({ type: 'error', text: 'Pano erişimi engellendi; lütfen metni manuel kopyalayın.' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setFeedback({ type: 'error', text: 'Dekont dosyası 1.5 MB boyutunu aşmamalıdır.' });
      return;
    }
    setReceiptFileName(file.name);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setReceiptPreviewDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setReceiptPreviewDataUrl('');
    }
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(bankAmount);
    if (!amount || amount <= 0) {
      setFeedback({ type: 'error', text: 'Lütfen geçerli bir TL tutarı girin.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubmitPayment({
        method: 'bank_transfer',
        amountTry: amount,
        senderName: senderName.trim(),
        paymentNote: paymentNote.trim(),
        receiptFileName: receiptFileName || 'dekont_belirtilmedi',
        receiptPreviewDataUrl: receiptPreviewDataUrl || undefined,
      });
      setFeedback({
        type: 'success',
        text: 'Havale/EFT bildiriminiz Beklemede durumuna alındı. Dekont yönetici tarafından doğrulandıktan sonra bakiyeniz eklenecektir.',
      });
      setSenderName('');
      setPaymentNote('');
      setReceiptFileName('');
      setReceiptPreviewDataUrl('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Bildirim gönderilemedi.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBtcSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(btcAmount);
    if (!amount || amount <= 0) {
      setFeedback({ type: 'error', text: 'Lütfen geçerli bir TL karşılığı tutar girin.' });
      return;
    }
    if (!txHash.trim() || txHash.trim().length < 16) {
      setFeedback({ type: 'error', text: 'Lütfen geçerli bir Bitcoin işlem hash (TXID) değeri girin.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubmitPayment({
        method: 'bitcoin',
        amountTry: amount,
        txHash: txHash.trim(),
      });
      setFeedback({
        type: 'success',
        text: `Bitcoin bildiriminiz 0/${settings.requiredConfirmations} onay ile kayda alındı. Ağ onayları tamamlanıp doğrulanmadan bakiye eklenmez.`,
      });
      setTxHash('');
      setBtcCheckResult(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Bitcoin bildirimi gönderilemedi.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyBtcHash = async (hashToVerify: string, currentConfirmations?: number) => {
    setCheckingBtc(true);
    try {
      const res = await onCheckBtcStatus(hashToVerify, currentConfirmations);
      setBtcCheckResult(`${res.network}: ${res.statusText} (Onay: ${res.confirmations}/${res.requiredConfirmations})`);
    } catch (err) {
      setBtcCheckResult(err instanceof Error ? err.message : 'Doğrulama sorgusu başarısız.');
    } finally {
      setCheckingBtc(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header & Balance KPI Strip */}
      <div className="space-y-6">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-blue-700">Bakiye ve Ödeme Doğrulama Merkezi</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Cüzdan, Bakiye Yükleme ve İşlem Geçmişi
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Tüm bakiye yükleme, harcama ve iade kayıtları değişmez işlem defterinde tutulur.
            Gerçek ödeme doğrulaması tamamlanmadan bakiye eklenmez.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-2xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-6">
            <div className="text-xs font-medium text-slate-500">Mevcut Kullanılabilir Bakiye</div>
            <div className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1">
              {formatTry(userBalanceTry)}
            </div>
          </div>
          <div className="p-6">
            <div className="text-xs font-medium text-slate-500">Bekleyen Ödeme Bildirimleri</div>
            <div className="text-2xl font-mono font-bold text-amber-700 tabular-nums mt-1">
              {formatTry(pendingTotal)}
            </div>
          </div>
          <div className="p-6">
            <div className="text-xs font-medium text-slate-500">Onaylanan Toplam Yükleme</div>
            <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums mt-1">
              {formatTry(approvedTotal)}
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

      {/* Top-Up Methods Section */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Bakiye Yükleme Yöntemi Seçin</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveMethod('bank_transfer')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMethod === 'bank_transfer'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Landmark className="w-4 h-4" />
              Banka Havalesi / EFT
            </button>
            <button
              type="button"
              onClick={() => setActiveMethod('bitcoin')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMethod === 'bitcoin'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bitcoin className="w-4 h-4" />
              Bitcoin (BTC Mainnet)
            </button>
          </div>
        </div>

        {activeMethod === 'bank_transfer' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Bank Details */}
            <div className="lg:col-span-5 p-6 space-y-5 bg-slate-50/60">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-blue-700">Resmî Havale / EFT Hesap Bilgileri</div>
                <div className="text-sm text-slate-600">{settings.bankName}</div>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="text-xs text-slate-500">Hesap Sahibi</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{settings.bankAccountHolder}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(settings.bankAccountHolder, 'holder')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                    >
                      {copiedKey === 'holder' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'holder' ? 'Kopyalandı' : 'Kopyala'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="text-xs text-slate-500">IBAN Numarası</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-mono font-semibold text-slate-900 break-all">
                      {settings.bankIban}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(settings.bankIban.replace(/\s+/g, ''), 'iban')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'iban' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'iban' ? 'Kopyalandı' : 'IBAN Kopyala'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Önemli Güvenlik Kuralı</span>
                </div>
                <p>
                  Dekont yüklenmesi tek başına bakiye onayı sayılmaz. İlk aşamada tüm banka
                  transferleri dekont kontrolünün ardından yönetici onayıyla bakiyeye işlenir.
                </p>
              </div>
            </div>

            {/* Bank Notification Form */}
            <form onSubmit={handleBankSubmit} className="lg:col-span-7 p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Ödeme Bildirim Formu</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="bank-amount" className="block text-xs font-semibold text-slate-700">
                    Yatırılacak Tutar (TL)
                  </label>
                  <input
                    id="bank-amount"
                    type="number"
                    min={10}
                    step="0.01"
                    required
                    value={bankAmount}
                    onChange={(e) => setBankAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700 tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="sender-name" className="block text-xs font-semibold text-slate-700">
                    Gönderen Adı Soyadı
                  </label>
                  <input
                    id="sender-name"
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Örn: Ahmet Yılmaz"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="payment-note" className="block text-xs font-semibold text-slate-700">
                  Ödeme Açıklaması
                </label>
                <input
                  id="payment-note"
                  type="text"
                  required
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Havale/EFT açıklama kodunuzu yazın"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="receipt-upload" className="block text-xs font-semibold text-slate-700">
                  Dekont Yükleme (PNG, JPG veya PDF)
                </label>
                <label
                  htmlFor="receipt-upload"
                  className="flex items-center justify-between gap-3 px-4 py-3 border border-dashed border-slate-300 hover:border-blue-700 rounded-xl cursor-pointer bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 text-sm text-slate-700 truncate">
                    <FileUp className="w-4 h-4 text-blue-700 shrink-0" />
                    <span className="truncate">
                      {receiptFileName || 'Dekont dosyası seçmek için tıklayın'}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-blue-700 shrink-0">Dosya Seç</span>
                  <input
                    id="receipt-upload"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Gönderiliyor...' : 'Ödeme Bildirimi Gönder'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* BTC Details & QR */}
            <div className="lg:col-span-5 p-6 space-y-5 bg-slate-50/60">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-blue-700">Bitcoin Ağı</div>
                  <div className="text-sm font-bold text-slate-900">{settings.btcNetwork}</div>
                </div>
                <span className="text-xs font-mono text-slate-600">
                  Gerekli Onay: {settings.requiredConfirmations} Blok
                </span>
              </div>

              <div className="flex justify-center">
                <QrCodeMatrix value={`bitcoin:${settings.btcAddress}`} size={160} />
              </div>

              <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="text-xs text-slate-500">Bitcoin Adresi</div>
                <div className="text-xs font-mono font-semibold text-slate-900 break-all">
                  {settings.btcAddress}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(settings.btcAddress, 'btc')}
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  {copiedKey === 'btc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'btc' ? 'BTC Adresi Kopyalandı' : 'Adresi Kopyala'}
                </button>
              </div>
            </div>

            {/* BTC Notification & Blockchain Verification */}
            <form onSubmit={handleBtcSubmit} className="lg:col-span-7 p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Bitcoin Transfer Bildirimi</h3>
              <div className="space-y-1.5">
                <label htmlFor="btc-amount" className="block text-xs font-semibold text-slate-700">
                  Yatırılan Tutar Karşılığı (TL)
                </label>
                <input
                  id="btc-amount"
                  type="number"
                  min={50}
                  step="0.01"
                  required
                  value={btcAmount}
                  onChange={(e) => setBtcAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="btc-txhash" className="block text-xs font-semibold text-slate-700">
                  İşlem Hash (TXID)
                </label>
                <div className="flex gap-2">
                  <input
                    id="btc-txhash"
                    type="text"
                    required
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value)}
                    placeholder="64 karakterlik BTC Mainnet işlem hash değerini girin"
                    className="flex-1 px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700"
                  />
                  <button
                    type="button"
                    disabled={checkingBtc || txHash.trim().length < 16}
                    onClick={() => handleVerifyBtcHash(txHash.trim(), 0)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingBtc ? 'animate-spin' : ''}`} />
                    Zinciri Kontrol Et
                  </button>
                </div>
                {btcCheckResult && (
                  <div className="text-xs font-mono text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                    {btcCheckResult}
                  </div>
                )}
              </div>

              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                TXID girilmesi tek başına bakiye onayı sayılmaz. Sunucu blockchain üzerinden işlem
                durumunu ve onay sayısını ({settings.requiredConfirmations} onay) doğrulamadan bakiye eklenmez.
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Kaydediliyor...' : 'BTC Ödeme Bildirimi Oluştur'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Payment Requests Status */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Ödeme Bildirimlerim</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'Tümü' },
              { id: 'pending', label: 'Bekleyen' },
              { id: 'approved', label: 'Onaylanan' },
              { id: 'rejected', label: 'Reddedilen' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPaymentFilter(tab.id as typeof paymentFilter)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Seçili durumda ödeme bildirimi bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredPayments.map((p) => (
              <div key={p.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <span>{p.method === 'bitcoin' ? 'Bitcoin (BTC Mainnet)' : 'Banka Havalesi / EFT'}</span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs font-mono text-slate-500">{p.id}</span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono break-all">
                    {p.method === 'bitcoin'
                      ? `TXID: ${p.txHash || '-'} · Onay: ${p.confirmations ?? 0}/${p.requiredConfirmations ?? settings.requiredConfirmations}`
                      : `Açıklama: ${p.paymentNote || '-'} · Dekont: ${p.receiptFileName || '-'}`}
                  </div>
                  {p.reviewNote && (
                    <div className="text-xs text-slate-600">Not: {p.reviewNote}</div>
                  )}
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      p.status === 'approved'
                        ? 'text-emerald-700'
                        : p.status === 'rejected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {p.status === 'approved' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : p.status === 'rejected' ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                    {p.status === 'approved'
                      ? 'Onaylandı'
                      : p.status === 'rejected'
                        ? 'Reddedildi'
                        : 'Beklemede'}
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatTry(p.amountTry)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Immutable Balance Ledger */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Bakiye İşlem Geçmişi</h2>
          <span className="text-xs text-slate-500 tabular-nums">{transactions.length} hareket</span>
        </div>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Henüz bakiye hareketi yok.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">İşlem Türü</th>
                  <th className="py-3 px-4">Açıklama</th>
                  <th className="py-3 px-4 text-right">Tutar</th>
                  <th className="py-3 px-4 text-right">Önceki</th>
                  <th className="py-3 px-4 text-right">Sonraki</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {tx.type === 'topup'
                        ? 'Bakiye Yükleme'
                        : tx.type === 'spend'
                          ? 'Harcama'
                          : tx.type === 'refund'
                            ? 'İade'
                            : 'Yönetici Düzeltmesi'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{tx.description}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                        tx.amountTry >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.amountTry >= 0 ? `+${formatTry(tx.amountTry)}` : formatTry(tx.amountTry)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-500 tabular-nums">
                      {formatTry(tx.balanceBefore)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatTry(tx.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
