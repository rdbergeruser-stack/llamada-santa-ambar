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

export const App: React.FC = () => {
  const [config, setConfig] = useState<ParentConfig>(loadConfig);
  const [screen, setScreen] = useState<AppScreen>('setup');
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const handleStartCall = () => {
    // Unlock Web Audio API on user gesture so Android Chrome plays ringtone after timer
    soundEffects.unlock();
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
        <SetupScreen config={config} onChange={setConfig} onStartCall={handleStartCall} />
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
