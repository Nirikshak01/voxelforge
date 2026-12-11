import { ThemeId } from './types';

export interface StudioThemeConfig {
  id: ThemeId;
  name: string;
  description: string;
  swatches: [string, string, string];
  sceneBg: number;
  fogColor: number;
  fogDensity: number;
  gridPrimary: number;
  gridSecondary: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimLightColor: number;
  rimLightIntensity: number;
  shadowOpacity: number;
  exposure: number;
}

export const STUDIO_THEMES: Record<ThemeId, StudioThemeConfig> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Studio',
    description: 'Matte carbon backdrop with studio key lighting & vermilion accents',
    swatches: ['#0D0D0F', '#1C1C22', '#FF3B30'],
    sceneBg: 0x0d0d0f,
    fogColor: 0x0d0d0f,
    fogDensity: 0.011,
    gridPrimary: 0x2c2c35,
    gridSecondary: 0x1b1b22,
    keyLightColor: 0xfff4e6,
    keyLightIntensity: 2.35,
    hemiSkyColor: 0x8fb4e8,
    hemiGroundColor: 0x1e1a24,
    hemiIntensity: 0.85,
    rimLightColor: 0x7cb8ff,
    rimLightIntensity: 1.15,
    shadowOpacity: 0.48,
    exposure: 1.12,
  },
  daylight: {
    id: 'daylight',
    name: 'Daylight Clay',
    description: 'Minimalist off-white studio with soft architectural shadows',
    swatches: ['#F7F7F5', '#FFFFFF', '#E03A2F'],
    sceneBg: 0xf4f4f1,
    fogColor: 0xf4f4f1,
    fogDensity: 0.0085,
    gridPrimary: 0xd0d0ca,
    gridSecondary: 0xe3e3de,
    keyLightColor: 0xfffaf0,
    keyLightIntensity: 2.15,
    hemiSkyColor: 0xffffff,
    hemiGroundColor: 0xc9c6bc,
    hemiIntensity: 1.15,
    rimLightColor: 0xdbeafe,
    rimLightIntensity: 0.75,
    shadowOpacity: 0.24,
    exposure: 1.04,
  },
  blueprint: {
    id: 'blueprint',
    name: 'Blueprint CAD',
    description: 'Technical drafting navy with precision cyan gridlines',
    swatches: ['#0A1628', '#162B4A', '#00D2FF'],
    sceneBg: 0x0a1628,
    fogColor: 0x0a1628,
    fogDensity: 0.0115,
    gridPrimary: 0x1b5c8c,
    gridSecondary: 0x113152,
    keyLightColor: 0xe6f7ff,
    keyLightIntensity: 2.25,
    hemiSkyColor: 0x5cc8ff,
    hemiGroundColor: 0x0b1a30,
    hemiIntensity: 0.9,
    rimLightColor: 0x00d2ff,
    rimLightIntensity: 1.4,
    shadowOpacity: 0.45,
    exposure: 1.1,
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Warm',
    description: 'Twilight studio atmosphere with warm terracotta key light',
    swatches: ['#181115', '#2E2028', '#F97316'],
    sceneBg: 0x181115,
    fogColor: 0x181115,
    fogDensity: 0.011,
    gridPrimary: 0x4b3136,
    gridSecondary: 0x2b1d22,
    keyLightColor: 0xffc088,
    keyLightIntensity: 2.5,
    hemiSkyColor: 0xa78bfa,
    hemiGroundColor: 0x2c191a,
    hemiIntensity: 0.85,
    rimLightColor: 0xfb923c,
    rimLightIntensity: 1.25,
    shadowOpacity: 0.46,
    exposure: 1.12,
  },
};

export const THEME_ORDER: ThemeId[] = ['obsidian', 'daylight', 'blueprint', 'sunset'];
