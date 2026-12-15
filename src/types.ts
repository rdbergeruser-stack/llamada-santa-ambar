export type AppScreen = 'setup' | 'countdown' | 'incoming' | 'call' | 'certificate';

export type AiProvider = 'groq' | 'gemini';

export type SantaVoice = 'Orus' | 'Charon' | 'Fenrir' | 'Puck';

export interface ParentConfig {
  provider: AiProvider;
  groqApiKey: string;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;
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

const ENV_GROQ_KEY = (import.meta.env.VITE_GROQ_API_KEY as string | undefined) || '';
const ENV_ELEVEN_KEY = (import.meta.env.VITE_ELEVENLABS_API_KEY as string | undefined) || '';

export const ELEVENLABS_SANTA_VOICES = [
  { id: 'pqHfZKP75CvOlQylNhV4', label: 'Bill (Abuelo sabio y cálido - Recomendada)' },
  { id: 'nPczCjzI2devNBz1zQrb', label: 'Brian (Voz profunda y reconfortante)' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', label: 'George (Narrador cálido y amigable)' },
  { id: 'pNInz6obpgDQGcFmaJgB', label: 'Adam (Voz grave y firme)' },
];

export const DEFAULT_CONFIG: ParentConfig = {
  provider: 'groq',
  groqApiKey: ENV_GROQ_KEY,
  elevenLabsApiKey: ENV_ELEVEN_KEY,
  elevenLabsVoiceId: 'pqHfZKP75CvOlQylNhV4',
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
