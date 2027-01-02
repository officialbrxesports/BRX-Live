import { Image } from 'expo-image';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, colors, styles } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit() {
    if (!email.trim() || password.length < 8) { setMessage('Enter your email and a password of at least 8 characters.'); return; }
    setBusy(true);
    setMessage('');
    const credentials = { email: email.trim().toLowerCase(), password };
    const { data, error } = signup ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials);
    if (error) setMessage(error.message);
    else if (signup && !data.session) setMessage('Check your email to confirm your account, then log in here.');
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView contentContainerStyle={[styles.content, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Image source={require('../../assets/images/splash-icon.png')} style={{ width: 130, height: 130 }} contentFit="contain" />
          <Text style={styles.title}>BRX LIVE</Text>
        </View>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" />
        {message ? <Text style={styles.error}>{message}</Text> : null}
        <Button title={busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'} disabled={busy} onPress={() => void submit()} />
        <Button title={signup ? 'I already have an account' : 'Create a new account'} quiet onPress={() => { setSignup(!signup); setMessage(''); }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
