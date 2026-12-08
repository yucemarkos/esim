import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { authorizedFetch } from '../lib/apiClient';
import { formatTry } from '../shared/pricing';
import type {
  DecisionTriageResult,
  PaymentRequest,
  PlatformSettings,
  ServiceOrder,
} from '../shared/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  triage?: DecisionTriageResult;
  policyBlocked?: boolean;
  streaming?: boolean;
  timestamp: string;
}

interface SupportViewProps {
  settings: PlatformSettings;
  userId: string;
  userName: string;
  userBalanceTry: number;
  payments: PaymentRequest[];
  orders: ServiceOrder[];
  onRecordSupportLog: (payload: {
    userMessage: string;
    assistantReply: string;
    category: string;
    urgencyScore: number;
    escalatedToWhatsapp: boolean;
    policyBlocked: boolean;
  }) => Promise<void>;
}

const WHATSAPP_TEMPLATES = [
  {
    id: 'payment',
    label: 'Ödeme ve Dekont İncelemesi',
    message: 'Merhaba YÜCE MARKOS Destek, banka havalesi / EFT dekontumun incelenmesi konusunda destek talep ediyorum.',
  },
  {
    id: 'btc',
    label: 'Bitcoin (BTC) Onay Takibi',
    message: 'Merhaba YÜCE MARKOS Destek, BTC Mainnet transferimin onay durumu hakkında bilgi almak istiyorum.',
  },
  {
    id: 'esim',
    label: 'e-SIM ve İletişim Hattı Desteği',
    message: 'Merhaba YÜCE MARKOS Destek, e-SIM aktivasyonu veya kurumsal iletişim hattı siparişim hakkında yardım istiyorum.',
  },
  {
    id: 'refund',
    label: 'Sipariş ve İade Talebi',
    message: 'Merhaba YÜCE MARKOS Destek, aktif siparişim ve iade süreci hakkında yardım talep ediyorum.',
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  bakiye_yukleme: 'Bakiye Yükleme',
  odeme_sorunu: 'Ödeme Sorunu',
  siparis_durumu: 'Sipariş Durumu',
  iade_talebi: 'İade Talebi',
  teknik_destek: 'Teknik Destek',
  insan_destegi: 'İnsan Desteği',
  diger: 'Genel',
};

export const SupportView: React.FC<SupportViewProps> = ({
  settings,
  userId,
  userName,
  userBalanceTry,
  payments,
  orders,
  onRecordSupportLog,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Merhaba, ben YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi. e-SIM paketleri, bakiye yükleme, ödeme bildirimleri, sipariş durumu veya iade kuralları hakkında size anında yardımcı olabilirim.',
      timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState(WHATSAPP_TEMPLATES[0]);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const buildWhatsappHref = (customMessage: string) => {
    const digits = settings.whatsappNumber.replace(/[^0-9]/g, '') || '905520972251';
    const fullText = `${customMessage} (Kullanıcı: ${userName})`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(fullText)}`;
  };

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    });
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const nowTime = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    const botId = `a-${Date.now() + 1}`;
    const placeholderBot: ChatMessage = {
      id: botId,
      role: 'assistant',
      text: '',
      streaming: true,
      timestamp: nowTime,
    };

    setMessages((prev) => [...prev, userMsg, placeholderBot]);
    setInput('');
    setSending(true);
    setErrorMsg(null);
    scrollToBottom();

    try {
      const response = await authorizedFetch('/api/ai/support/stream', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          userContext: {
            userId,
            userName,
            balanceTry: userBalanceTry,
            pendingPaymentsCount: payments.filter((p) => p.status === 'pending').length,
            recentPayments: payments.slice(0, 3).map((p) => ({
              id: p.id,
              method: p.method,
              amountTry: p.amountTry,
              status: p.status,
              confirmations: p.confirmations,
            })),
            recentOrders: orders.slice(0, 3).map((o) => ({
              id: o.id,
              countryName: o.countryName,
              serviceType: o.serviceType,
              status: o.status,
              totalTry: o.totalTry,
            })),
          },
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || 'Yapay zekâ destek akışı başlatılamadı.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalReply = '';
      let finalTriage: DecisionTriageResult | undefined;
      let finalBlocked = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const block of lines) {
          const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6)) as {
            type: 'triage' | 'chunk' | 'done' | 'error';
            text?: string;
            reply?: string;
            triage?: DecisionTriageResult;
            policyBlocked?: boolean;
            error?: string;
          };

          if (payload.type === 'error') {
            throw new Error(payload.error || 'Yanıt akışı sırasında hata oluştu.');
          }

          if (payload.type === 'triage' && payload.triage) {
            finalTriage = payload.triage;
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, triage: payload.triage } : m))
            );
          }

          if (payload.type === 'chunk' && payload.text) {
            finalReply += payload.text;
            const currentText = finalReply;
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, text: currentText } : m))
            );
            scrollToBottom();
          }

          if (payload.type === 'done') {
            finalReply = payload.reply || finalReply;
            finalTriage = payload.triage || finalTriage;
            finalBlocked = Boolean(payload.policyBlocked);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? {
                      ...m,
                      text: finalReply,
                      triage: finalTriage,
                      policyBlocked: finalBlocked,
                      streaming: false,
                    }
                  : m
              )
            );
          }
        }
      }

      if (finalReply) {
        await onRecordSupportLog({
          userMessage: trimmed,
          assistantReply: finalReply,
          category: finalTriage?.category || 'diger',
          urgencyScore: finalTriage?.urgencyScore ?? 0,
          escalatedToWhatsapp: Boolean(finalTriage?.needsHumanEscalation),
          policyBlocked: finalBlocked,
        });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== botId));
      setErrorMsg(err instanceof Error ? err.message : 'Bağlantı hatası oluştu.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="space-y-1.5 border-b border-slate-200 pb-6">
        <div className="text-xs font-medium text-blue-700">Hızlı SSE Akışlı Müşteri Hizmetleri</div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Yapay Zekâ Destek Asistanı ve WhatsApp Hattı
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          AI müşteri temsilcimiz paralel güvenlik kontrolü ve anlık kelime akışı ile Türkçe yanıt
          verir; yetkisiz bakiye veya iade işlemi yapmaz ve gerektiğinde insan desteğine yönlendirir.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* AI Chat Window */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  YÜCE MARKOS AI Müşteri Temsilcisi
                </div>
                <div className="text-xs text-slate-500">
                  Mevcut Bakiye: {formatTry(userBalanceTry)} · Anlık Akış Etkin
                </div>
              </div>
            </div>
            <a
              href={buildWhatsappHref('Merhaba, AI destek ekranından canlı temsilciye bağlanmak istiyorum.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp&apos;a Geç
            </a>
          </div>

          {/* Messages */}
          <div ref={chatScrollRef} className="p-6 space-y-5 max-h-[480px] overflow-y-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white'
                      : msg.policyBlocked
                        ? 'bg-red-50 border border-red-200 text-red-900'
                        : 'bg-slate-50 border border-slate-200 text-slate-900'
                  }`}
                >
                  {msg.streaming && !msg.text ? (
                    <p className="text-xs text-slate-500">YÜCE MARKOS AI Temsilcisi yazıyor...</p>
                  ) : (
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  )}

                  {msg.triage && !msg.streaming && (
                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        Konu: {CATEGORY_LABELS[msg.triage.category] || msg.triage.category} · Öncelik:{' '}
                        {msg.triage.urgencyScore.toFixed(1)}/3
                      </span>
                      {msg.triage.needsHumanEscalation && !msg.policyBlocked && (
                        <a
                          href={buildWhatsappHref(`Konu: ${CATEGORY_LABELS[msg.triage.category] || 'Destek'} — Yardım rica ediyorum.`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                        >
                          İnsan Desteğine Aktar ({settings.whatsappNumber})
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {errorMsg && (
            <div className="mx-6 mb-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Prompts */}
          <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap gap-2">
            {[
              'Bakiye nasıl yüklenir?',
              'Bekleyen ödemem ne durumda?',
              'e-SIM paketleri nasıl aktif edilir?',
              'İade süreci nasıl işliyor?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-700 hover:text-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Sorunuzu Türkçe olarak yazın..."
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-700"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Yanıtlanıyor' : 'Gönder'}
            </button>
          </form>
        </div>

        {/* WhatsApp Official Support & FAQ */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-emerald-700">Resmî İnsan Desteği</div>
              <h2 className="text-lg font-bold text-slate-900">WhatsApp Destek Hattı</h2>
              <div className="text-sm font-mono font-semibold text-slate-800 tabular-nums">
                {settings.whatsappNumber}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="wa-template" className="block text-xs font-semibold text-slate-700">
                Hazır Destek Mesajı Seçin
              </label>
              <select
                id="wa-template"
                value={selectedTemplate.id}
                onChange={(e) => {
                  const found = WHATSAPP_TEMPLATES.find((t) => t.id === e.target.value);
                  if (found) setSelectedTemplate(found);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-blue-700"
              >
                {WHATSAPP_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                {selectedTemplate.message}
              </p>
            </div>

            <a
              href={buildWhatsappHref(selectedTemplate.message)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp ile Sohbet Başlat
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              <span>Sık Sorulan Sorular</span>
            </div>
            <div className="space-y-3 text-xs text-slate-600 divide-y divide-slate-200">
              <div className="pt-1 space-y-1">
                <div className="font-semibold text-slate-900">Dekont yüklediğimde bakiye hemen eklenir mi?</div>
                <p>Hayır. Dekont yüklemek ön bildirimdir; yönetici kontrol listesi doğrulaması sonrası bakiyenize yansır.</p>
              </div>
              <div className="pt-3 space-y-1">
                <div className="font-semibold text-slate-900">Bitcoin ödemeleri nasıl onaylanır?</div>
                <p>BTC Mainnet üzerinde en az {settings.requiredConfirmations} ağ onayı doğrulandıktan sonra bakiye işlenir.</p>
              </div>
              <div className="pt-3 space-y-1">
                <div className="font-semibold text-slate-900">İade işlemi nasıl yapılır?</div>
                <p>Hizmet sağlanamayan siparişlerde yönetici onayı ile tutar doğrudan cüzdan bakiyenize iade edilir.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
