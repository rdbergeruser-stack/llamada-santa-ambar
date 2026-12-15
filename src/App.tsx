import React, { useEffect, useState } from 'react';
import { AppScreen, DEFAULT_CONFIG, ParentConfig } from './types';
import { SetupScreen } from './components/SetupScreen';
import { CountdownScreen } from './components/CountdownScreen';
import { IncomingCallScreen } from './components/IncomingCallScreen';
import { VideoCallScreen } from './components/VideoCallScreen';
import { CertificateScreen } from './components/CertificateScreen';
import { soundEffects } from './services/ringtone';

const STORAGE_KEY = 'llamada_santa_ambar_config_v1';

function loadConfig(): ParentConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const saved = JSON.parse(raw) as Partial<ParentConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...saved,
      groqApiKey: saved.groqApiKey?.trim() ? saved.groqApiKey : DEFAULT_CONFIG.groqApiKey,
      elevenLabsApiKey: saved.elevenLabsApiKey?.trim()
        ? saved.elevenLabsApiKey
        : DEFAULT_CONFIG.elevenLabsApiKey,
      elevenLabsVoiceId: saved.elevenLabsVoiceId || DEFAULT_CONFIG.elevenLabsVoiceId,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function enterFullscreen() {
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen().catch(() => {});
      }
    }
  } catch {
    // Ignore fullscreen errors on unsupported browsers
  }
}

export const App: React.FC = () => {
  const [config, setConfig] = useState<ParentConfig>(loadConfig);
  const [screen, setScreen] = useState<AppScreen>('setup');
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const checkStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches;
    setIsStandalone(checkStandalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      setIsStandalone(true);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const handleStartCall = () => {
    // Unlock Web Audio API & enter true full-screen mode on user gesture
    soundEffects.unlock();
    enterFullscreen();
    if (config.delaySeconds > 0) {
      setScreen('countdown');
    } else {
      setScreen('incoming');
    }
  };

  const handleEndCall = (selfie: string | null, duration: number) => {
    setSelfieDataUrl(selfie);
    setCallDuration(duration);
    setScreen('certificate');
  };

  return (
    <main className="h-full w-full overflow-hidden bg-[#0b141a]">
      {screen === 'setup' && (
        <SetupScreen
          config={config}
          onChange={setConfig}
          onStartCall={handleStartCall}
          canInstall={!isStandalone && Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
        />
      )}

      {screen === 'countdown' && (
        <CountdownScreen
          seconds={config.delaySeconds}
          childName={config.childName || 'Ámbar'}
          onComplete={() => setScreen('incoming')}
          onCancel={() => setScreen('setup')}
        />
      )}

      {screen === 'incoming' && (
        <IncomingCallScreen
          onAnswer={() => {
            enterFullscreen();
            if ('speechSynthesis' in window) {
              window.speechSynthesis.getVoices();
            }
            setScreen('call');
          }}
          onDecline={() => setScreen('setup')}
        />
      )}

      {screen === 'call' && <VideoCallScreen config={config} onEndCall={handleEndCall} />}

      {screen === 'certificate' && (
        <CertificateScreen
          childName={config.childName}
          selfieDataUrl={selfieDataUrl}
          callDurationSeconds={callDuration}
          onBackToSetup={() => setScreen('setup')}
        />
      )}
    </main>
  );
};

export default App;
