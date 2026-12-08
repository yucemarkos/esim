import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { calculateSalePrice, formatTry } from '../shared/pricing';
import type { PlatformSettings } from '../shared/types';

export type AppSection = 'vitrin' | 'hizmetler' | 'bakiye' | 'destek' | 'yonetim' | 'mobil-kvkk';

interface ShowcaseViewProps {
  settings: PlatformSettings;
  userEmail?: string;
  userBalanceTry: number;
  isAdmin: boolean;
  onNavigate: (section: AppSection) => void;
}

export const ShowcaseView: React.FC<ShowcaseViewProps> = ({
  settings,
  userEmail,
  userBalanceTry,
  isAdmin,
  onNavigate,
}) => {
  const [sampleCost, setSampleCost] = useState<number>(50);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [mobileImgFailed, setMobileImgFailed] = useState(false);
  const [vaultImgFailed, setVaultImgFailed] = useState(false);

  const sampleCalc = calculateSalePrice(sampleCost, settings.profitPercent, settings.profitFixedTry);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section: 2-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="lg:col-span-6 flex flex-col justify-between bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-10"
        >
          <div className="space-y-5">
            <div className="text-xs font-medium text-blue-700 tracking-wide">
              Web · Android · iOS Senkronize e-SIM ve İletişim Platformu
            </div>
            <h1
              className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Global e-SIM, yetkili iletişim ve güvenli bakiye tek merkezde.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              YÜCE MARKOS; 12+ ülke için e-SIM ve kurumsal hat paketleri, Havale/EFT dekont ve
              Bitcoin doğrulamalı TL bakiye sistemi, akışlı Türkçe AI müşteri temsilcisi ile tüm
              cihazlarınızda aynı Google hesabıyla senkronize çalışır.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('hizmetler')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                e-SIM & Hizmetlere Geç
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('bakiye')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Bakiye Yükle ({formatTry(userBalanceTry)})
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('yonetim')}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Yönetici Paneli
                </button>
              )}
            </div>

            <div className="text-xs text-slate-500">
              Doğrulanmış Google Hesabı:{' '}
              <span className="font-medium text-slate-800">{userEmail || 'Oturum Açıldı'}</span>
              {' · '}
              <span>{isAdmin ? 'Yetkili Yönetici' : 'Müşteri Hesabı'}</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]"
        >
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_yuce_markos_1796721227223.jpg"
              alt="YÜCE MARKOS kurumsal iletişim ve finansal yönetim merkezi"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-blue-50 to-white">
              <ShieldCheck className="w-12 h-12 text-blue-700 mb-3" />
              <div className="text-lg font-semibold text-slate-900">YÜCE MARKOS Platformu</div>
              <div className="text-sm text-slate-600 mt-1">Global e-SIM ve Bakiye Altyapısı</div>
            </div>
          )}
        </motion.div>
      </section>

      {/* 4-Column KPI / Capability Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Ödeme Doğrulama</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">Havale/EFT · BTC</div>
          <p className="text-xs text-slate-600">
            Detaylı dekont kontrolü ve {settings.requiredConfirmations} ağ onaylı güvenli bakiye aktarımı.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Dinamik Kâr Formülü</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">
            %{settings.profitPercent} + {formatTry(settings.profitFixedTry)}
          </div>
          <p className="text-xs text-slate-600">
            50 TL alış örneği anlık olarak {formatTry(calculateSalePrice(50, settings.profitPercent, settings.profitFixedTry).salePriceTry)} satış fiyatına dönüşür.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Çoklu Cihaz Senkronizasyonu</div>
          <div className="text-lg font-semibold text-slate-900">Web · Android · iOS</div>
          <p className="text-xs text-slate-600">
            Gmail hesabınızla giriş yaptığınız her cihazda gerçek bakiye ve siparişleriniz senkronizedir.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Hızlı Akışlı AI & WhatsApp</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">{settings.whatsappNumber}</div>
          <p className="text-xs text-slate-600">
            Anlık kelime akışlı yapay zekâ destek temsilcisi ve tek tıkla WhatsApp aktarımı.
          </p>
        </div>
      </section>

      {/* Bento Capabilities & Live Profit Calculator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-blue-700 text-sm font-medium">
              <Calculator className="w-4 h-4" />
              <span>01. Çoklu Tedarikçi ve Kâr Hesaplama Motoru</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Yüzdesel ve sabit TL kârı eş zamanlı uygulayın
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sistem aktif tedarikçileri ülke ve hizmet bazında karşılaştırarak en düşük maliyetli
              müsait sağlayıcıyı seçer. Alış maliyetinin üzerine platform politikasında tanımlı
              yüzdesel ve sabit TL kâr otomatik eklenir.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label htmlFor="sample-cost" className="text-sm font-medium text-slate-700">
                Örnek Tedarikçi Alış Fiyatı (TL)
              </label>
              <input
                id="sample-cost"
                type="number"
                min={1}
                max={10000}
                value={sampleCost}
                onChange={(e) => setSampleCost(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 px-3 py-2 text-right font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 tabular-nums"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-center py-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <div className="text-xs text-slate-500">Alış</div>
                <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatTry(sampleCost)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">
                  Kâr (%{settings.profitPercent} + {formatTry(settings.profitFixedTry)})
                </div>
                <div className="text-sm font-mono font-semibold text-blue-700 tabular-nums mt-0.5">
                  +{formatTry(sampleCalc.profitAmountTry)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Satış Fiyatı</div>
                <div className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                  {formatTry(sampleCalc.salePriceTry)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('hizmetler')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Tedarikçi Karşılaştırma Ekranını Aç
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Platform Card */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
          <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
            {!mobileImgFailed ? (
              <img
                src="/src/assets/images/mobile_app_showcase_1796721228759.jpg"
                alt="YÜCE MARKOS Android ve iOS mobil uygulaması"
                referrerPolicy="no-referrer"
                onError={() => setMobileImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-blue-50">
                <Smartphone className="w-10 h-10 text-blue-700" />
              </div>
            )}
          </div>
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs font-medium text-blue-700">02. Android & iOS (Expo)</div>
              <h3 className="text-lg font-bold text-slate-900">Mobil Uygulama Yapısı</h3>
              <p className="text-sm text-slate-600">
                React Native ve Expo ile derlenmeye hazır mobil istemci, web ile aynı bulut
                bakiyesini ve sipariş geçmişini paylaşır.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('mobil-kvkk')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 pt-2 cursor-pointer"
            >
              Mobil Ekranları İncele
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Security & KVKK Card */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
          <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
            {!vaultImgFailed ? (
              <img
                src="/src/assets/images/security_vault_visual_1796721227203.jpg"
                alt="KVKK uyumu ve çift harcama koruması mimarisi"
                referrerPolicy="no-referrer"
                onError={() => setVaultImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-blue-50">
                <ShieldCheck className="w-10 h-10 text-blue-700" />
              </div>
            )}
          </div>
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs font-medium text-blue-700">03. Güvenlik & KVKK</div>
              <h3 className="text-lg font-bold text-slate-900">Doğrulanmış Ödeme Koruması</h3>
              <p className="text-sm text-slate-600">
                Çift harcama kilidi, idempotency anahtarı, sıkı yönetici izolasyonu ve kötüye
                kullanım engelleme politikası yerleşiktir.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('mobil-kvkk')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 pt-2 cursor-pointer"
            >
              KVKK & Kuralları Oku
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Quick Action Strip */}
      <section className="bg-blue-700 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-blue-100 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>Gerçek Hesap ve Bulut Bakiye Güvenliği</span>
          </div>
          <h2 className="text-2xl font-bold">Güvenli bakiye yükleme ve sipariş akışı</h2>
          <p className="text-sm text-blue-100">
            Yeni açılan her hesap 0,00 TL bakiyeyle başlar; havale dekontları yönetici kontrol
            listesi onayından, Bitcoin transferleri blockchain onayından geçtikten sonra bakiyenize
            eklenir.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('bakiye')}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-blue-800 bg-white hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            Bakiye Yükle
          </button>
          <button
            type="button"
            onClick={() => onNavigate('destek')}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white border border-blue-400 hover:bg-blue-600 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            AI Destek Asistanı
          </button>
        </div>
      </section>
    </div>
  );
};
