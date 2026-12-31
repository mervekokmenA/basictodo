import { GAME } from '../config/env';

export const F = { regular: 'Baloo2_600SemiBold', bold: 'Baloo2_800ExtraBold' };
export const INK = '#4a2c1a';
export const CREAM = '#fff6e6';

export const THEMES = {
  cay: { main: '#d8452f', dark: '#96281a', soft: '#ffe2c4', wall: '#1f8a8a', wall2: '#176f72', counter: '#a8652f', counterDark: '#6f3e1a' },
  coffee: { main: '#0f8f7a', dark: '#075e50', soft: '#d9f2e8', wall: '#f2a65a', wall2: '#e08a3c', counter: '#7a4a35', counterDark: '#4e2d20' },
  basket: { main: '#5f9e2f', dark: '#3b6a18', soft: '#eaf6d5', wall: '#9ed8f5', wall2: '#6cc0ea', counter: '#c98a4b', counterDark: '#8a5626' },
};
export const theme = THEMES[GAME];
export const GOLD = { main: '#e2a50f', dark: '#9a6c00' };
