import React, { useState } from 'react';
import { CheckCircle2, Globe2, Lock, ShieldCheck, Smartphone, Terminal } from 'lucide-react';
import { formatTry } from '../shared/pricing';
import type { PlatformSettings } from '../shared/types';

interface MobileAndComplianceViewProps {
  settings: PlatformSettings;
  userBalanceTry: number;
}

export const MobileAndComplianceView: React.FC<MobileAndComplianceViewProps> = ({
  settings,
  userBalanceTry,
}) => {
  const [mobileScreen, setMobileScreen] = useState<'wallet' | 'services' | 'support'>('wallet');
  const [kvkkConfirmed, setKvkkConfirmed] = useState(true);

  return (
    <div className="space-y-12 pb-16">
      {/* Expo Android & iOS Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-slate-200 pb-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="text-xs font-medium text-blue-700">Android & iOS Mobil Uygulama Mimarisi</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            React Native ve Expo ile Ortak Veritabanı Senkronizasyonu
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            YÜCE MARKOS mobil proje yapısı, ayrı bir alan adı zorunluluğu olmadan web platformuyla
            aynı API uç noktalarını ve Firebase Firestore kurallarını kullanır. Tek bir kod
            tabanından hem Android APK/AAB hem de iOS IPA derlemeleri üretilebilir.
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Terminal className="w-4 h-4 text-blue-700" />
              <span>Expo Mobil Projesi Çalıştırma Adımları</span>
            </div>
            <pre className="text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-xl p-4 overflow-x-auto">
{`cd mobile
npm install
npx expo start
# Android için 'a', iOS Simülatör için 'i' tuşuna basın`}
            </pre>
            <div className="text-xs text-slate-600">
              Mobil istemci; Bakiye Yükleme (IBAN / BTC QR), 12+ Ülke e-SIM ve Hat Siparişi, Türkçe
              AI Destek ve Resmî WhatsApp (`+905520972251`) derin bağlantısını yerel bileşenlerle içerir.
            </div>
          </div>
        </div>

        {/* Interactive Mobile Screen Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[340px] bg-white border border-slate-300 rounded-3xl overflow-hidden shadow-sm">
            <div className="px-5 py-3.5 bg-blue-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Smartphone className="w-4 h-4" />
                <span>YÜCE MARKOS Mobil</span>
              </div>
              <span className="text-[11px] font-mono">Expo SDK 52</span>
            </div>

            <div className="p-5 min-h-[270px] space-y-4">
              {mobileScreen === 'wallet' && (
                <>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    <div className="text-xs text-slate-500">Senkronize Bakiye</div>
                    <div className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1">
                      {formatTry(userBalanceTry)}
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 border border-slate-200 rounded-xl">
                      <div className="font-semibold text-slate-900">Havale / EFT IBAN</div>
                      <div className="font-mono text-slate-600 mt-0.5 break-all">{settings.bankIban}</div>
                    </div>
                    <div className="p-3 border border-slate-200 rounded-xl">
                      <div className="font-semibold text-slate-900">BTC Mainnet Adresi</div>
                      <div className="font-mono text-slate-600 mt-0.5 break-all">{settings.btcAddress}</div>
                    </div>
                  </div>
                </>
              )}

              {mobileScreen === 'services' && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-700">En Avantajlı Aktif Paketler</div>
                  <div className="p-3.5 border border-blue-200 bg-blue-50/50 rounded-xl space-y-1">
                    <div className="text-sm font-semibold text-slate-900">Türkiye · e-SIM 10 GB Veri</div>
                    <div className="text-xs text-slate-600 font-mono">
                      TurkNet e-SIM Hub · 202,00 TL
                    </div>
                  </div>
                  <div className="p-3.5 border border-slate-200 rounded-xl space-y-1">
                    <div className="text-sm font-semibold text-slate-900">Almanya · e-SIM 20 GB Veri</div>
                    <div className="text-xs text-slate-600 font-mono">
                      Rhein Mobil · 314,00 TL
                    </div>
                  </div>
                </div>
              )}

              {mobileScreen === 'support' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800">
                    Merhaba, ben YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi. Nasıl yardımcı olabilirim?
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold">
                    WhatsApp Destek: {settings.whatsappNumber}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 border-t border-slate-200 bg-slate-50">
              {[
                { id: 'wallet', label: 'Cüzdan' },
                { id: 'services', label: 'Hizmetler' },
                { id: 'support', label: 'Destek' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMobileScreen(t.id as typeof mobileScreen)}
                  className={`py-3 text-xs font-semibold cursor-pointer ${
                    mobileScreen === t.id ? 'text-blue-700 bg-white' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Free Deployment & e-SIM Subdomain Readiness */}
      <section className="space-y-5 border-b border-slate-200 pb-12">
        <div className="space-y-1">
          <div className="text-xs font-medium text-blue-700">Ücretsiz Yayın ve Alan Adı Hazırlığı</div>
          <h2 className="text-2xl font-bold text-slate-900">
            Vercel & Netlify Uyumlu Ücretsiz Yayın (yuce-markos-esim)
          </h2>
          <p className="text-sm text-slate-600 max-w-3xl">
            Proje kök dizinindeki hazır yapılandırma dosyaları sayesinde ücretli bir alan adı satın
            almadan doğrudan ücretsiz alt alan adlarıyla yayına çıkabilirsiniz. Tüm kullanıcı oturumları
            Google Auth ve Firebase Firestore üzerinden ortak veritabanında senkronize çalışır.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Globe2 className="w-4 h-4 text-blue-700" />
              <span>Önerilen Ücretsiz Alt Alan Adları</span>
            </div>
            <div className="space-y-1.5 text-xs font-mono text-slate-700">
              <div className="p-2.5 bg-white border border-slate-200 rounded-xl">
                https://yuce-markos-esim.vercel.app
              </div>
              <div className="p-2.5 bg-white border border-slate-200 rounded-xl">
                https://yuce-markos-esim.netlify.app
              </div>
            </div>
            <p className="text-xs text-slate-600">
              SPA yönlendirme kuralları ve güvenlik başlıkları (X-Content-Type-Options,
              Referrer-Policy) her iki platform için yapılandırılmıştır.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CheckCircle2 className="w-4 h-4 text-blue-700" />
              <span>SEO, OpenGraph ve e-SIM Marka Kimliği</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              HTML başlığı, OpenGraph paylaşım kartları, Twitter meta etiketleri ve Schema.org
              WebApplication yapılandırılmış verisi; YÜCE MARKOS marka adını koruyarak e-SIM ve
              dijital iletişim aramalarına tam uyumlu hale getirilmiştir.
            </p>
            <div className="text-xs font-mono text-blue-700">
              Derleme: npm run build · Çıktı: dist/
            </div>
          </div>
        </div>
      </section>

      {/* KVKK, Store Compliance & Security */}
      <section className="space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-medium text-blue-700">Yasal Uyum ve Veri Güvenliği</div>
          <h2 className="text-2xl font-bold text-slate-900">
            KVKK Aydınlatma Metni, Güvenlik ve Kötüye Kullanım Engelleme
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Lock className="w-4 h-4 text-blue-700" />
              <span>KVKK ve Veri İzolasyonu</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              6698 sayılı KVKK uyarınca kimlik ve iletişim bilgileriniz (e-posta, telefon) izole
              edilmiş özel koleksiyonda tutulur; yalnızca hesap sahibi ve yetkili denetim birimi
              erişebilir.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              <span>Ödeme ve Çift Harcama Koruması</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dekont veya TXID girişi tek başına bakiye üretmez. Her işlem idempotency anahtarı ve
              atomik bakiye defteri kilidiyle korunur; yinelenen harcama ve onay denemeleri reddedilir.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CheckCircle2 className="w-4 h-4 text-blue-700" />
              <span>Mağaza Kuralları ve Etik Kullanım</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Platformumuz Google Play ve App Store politikalarına tam uyumludur. Dolandırıcılık,
              sahte hesap üretimi ve üçüncü taraf güvenlik doğrulamalarını aşmaya yönelik talepler
              otomatik olarak engellenir.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={kvkkConfirmed}
            onChange={(e) => setKvkkConfirmed(e.target.checked)}
            className="w-4 h-4 accent-blue-700"
          />
          <span className="text-xs text-slate-700">
            YÜCE MARKOS KVKK Aydınlatma Metni, Gizlilik Politikası ve Etik Kullanım Kurallarını
            okudum ve onaylıyorum.
          </span>
        </label>
      </section>
    </div>
  );
};
