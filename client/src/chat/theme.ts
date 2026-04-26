import { Dimensions } from 'react-native';

const BASE_WIDTH = 375;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const normalize = (size: number): number =>
  Math.round((size / BASE_WIDTH) * SCREEN_WIDTH);

export const novaTheme = {
  bg: '#ffffff',
  surface: '#f6f6f6',
  surfaceHover: '#efefef',
  border: '#e8e8e8',
  text: '#111111',
  muted: '#737373',
  subtle: '#b0b0b0',
  accent: '#0066ff',
  accentSoft: 'rgba(0,102,255,0.08)',
  userBg: '#111111',
  userFg: '#ffffff',
  aiBg: '#f2f2f2',
  aiFg: '#111111',
  red: '#e53935',
  redSoft: 'rgba(229,57,53,0.07)',
  amber: '#e67e00',
  amberSoft: 'rgba(230,126,0,0.07)',
} as const;

export const quickPrompts = [
  'Explain quantum entanglement simply',
  'Draft a short cover letter for a designer role',
  'Best practices for REST API design',
  'Plan a 3-day itinerary for Kyoto',
];
