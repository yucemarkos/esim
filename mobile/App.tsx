import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import type { User } from 'firebase/auth';
import {
  askMobileAiSupport,
  compareAndSelectSuppliers,
  fetchMobileCloudWorkspace,
  placeMobileOrder,
  signInMobileWithGoogleIdToken,
  signOutMobile,
  submitMobilePaymentNotification,
  subscribeMobileAuth,
  type MobileWorkspaceData,
} from './src/api';
import { formatTry } from '../src/shared/pricing';
import type { PaymentMethod } from '../src/shared/types';

type Tab = 'services' | 'wallet' | 'support';

export default function App() {
  const [tab, setTab] = useState<Tab>('wallet');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<MobileWorkspaceData | null>(null);
  const [googleIdTokenInput, setGoogleIdTokenInput] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bank_transfer');
  const [amount, setAmount] = useState('500');
  const [noteOrHash, setNoteOrHash] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState(
    'Merhaba, ben YÜCE MARKOS Yapay Zekâ Müşteri Temsilcisi. Size nasıl yardımcı olabilirim?'
  );

  const reload = useCallback(async (targetUser?: User | null) => {
    const active = targetUser ?? firebaseUser;
    if (!active) return;
    try {
      const data = await fetchMobileCloudWorkspace(active);
      setWorkspace(data);
    } catch (err) {
      Alert.alert('Bağlantı Hatası', err instanceof Error ? err.message : 'Veri yüklenemedi.');
    }
  }, [firebaseUser]);

  useEffect(() => {
    const unsub = subscribeMobileAuth(async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        await reload(user);
      } else {
        setWorkspace(null);
      }
    });
    return unsub;
  }, [reload]);

  const user = workspace?.profile;
  const settings = workspace?.settings;
  const quotes = workspace
    ? compareAndSelectSuppliers(workspace.suppliers, workspace.settings)
    : [];

  const copyText = async (val: string, label: string) => {
    await Clipboard.setStringAsync(val);
    Alert.alert('Kopyalandı', `${label} panoya kopyalandı.`);
  };

  const openWhatsApp = () => {
    const num = (settings?.whatsappNumber || '+905520972251').replace(/[^0-9]/g, '');
    const text = encodeURIComponent('Merhaba YÜCE MARKOS Destek, mobil uygulamadan ulaşıyorum.');
    Linking.openURL(`https://wa.me/${num}?text=${text}`);
  };

  if (!firebaseUser || !firebaseUser.emailVerified || !user || !settings) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.brand}>YÜCE MARKOS</Text>
          <Text style={styles.balanceBadge}>Gmail Girişi Gerekli</Text>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.authGateBody}>
          <View style={styles.card}>
            <Text style={styles.title}>Gmail (Google Hesabı) ile Giriş</Text>
            <Text style={styles.label}>
              Web ve mobil uygulamalarda gerçek bakiyenizi ve siparişlerinizi senkronize
              görüntülemek için doğrulanmış Google hesabınızla oturum açmanız gerekmektedir. Her
              yeni hesap 0,00 TL bakiye ile başlar.
            </Text>
            <TextInput
              style={styles.input}
              value={googleIdTokenInput}
              onChangeText={setGoogleIdTokenInput}
              placeholder="Google OAuth ID Token (Expo AuthSession çıktısı)"
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                if (!googleIdTokenInput.trim()) {
                  Alert.alert('Bilgi', 'Lütfen Google OAuth ID Token değerini girin.');
                  return;
                }
                try {
                  await signInMobileWithGoogleIdToken(googleIdTokenInput.trim());
                  setGoogleIdTokenInput('');
                } catch (err) {
                  Alert.alert(
                    'Giriş Hatası',
                    err instanceof Error ? err.message : 'Google doğrulaması tamamlanamadı.'
                  );
                }
              }}
            >
              <Text style={styles.primaryBtnText}>Google Hesabı ile Bağlan</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.brand}>YÜCE MARKOS</Text>
        <View style={styles.headerRight}>
          <Text style={styles.balanceBadge}>{formatTry(user.balanceTry)}</Text>
          <TouchableOpacity onPress={signOutMobile}>
            <Text style={styles.logoutText}>Çıkış</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 32 }}>
        {tab === 'wallet' && (
          <View style={styles.section}>
            <Text style={styles.title}>Bakiye Yükleme (Mobil)</Text>
            <View style={styles.segmentRow}>
              <TouchableOpacity
                style={[styles.segmentBtn, payMethod === 'bank_transfer' && styles.segmentActive]}
                onPress={() => setPayMethod('bank_transfer')}
              >
                <Text style={styles.segmentText}>Havale / EFT</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, payMethod === 'bitcoin' && styles.segmentActive]}
                onPress={() => setPayMethod('bitcoin')}
              >
                <Text style={styles.segmentText}>Bitcoin (BTC)</Text>
              </TouchableOpacity>
            </View>

            {payMethod === 'bank_transfer' ? (
              <View style={styles.card}>
                <Text style={styles.label}>Hesap Sahibi: {settings.bankAccountHolder}</Text>
                <Text style={styles.mono}>{settings.bankIban}</Text>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => copyText(settings.bankIban.replace(/\s+/g, ''), 'IBAN')}
                >
                  <Text style={styles.secondaryBtnText}>IBAN Kopyala</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.label}>Ağ: {settings.btcNetwork}</Text>
                <Text style={styles.mono}>{settings.btcAddress}</Text>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => copyText(settings.btcAddress, 'BTC Adresi')}
                >
                  <Text style={styles.secondaryBtnText}>BTC Adresi Kopyala</Text>
                </TouchableOpacity>
              </View>
            )}

            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
              placeholder="Tutar (TL)"
            />
            <TextInput
              style={styles.input}
              value={noteOrHash}
              onChangeText={setNoteOrHash}
              placeholder={payMethod === 'bitcoin' ? 'İşlem Hash (TXID)' : 'Ödeme Açıklaması'}
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                try {
                  await submitMobilePaymentNotification({
                    userId: user.uid,
                    method: payMethod,
                    amountTry: Number(amount) || 0,
                    paymentNote: payMethod === 'bank_transfer' ? noteOrHash : undefined,
                    txHash: payMethod === 'bitcoin' ? noteOrHash : undefined,
                    btcAddress: payMethod === 'bitcoin' ? settings.btcAddress : undefined,
                    requiredConfirmations: settings.requiredConfirmations,
                  });
                  setNoteOrHash('');
                  await reload();
                  Alert.alert('Bildirim Alındı', 'Doğrulama sonrası bakiyeniz güncellenecektir.');
                } catch (e) {
                  Alert.alert('Hata', e instanceof Error ? e.message : 'Gönderilemedi.');
                }
              }}
            >
              <Text style={styles.primaryBtnText}>Ödeme Bildirimi Gönder</Text>
            </TouchableOpacity>
          </View>
        )}

        {tab === 'services' && (
          <View style={styles.section}>
            <Text style={styles.title}>Yetkili Hizmetler & e-SIM</Text>
            {quotes.map((q) => (
              <View key={q.id} style={styles.card}>
                <Text style={styles.cardTitle}>
                  {q.countryName} · {q.serviceType}
                </Text>
                <Text style={styles.label}>
                  {q.name} · {formatTry(q.salePriceTry)}
                </Text>
                <TouchableOpacity
                  disabled={!q.active || q.availableCount <= 0}
                  style={styles.primaryBtn}
                  onPress={async () => {
                    try {
                      await placeMobileOrder(
                        user.uid,
                        q,
                        settings,
                        'Mobil kurumsal iletişim ve seyahat e-SIM bağlantısı'
                      );
                      await reload();
                      Alert.alert('Başarılı', 'Siparişiniz Firestore üzerinde oluşturuldu.');
                    } catch (e) {
                      Alert.alert('Hata', e instanceof Error ? e.message : 'Sipariş verilemedi.');
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>Sipariş Ver ({formatTry(q.salePriceTry)})</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {tab === 'support' && (
          <View style={styles.section}>
            <Text style={styles.title}>AI Destek & WhatsApp</Text>
            <View style={styles.card}>
              <Text style={styles.label}>{aiAnswer}</Text>
            </View>
            <TextInput
              style={styles.input}
              value={aiQuestion}
              onChangeText={setAiQuestion}
              placeholder="Sorunuzu yazın..."
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                if (!aiQuestion.trim()) return;
                try {
                  const res = await askMobileAiSupport(aiQuestion, {
                    userId: user.uid,
                    balanceTry: user.balanceTry,
                  });
                  setAiAnswer(res.reply);
                  setAiQuestion('');
                } catch (e) {
                  Alert.alert('Hata', e instanceof Error ? e.message : 'Yanıt alınamadı.');
                }
              }}
            >
              <Text style={styles.primaryBtnText}>AI Temsilciye Sor</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.whatsappBtn} onPress={openWhatsApp}>
              <Text style={styles.primaryBtnText}>WhatsApp Destek (+905520972251)</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setTab('services')}>
          <Text style={[styles.navText, tab === 'services' && styles.navActive]}>Hizmetler</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={() => setTab('wallet')}>
          <Text style={[styles.navText, tab === 'wallet' && styles.navActive]}>Bakiye</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={() => setTab('support')}>
          <Text style={[styles.navText, tab === 'support' && styles.navActive]}>Destek</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { fontSize: 18, fontWeight: '800', color: '#1D4ED8' },
  balanceBadge: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  logoutText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  body: { flex: 1, padding: 16 },
  authGateBody: { flexGrow: 1, justifyContent: 'center' },
  section: { gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  card: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  label: { fontSize: 13, color: '#334155', lineHeight: 19 },
  mono: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  segmentActive: { borderColor: '#1D4ED8', backgroundColor: '#EFF6FF' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#FFFFFF',
  },
  primaryBtn: {
    backgroundColor: '#1D4ED8',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#0F172A', fontSize: 12, fontWeight: '600' },
  whatsappBtn: {
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  navBtn: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  navText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  navActive: { color: '#1D4ED8' },
});
