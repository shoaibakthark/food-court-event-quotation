export type MenuFontId =
  | 'classic-heritage'
  | 'playfair-editorial'
  | 'cormorant-luxury'
  | 'cinzel-royal'
  | 'bodoni-couture'
  | 'lora-banquet'
  | 'great-vibes-script'
  | 'dancing-calligraphy'
  | 'poppins-modern'
  | 'montserrat-minimal';

export interface MenuFontPreset {
  id: MenuFontId;
  name: string;
  tag: string;
  headingFont: string;
  bodyFont: string;
  scriptFont: string;
  isScriptDisplay?: boolean;
}

export const MENU_FONT_PRESETS: MenuFontPreset[] = [
  {
    id: 'classic-heritage',
    name: 'Classic Heritage',
    tag: 'Timeless Catering Serif',
    headingFont: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, "Noto Sans Malayalam", serif',
    bodyFont: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, "Noto Sans Malayalam", serif',
    scriptFont: '"Brush Script MT", "Segoe Script", "Great Vibes", Georgia, cursive',
  },
  {
    id: 'playfair-editorial',
    name: 'Playfair Editorial',
    tag: 'Luxury Magazine Serif',
    headingFont: '"Playfair Display", "Noto Sans Malayalam", Georgia, serif',
    bodyFont: '"Playfair Display", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Playfair Display", "Noto Sans Malayalam", Georgia, serif',
  },
  {
    id: 'cormorant-luxury',
    name: 'Cormorant Luxury',
    tag: 'Fine Dining Invitation',
    headingFont: '"Cormorant Garamond", "Noto Sans Malayalam", Georgia, serif',
    bodyFont: '"Cormorant Garamond", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Cormorant Garamond", "Noto Sans Malayalam", Georgia, serif',
  },
  {
    id: 'cinzel-royal',
    name: 'Cinzel Royal',
    tag: 'Regal Engraved Gold',
    headingFont: '"Cinzel", "Noto Sans Malayalam", Georgia, serif',
    bodyFont: '"Cormorant Garamond", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Cinzel", "Noto Sans Malayalam", Georgia, serif',
  },
  {
    id: 'bodoni-couture',
    name: 'Bodoni Couture',
    tag: 'High-Contrast Banquet',
    headingFont: '"Bodoni Moda", "Noto Sans Malayalam", Georgia, serif',
    bodyFont: '"Bodoni Moda", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Bodoni Moda", "Noto Sans Malayalam", Georgia, serif',
  },
  {
    id: 'lora-banquet',
    name: 'Lora Banquet',
    tag: 'Warm Classic Serif',
    headingFont: '"Lora", "Noto Sans Malayalam", Georgia, serif',
    bodyFont: '"Lora", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Lora", "Noto Sans Malayalam", Georgia, serif',
  },
  {
    id: 'great-vibes-script',
    name: 'Great Vibes Script',
    tag: 'Wedding Calligraphy',
    headingFont: '"Great Vibes", "Noto Sans Malayalam", cursive, Georgia, serif',
    bodyFont: '"Cormorant Garamond", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Great Vibes", "Noto Sans Malayalam", cursive, Georgia, serif',
    isScriptDisplay: true,
  },
  {
    id: 'dancing-calligraphy',
    name: 'Dancing Calligraphy',
    tag: 'Festive Brush Script',
    headingFont: '"Dancing Script", "Noto Sans Malayalam", cursive, Georgia, serif',
    bodyFont: '"Lora", "Noto Sans Malayalam", Georgia, serif',
    scriptFont: '"Dancing Script", "Noto Sans Malayalam", cursive, Georgia, serif',
    isScriptDisplay: true,
  },
  {
    id: 'poppins-modern',
    name: 'Poppins Modern',
    tag: 'Clean Rounded Sans',
    headingFont: '"Poppins", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
    bodyFont: '"Poppins", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
    scriptFont: '"Poppins", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
  },
  {
    id: 'montserrat-minimal',
    name: 'Montserrat Minimal',
    tag: 'Crisp Geometric Sans',
    headingFont: '"Montserrat", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
    bodyFont: '"Montserrat", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
    scriptFont: '"Montserrat", "Noto Sans Malayalam", "Segoe UI", Arial, sans-serif',
  },
];
