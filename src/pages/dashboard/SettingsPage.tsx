import { useEffect, useState } from 'react';
import { Globe, Bot, SlidersHorizontal, User, Database, RefreshCw, CheckCircle2, AlertCircle, Loader2, Lock, Volume2, Square, ExternalLink, Copy } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { GlowCard } from '@/components/ui';
import LazyRobot3D from '@/components/LazyRobot3D';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { getAvailableVoices, isTtsSupported, speakText, stopSpeaking } from '@/lib/tts';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${checked ? 'bg-primary-500' : 'bg-night-700'}`}
      aria-checked={checked}
      role="switch"
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

const LANGS = ['English', 'हिन्दी', 'मराठी', 'Español', 'Français', 'العربية', 'Deutsch', '日本語'];

export default function SettingsPage() {
  const { user, startup, refreshProfile } = useAuth();
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [fallback, setFallback] = useState(true);
  const [leadCapture, setLeadCapture] = useState(true);
  const [escalation, setEscalation] = useState(true);
  const [defaultLang, setDefaultLang] = useState('English');
  const [assistantName, setAssistantName] = useState('Sahayak');
  const [greeting, setGreeting] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceName, setVoiceName] = useState('');
  const [voiceRate, setVoiceRate] = useState(1);
  const [voiceVolume, setVoiceVolume] = useState(1);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testingVoice, setTestingVoice] = useState(false);
  const [fullName, setFullName] = useState(user?.name || '');
  const [companyName, setCompanyName] = useState(startup?.name || '');
  const [saving, setSaving] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [copiedSlug, setCopiedSlug] = useState(false);

  useEffect(() => {
    if (!isTtsSupported()) return;
    const syncVoices = () => setAvailableVoices(getAvailableVoices());
    syncVoices();
    window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    apiRequest<{
      assistantName: string;
      welcomeMessage: string;
      voiceEnabled?: boolean;
      voiceName?: string;
      voiceRate?: number;
      voiceVolume?: number;
      defaultLanguage: string;
      autoTranslate: boolean;
      useAiFallback: boolean;
      autoLeadCapture: boolean;
      smartEscalation: boolean;
    }>('/settings')
      .then((s) => {
        setAssistantName(s.assistantName);
        setGreeting(s.welcomeMessage);
        setVoiceEnabled(s.voiceEnabled ?? true);
        setVoiceName(s.voiceName ?? '');
        setVoiceRate(s.voiceRate ?? 1);
        setVoiceVolume(s.voiceVolume ?? 1);
        setDefaultLang(s.defaultLanguage);
        setAutoTranslate(s.autoTranslate);
        setFallback(s.useAiFallback);
        setLeadCapture(s.autoLeadCapture);
        setEscalation(s.smartEscalation);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user?.name) setFullName(user.name);
    if (startup?.name) setCompanyName(startup.name);
  }, [user, startup]);

  const saveAll = async () => {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await Promise.all([
        apiRequest('/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            assistantName,
            welcomeMessage: greeting,
            voiceEnabled,
            voiceName,
            voiceRate,
            voiceVolume,
            defaultLanguage: defaultLang,
            autoTranslate,
            useAiFallback: fallback,
            autoLeadCapture: leadCapture,
            smartEscalation: escalation,
          }),
        }),
        apiRequest('/users/me', { method: 'PATCH', body: JSON.stringify({ name: fullName }) }),
        user?.role === 'STARTUP_ADMIN'
          ? apiRequest('/startups/me', { method: 'PATCH', body: JSON.stringify({ name: companyName }) })
          : Promise.resolve(),
      ]);
      await refreshProfile();
      setMessage('Settings saved successfully.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestVoice = () => {
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    const text = greeting.trim() || `Hello! I'm ${assistantName}, your smart business assistant.`;
    setError('');
    speakText(
      text,
      { enabled: true, voiceName, rate: voiceRate, volume: voiceVolume, lang: defaultLang },
      {
        onStart: () => setTestingVoice(true),
        onEnd: () => setTestingVoice(false),
        onBlocked: () => {
          setTestingVoice(false);
          setError('Browser blocked audio playback. Click Test Voice again or check site audio permissions.');
        },
        onError: () => {
          setTestingVoice(false);
          setError('Could not play voice using this browser speech engine.');
        },
      }
    );
  };

  const reindexAll = async () => {
    setError('');
    setMessage('');
    setReindexing(true);
    try {
      const res = await apiRequest<{ message: string }>('/settings/reindex', { method: 'POST' });
      setMessage(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setReindexing(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setChangingPwd(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setChangingPwd(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Customize your assistant, languages, knowledge behavior, and account." />

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <GlowCard className="p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Globe className="h-5 w-5 text-accent-cyan" /> Multilingual Settings</h3>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-ink-muted">Default language</span>
              <select value={defaultLang} onChange={(e) => setDefaultLang(e.target.value)} className="input-dark mt-1.5 [&>option]:bg-night-900">
                {LANGS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <p className="text-sm font-medium text-ink-muted">Enabled languages</p>
            <div className="flex flex-wrap gap-2">
              {LANGS.map((l) => (
                <span key={l} className="rounded-full border border-primary-500/30 bg-primary-500/10 px-3 py-1 text-xs font-medium text-primary-300">{l}</span>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-white/5 pt-4">
              <div>
                <p className="text-sm font-medium">Auto-translate conversations</p>
                <p className="text-xs text-ink-muted">Reply in the customer's language automatically</p>
              </div>
              <Toggle checked={autoTranslate} onChange={setAutoTranslate} />
            </div>
          </div>
        </GlowCard>

        <GlowCard className="p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Bot className="h-5 w-5 text-accent-cyan" /> Chatbot Customization</h3>
          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="hidden w-40 shrink-0 sm:block">
              <LazyRobot3D state={testingVoice ? 'speaking' : 'idle'} height={165} scale={0.92} interactive />
            </div>
            <div className="flex-1 space-y-4">
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Assistant name</span>
                <input value={assistantName} onChange={(e) => setAssistantName(e.target.value)} className="input-dark mt-1.5" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Welcome message</span>
                <textarea value={greeting} onChange={(e) => setGreeting(e.target.value)} rows={3} className="input-dark mt-1.5 resize-none" />
              </label>

              {/* Voice greeting & TTS controls */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Voice greeting (Text-to-Speech)</p>
                    <p className="text-xs text-ink-muted">Speak welcome message once when a new chat opens</p>
                  </div>
                  <Toggle checked={voiceEnabled} onChange={setVoiceEnabled} />
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-ink-muted">Voice selection</span>
                  <select
                    value={voiceName}
                    onChange={(e) => setVoiceName(e.target.value)}
                    className="input-dark mt-1 [&>option]:bg-night-900"
                  >
                    <option value="">Auto-select best voice for language</option>
                    {availableVoices.map((v) => (
                      <option key={`${v.name}-${v.lang}`} value={v.name}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="flex justify-between text-xs font-medium text-ink-muted">
                      <span>Speaking speed</span>
                      <span className="font-mono text-accent-cyan">{voiceRate.toFixed(1)}x</span>
                    </span>
                    <input
                      type="range"
                      min="0.6"
                      max="1.6"
                      step="0.1"
                      value={voiceRate}
                      onChange={(e) => setVoiceRate(Number(e.target.value))}
                      className="mt-2 w-full accent-accent-cyan"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between text-xs font-medium text-ink-muted">
                      <span>Volume</span>
                      <span className="font-mono text-accent-cyan">{Math.round(voiceVolume * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={voiceVolume}
                      onChange={(e) => setVoiceVolume(Number(e.target.value))}
                      className="mt-2 w-full accent-accent-cyan"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!isTtsSupported()}
                    onClick={handleTestVoice}
                    className="btn-secondary !px-3.5 !py-2 !text-xs"
                  >
                    {testingVoice ? <Square className="h-3.5 w-3.5 text-pink-400" /> : <Volume2 className="h-3.5 w-3.5 text-accent-cyan" />}
                    {testingVoice ? 'Stop Voice' : 'Test Voice'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveAll}
                    className="btn-primary !px-3.5 !py-2 !text-xs"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save Assistant Settings
                  </button>
                </div>
              </div>
            </div>
          </div>
        </GlowCard>

        <GlowCard className="p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><SlidersHorizontal className="h-5 w-5 text-accent-cyan" /> Assistant Behavior</h3>
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Use AI knowledge as fallback</p>
                <p className="text-xs text-ink-muted">Answer with general knowledge when documents don't help</p>
              </div>
              <Toggle checked={fallback} onChange={setFallback} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Automatic lead capture</p>
                <p className="text-xs text-ink-muted">Turn qualifying conversations into leads</p>
              </div>
              <Toggle checked={leadCapture} onChange={setLeadCapture} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Smart human escalation</p>
                <p className="text-xs text-ink-muted">Hand off sensitive or frustrated conversations</p>
              </div>
              <Toggle checked={escalation} onChange={setEscalation} />
            </div>
          </div>
        </GlowCard>

        <div className="space-y-6">
          <GlowCard className="p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><User className="h-5 w-5 text-accent-cyan" /> Profile & Account</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Full name</span>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-dark mt-1.5" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Email</span>
                <input value={user?.email || ''} disabled className="input-dark mt-1.5 opacity-60" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Company</span>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="input-dark mt-1.5" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink-muted">Plan</span>
                <input value={`${startup?.plan || 'Pro'} — ${startup?.monthlyConversationLimit || 1000} chats / mo`} disabled className="input-dark mt-1.5 opacity-60" />
              </label>
            </div>
            <button disabled={saving} onClick={saveAll} className="btn-primary mt-5">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
            </button>
          </GlowCard>

          <GlowCard className="p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Database className="h-5 w-5 text-accent-cyan" /> Knowledge Base Index</h3>
            <p className="mt-2 text-sm text-ink-muted">
              Your isolated company chat link:{' '}
              <code className="text-accent-cyan">/c/{startup?.slug || 'sahayak-demo'}</code>
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={`/c/${startup?.slug || 'sahayak-demo'}`}
                target="_blank"
                rel="noreferrer"
                className="btn-primary !px-3.5 !py-2 !text-xs"
              >
                <ExternalLink className="h-4 w-4" /> Open Company Page
              </a>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/c/${startup?.slug || 'sahayak-demo'}`;
                  navigator.clipboard?.writeText(url).catch(() => undefined);
                  setCopiedSlug(true);
                  window.setTimeout(() => setCopiedSlug(false), 2000);
                }}
                className="btn-secondary !px-3.5 !py-2 !text-xs"
              >
                {copiedSlug ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                {copiedSlug ? 'Link copied!' : 'Copy link'}
              </button>
              <button disabled={reindexing} onClick={reindexAll} className="btn-secondary !px-3.5 !py-2 !text-xs">
                {reindexing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Rebuild vector index
              </button>
            </div>
          </GlowCard>

          <GlowCard className="p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Lock className="h-5 w-5 text-accent-cyan" /> Change Password</h3>
            <form onSubmit={changePassword} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-dark"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-dark"
              />
              <div className="sm:col-span-2">
                <button disabled={changingPwd} type="submit" className="btn-secondary">
                  {changingPwd && <Loader2 className="h-4 w-4 animate-spin" />} Update password
                </button>
              </div>
            </form>
          </GlowCard>
        </div>
      </div>
    </div>
  );
}
