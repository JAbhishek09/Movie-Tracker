import { useWindowDimensions } from 'react-native';

export const SIDEBAR = 240;
export const PAGE = 1160;
/** Room at the end of a page for the floating menu. */
export const TAB_BAR = 116;
const WIDE = 900;

/** Phone layout below 900px. Above it: side menu, wider pages and more columns. */
export function layoutFor(windowWidth: number) {
  const wide = windowWidth >= WIDE;
  const page = Math.min(windowWidth - (wide ? SIDEBAR : 0), PAGE);
  return { wide, page, columns: Math.max(2, Math.min(6, Math.floor(page / 185))) };
}

export const useLayout = () => layoutFor(useWindowDimensions().width);
