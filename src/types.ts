export type AppScreen = 'setup' | 'countdown' | 'incoming' | 'call' | 'certificate';

export type AiProvider = 'groq' | 'gemini';

export type SantaVoice = 'Orus' | 'Charon' | 'Fenrir' | 'Puck';

export interface ParentConfig {
  provider: AiProvider;
  groqApiKey: string;
  elevenLabsApiKey: string;
  localVoiceName: string;
  apiKey: string;
  model: string;
  voiceName: SantaVoice;
  childName: string;
  childAge: string;
  goodDeeds: string;
  wishList: string;
  extraDetails: string;
  delaySeconds: number;
  snowEnabled: boolean;
}

export const DEFAULT_CONFIG: ParentConfig = {
  provider: 'groq',
  groqApiKey: '',
  elevenLabsApiKey: '',
  localVoiceName: '',
  apiKey: '',
  model: 'gemini-2.5-flash-native-audio-preview-12-2025',
  voiceName: 'Orus',
  childName: 'Ámbar',
  childAge: '7',
  goodDeeds: 'Se portó súper bien todo el año, ayudó en casa y le fue genial en la escuela',
  wishList: 'Lo que pidió con tanto cariño en su cartita de Navidad',
  extraDetails: '',
  delaySeconds: 15,
  snowEnabled: true,
};

export const AVAILABLE_MODELS = [
  {
    id: 'gemini-2.5-flash-native-audio-preview-12-2025',
    label: 'Gemini 2.5 Flash Native Audio (Recomendado)',
  },
  {
    id: 'gemini-4-live',
    label: 'Gemini 4 Live',
  },
  {
    id: 'gemini-3.8-live',
    label: 'Gemini 3.8 Live',
  },
];

export const AVAILABLE_VOICES: { id: SantaVoice; label: string }[] = [
  { id: 'Orus', label: 'Orus (Cálida y profunda - Recomendada)' },
  { id: 'Charon', label: 'Charon (Grave y serena)' },
  { id: 'Fenrir', label: 'Fenrir (Alegre y enérgica)' },
  { id: 'Puck', label: 'Puck (Juguetona)' },
];
