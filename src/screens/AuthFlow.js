import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { post } from '../api';
import { useI18n } from '../i18n';

const Field = (props) => (
  <TextInput style={styles.input} autoCapitalize="none" placeholderTextColor="#999" {...props} />
);

const Btn = ({ label, onPress, busy }) => (
  <TouchableOpacity style={styles.btn} onPress={onPress} disabled={busy}>
    {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{label}</Text>}
  </TouchableOpacity>
);

const Link = ({ label, onPress }) => (
  <TouchableOpacity onPress={onPress} style={{ paddingVertical: 10 }}>
    <Text style={styles.link}>{label}</Text>
  </TouchableOpacity>
);

export default function AuthFlow({ onLoggedIn }) {
  const { t, lang, setLang } = useI18n();
  const [mode, setMode] = useState('login'); // login | register | verify | forgot | reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);

  const fail = (e) => Alert.alert(t('error'), e.network ? t('netError') : e.message);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const doLogin = () => run(async () => {
    if (!email || !password) return Alert.alert(t('error'), t('fillAll'));
    try {
      const d = await post('/auth/login', { email: email.trim(), password });
      onLoggedIn(d.token, d.user);
    } catch (e) {
      if (e.data && e.data.needVerify) { setMode('verify'); Alert.alert(t('error'), e.message); return; }
      throw e;
    }
  });

  const doRegister = () => run(async () => {
    if (!fullName || !email || !password) return Alert.alert(t('error'), t('fillAll'));
    await post('/auth/register', { fullName, email: email.trim(), password });
    setMode('verify');
  });

  const doVerify = () => run(async () => {
    if (!otp) return Alert.alert(t('error'), t('fillAll'));
    await post('/auth/verify-otp', { email: email.trim(), otp: otp.trim() });
    Alert.alert('OK', t('verifiedOk'));
    setOtp(''); setMode('login');
  });

  const doResend = () => run(async () => {
    await post('/auth/resend-verify-otp', { email: email.trim() });
    Alert.alert('OK', t('codeSent'));
  });

  const doForgot = () => run(async () => {
    if (!email) return Alert.alert(t('error'), t('fillAll'));
    await post('/auth/forgot-password', { email: email.trim() });
    Alert.alert('OK', t('codeSent'));
    setMode('reset');
  });

  const doReset = () => run(async () => {
    if (!otp || !password) return Alert.alert(t('error'), t('fillAll'));
    await post('/auth/reset-password', { email: email.trim(), otp: otp.trim(), newPassword: password });
    Alert.alert('OK', t('resetOk'));
    setOtp(''); setPassword(''); setMode('login');
  });

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <TouchableOpacity style={styles.lang} onPress={() => setLang(lang === 'vi' ? 'en' : 'vi')}>
        <Text style={styles.link}>{lang === 'vi' ? 'EN' : 'VI'}</Text>
      </TouchableOpacity>
      <Text style={styles.title}>{t('appName')}</Text>

      {mode === 'login' && (<>
        <Field placeholder={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field placeholder={t('password')} value={password} onChangeText={setPassword} secureTextEntry />
        <Btn busy={busy} label={t('login')} onPress={doLogin} />
        <Link label={t('forgot')} onPress={() => setMode('forgot')} />
        <Link label={t('noAccount')} onPress={() => setMode('register')} />
      </>)}

      {mode === 'register' && (<>
        <Field placeholder={t('fullName')} value={fullName} onChangeText={setFullName} autoCapitalize="words" />
        <Field placeholder={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Field placeholder={t('password')} value={password} onChangeText={setPassword} secureTextEntry />
        <Btn busy={busy} label={t('register')} onPress={doRegister} />
        <Link label={t('haveAccount')} onPress={() => setMode('login')} />
      </>)}

      {mode === 'verify' && (<>
        <Text style={styles.hint}>{t('verifyHint')}: {email}</Text>
        <Field placeholder={t('otp')} value={otp} onChangeText={setOtp} keyboardType="number-pad" />
        <Btn busy={busy} label={t('verify')} onPress={doVerify} />
        <Link label={t('resend')} onPress={doResend} />
        <Link label={t('back')} onPress={() => setMode('login')} />
      </>)}

      {mode === 'forgot' && (<>
        <Field placeholder={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Btn busy={busy} label={t('sendCode')} onPress={doForgot} />
        <Link label={t('back')} onPress={() => setMode('login')} />
      </>)}

      {mode === 'reset' && (<>
        <Field placeholder={t('otp')} value={otp} onChangeText={setOtp} keyboardType="number-pad" />
        <Field placeholder={t('newPassword')} value={password} onChangeText={setPassword} secureTextEntry />
        <Btn busy={busy} label={t('resetPw')} onPress={doReset} />
        <Link label={t('back')} onPress={() => setMode('login')} />
      </>)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f5f5f5' },
  lang: { position: 'absolute', top: 60, right: 24 },
  title: { fontSize: 26, fontWeight: 'bold', textAlign: 'center', marginBottom: 28, color: '#222' },
  input: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#ddd', fontSize: 17 },
  btn: { backgroundColor: '#007AFF', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 17 },
  link: { color: '#007AFF', fontSize: 16, textAlign: 'center' },
  hint: { textAlign: 'center', color: '#555', marginBottom: 12, fontSize: 16 },
});