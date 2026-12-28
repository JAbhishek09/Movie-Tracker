import { Platform, type TextStyle } from 'react-native';

// Browsers draw their own box around a focused input. Ours turns red instead.
// "none" is valid on the web but missing from React Native's types.
export const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as TextStyle;
