/** Google-first sign-in with an email OTP fallback. */

import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signInWithGoogle } from '@/lib/googleAuth';
import { friendlyError } from '@/lib/format';
import { sendEmailCode, verifyEmailCode } from '@/lib/authActions';
import {
  ButtonHeight,
  Fonts,
  Gap,
  Radius,
  Shadow,
  useTheme,
} from '@/lib/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const RESEND_COOLDOWN_S = 30;

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SignInScreen() {
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [otp, setOtp] = useState('');

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleMessage, setGoogleMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verifiedRef = useRef(false);
  const requestInProgress = useRef(false);

  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const normalisedEmail = email.trim().toLowerCase();
  const normalisedCode = otp.replace(/\D/g, '');

  const startCooldown = useCallback(() => {
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    setCooldown(RESEND_COOLDOWN_S);
    cooldownRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  // ─── Step 1: send OTP ──────────────────────────────────────────────────────

  const handleSendCode = useCallback(async () => {
    if (requestInProgress.current) return;
    if (!normalisedEmail) {
      setError('Please enter your email address.');
      return;
    }
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await sendEmailCode(normalisedEmail);
      verifiedRef.current = false;
      setOtp('');
      setStep('otp');
      startCooldown();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [normalisedEmail, startCooldown]);

  const handleVerify = useCallback(async () => {
    if (requestInProgress.current || verifiedRef.current) return;
    if (!normalisedCode) {
      setError('Please enter the code from your email.');
      return;
    }
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await verifyEmailCode(normalisedEmail, normalisedCode);
      verifiedRef.current = true;
      setOtp('');
      // Stack.Protected responds to AuthProvider's session listener.
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [normalisedCode, normalisedEmail]);

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || requestInProgress.current) return;
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await sendEmailCode(normalisedEmail);
      verifiedRef.current = false;
      setOtp('');
      startCooldown();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [cooldown, normalisedEmail, startCooldown]);

  const handleGoogle = async () => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setGoogleLoading(true);
    setError(null);
    setGoogleMessage(null);
    try {
      const result = await signInWithGoogle();
      if (result === 'cancelled') setGoogleMessage('Google sign-in cancelled. Try again or continue with email.');
    } catch (err) {
      setGoogleMessage(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setGoogleLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
          <View style={styles.brandRow}>
            <View style={[styles.brandMark, { backgroundColor: colors.accent }]}>
              <Ionicons name="people-outline" size={20} color={colors.onAccent} />
            </View>
            <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>spot</Text>
            <View style={[styles.locationPill, { borderColor: colors.outlineVariant }]}>
              <Ionicons name="location-outline" size={12} color={colors.onSurfaceVariant} />
              <Text style={[styles.locationText, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>DELHI NCR</Text>
            </View>
          </View>

          <View style={styles.brandHero}>
            <Text style={[styles.eyebrow, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>GOOD COMPANY. CLOSE BY.</Text>
            <Text style={[styles.heroTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
              {step === 'email' ? 'Less scrolling.\nMore showing up.' : 'Your people.\nOne step closer.'}
            </Text>
            <Text style={[styles.tagline, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              Find your next book circle, game night, or great conversation. Meet in real life.
            </Text>
            <View style={styles.interests}>
              {([{ icon: 'book-outline', label: 'Book circles' }, { icon: 'chatbubbles-outline', label: 'Conversations' }, { icon: 'dice-outline', label: 'Games' }] as const).map((item) => (
                <View key={item.label} style={[styles.interest, { backgroundColor: colors.accentSubtle }]}>
                  <Ionicons name={item.icon} size={14} color={colors.accent} />
                  <Text style={[styles.interestText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.authCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {step === 'email' && <>
            <Text style={[styles.heading, { color: colors.onSurface, fontFamily: Fonts.display }]}>Find your people.</Text>
            <Text style={[styles.cardSubtitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>Sign in or join Spot. Your next plan starts here.</Text>
            <Pressable onPress={handleGoogle} disabled={loading || googleLoading}
              android_ripple={{ color: colors.ripple }}
              accessibilityRole="button" accessibilityLabel="Continue with Google"
              accessibilityState={{ disabled: loading || googleLoading, busy: googleLoading }}
              style={({ pressed }) => [styles.button, styles.googleButton, { backgroundColor: colors.accent, opacity: loading || googleLoading ? 0.5 : pressed ? 0.85 : 1 }, pressed && styles.iosBtnPressed]}>
              {googleLoading ? <ActivityIndicator color={colors.onAccent} /> : <>
                <Ionicons name="logo-google" size={19} color={colors.onAccent} />
                <Text style={[styles.buttonText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>Continue with Google</Text>
              </>}
            </Pressable>
            {!!googleMessage && <Text accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>{googleMessage}</Text>}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
              <Text style={[styles.divider, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>or continue with email</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
            </View>
          </>}

          {step === 'email' ? (
            <EmailStep
              email={email}
              onEmailChange={(t) => { setEmail(t); setError(null); }}
              loading={loading || googleLoading}
              error={error}
              onSend={handleSendCode}
              colors={colors}
            />
          ) : (
            <OtpStep
              email={normalisedEmail}
              otp={otp}
              onOtpChange={(t) => { setOtp(t); setError(null); }}
              loading={loading || googleLoading}
              error={error}
              cooldown={cooldown}
              onVerify={handleVerify}
              onResend={handleResend}
              onBack={() => { setStep('email'); setOtp(''); setError(null); verifiedRef.current = false; }}
              colors={colors}
            />
          )}
          </View>
          <View style={styles.footer}>
            <Ionicons name="heart-outline" size={14} color={colors.accent} />
            <Text style={[styles.footerText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>Good plans start with good company.</Text>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Step 1: EmailStep ────────────────────────────────────────────────────────

interface EmailStepProps {
  email: string;
  onEmailChange: (v: string) => void;
  loading: boolean;
  error: string | null;
  onSend: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function EmailStep({ email, onEmailChange, loading, error, onSend, colors }: EmailStepProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.form}>
      <Text style={[styles.label, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
        Email address
      </Text>
      <View style={{ height: Gap.xs }} />
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.error : focused ? colors.accent : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.body,
          },
        ]}
        placeholder="you@example.com"
        placeholderTextColor={colors.onSurfaceVariant}
        value={email}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={onEmailChange}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={onSend}
        editable={!loading}
        accessibilityLabel="Email address"
      />

      {!!error && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.lg }} />

      <Pressable
        onPress={onSend}
        disabled={loading}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.secondaryButton,
          { backgroundColor: colors.card, borderColor: colors.outlineVariant, opacity: loading ? 0.7 : 1 },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Send code"
      >
        {loading ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Text style={[styles.buttonText, { color: colors.onSurface, fontFamily: Fonts.bodySemiBold }]}>
            Send code
          </Text>
        )}
      </Pressable>
      <Text style={[styles.emailHint, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>A one-time code. No password to remember.</Text>
    </View>
  );
}

// ─── Step 2: OtpStep ──────────────────────────────────────────────────────────

interface OtpStepProps {
  email: string;
  otp: string;
  onOtpChange: (v: string) => void;
  loading: boolean;
  error: string | null;
  cooldown: number;
  onVerify: () => void;
  onResend: () => void;
  onBack: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function OtpStep({
  email, otp, onOtpChange, loading, error, cooldown,
  onVerify, onResend, onBack, colors,
}: OtpStepProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.form}>
      <View style={[styles.mailBadge, { backgroundColor: colors.accentSubtle }]}>
        <Ionicons name="mail-open-outline" size={25} color={colors.accent} />
      </View>
      <Text style={[styles.heading, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Check your inbox
      </Text>
      <Text style={[styles.body, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        We sent a code to{' '}
        <Text style={{ color: colors.onSurface, fontFamily: Fonts.bodyMedium }}>{email}</Text>
      </Text>

      <View style={{ height: Gap.lg }} />

      <Text style={[styles.label, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
        One-time code
      </Text>
      <View style={{ height: Gap.xs }} />
      <TextInput
        style={[
          styles.input, styles.codeInput,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : focused ? colors.accent : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.bodySemiBold,
            letterSpacing: 4,
          },
        ]}
        placeholder="Enter code"
        placeholderTextColor={colors.onSurfaceVariant}
        value={otp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={onOtpChange}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        returnKeyType="done"
        onSubmitEditing={onVerify}
        editable={!loading}
        accessibilityLabel="One-time code"
      />

      {!!error && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.lg }} />

      <Pressable
        onPress={onVerify}
        disabled={loading}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.button,
          Shadow.button,
          { backgroundColor: colors.accent, opacity: loading ? 0.7 : 1 },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Verify code"
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={[styles.buttonText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
            Verify & continue
          </Text>
        )}
      </Pressable>

      <View style={{ height: Gap.md }} />

      <Pressable
        onPress={onResend}
        disabled={cooldown > 0 || loading}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.secondaryButton,
          {
            borderColor: colors.cardBorder,
            backgroundColor: colors.card,
            opacity: cooldown > 0 || loading ? 0.5 : 1,
          },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
      >
        <Text style={[styles.secondaryButtonText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </Text>
      </Pressable>

      <View style={{ height: Gap.lg }} />

      <Pressable
        onPress={onBack}
        disabled={loading}
        style={({ pressed }) => [styles.linkButton, { opacity: loading ? 0.4 : pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Use a different email"
      >
        <Text style={[styles.linkText, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
          Use a different email
        </Text>
      </Pressable>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  kav: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: Gap.lg, paddingVertical: Gap.lg, justifyContent: 'center' },
  content: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm },
  brandMark: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontSize: 32, lineHeight: 40 },
  locationPill: { flexDirection: 'row', alignItems: 'center', gap: Gap.xs, borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Gap.sm, paddingVertical: Gap.xs, marginLeft: 'auto' },
  locationText: { fontSize: 10, letterSpacing: 1 },
  brandHero: { paddingTop: Gap.xl, paddingBottom: Gap.lg },
  eyebrow: { fontSize: 10, letterSpacing: 1.5, marginBottom: Gap.sm },
  heroTitle: { fontSize: 36, lineHeight: 42, letterSpacing: -1 },
  tagline: { fontSize: 14, lineHeight: 22, marginTop: Gap.md, maxWidth: 340 },
  interests: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.xs, marginTop: Gap.md },
  interest: { flexDirection: 'row', alignItems: 'center', gap: Gap.xs, paddingVertical: Gap.sm, paddingHorizontal: Gap.sm, borderRadius: Radius.full },
  interestText: { fontSize: 11 },
  authCard: { padding: Gap.lg, borderRadius: Radius.lg, borderWidth: 1 },
  heading: { fontSize: 25, lineHeight: 32, marginBottom: Gap.xs },
  cardSubtitle: { fontSize: 13, lineHeight: 20, marginBottom: Gap.lg },
  googleButton: { flexDirection: 'row', gap: Gap.sm, paddingHorizontal: Gap.md },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm, marginVertical: Gap.lg },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  divider: { fontSize: 11 },
  form: { width: '100%' },
  body: { fontSize: 14, lineHeight: 22 },
  label: { fontSize: 12, lineHeight: 18 },
  input: { height: ButtonHeight, borderRadius: Radius.md, borderWidth: 1, paddingHorizontal: Gap.md, fontSize: 15 },
  codeInput: { height: ButtonHeight + Gap.md, textAlign: 'center', fontSize: 22 },
  mailBadge: { width: 52, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: Gap.md },
  errorText: { fontSize: 13, lineHeight: 18, marginTop: Gap.sm },
  button: { minHeight: ButtonHeight, paddingVertical: Gap.sm, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttonText: { fontSize: 14, lineHeight: 22, flexShrink: 1, textAlign: 'center' },
  secondaryButton: { minHeight: ButtonHeight, paddingVertical: Gap.sm, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  secondaryButtonText: { fontSize: 14, lineHeight: 22 },
  emailHint: { fontSize: 11, lineHeight: 18, textAlign: 'center', marginTop: Gap.sm },
  linkButton: { alignItems: 'center', paddingVertical: Gap.sm },
  linkText: { fontSize: 13, lineHeight: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Gap.xs, marginTop: Gap.lg, flexWrap: 'wrap' },
  footerText: { fontSize: 11, lineHeight: 18 },
  iosBtnPressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
});
