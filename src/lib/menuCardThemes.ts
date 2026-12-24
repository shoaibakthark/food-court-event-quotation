// Ported from Food Court main app (app/menu-card/page.tsx) — all 20 luxury catering menu card themes
import { PACKAGE_CATEGORIES, type QuotationData } from '../types/quotation';
import { classifyMenuCategory } from './categoryClassifier';
export interface ParsedMenuSection {
  id: string;
  title: string;
  items: string[];
}

export type PageSplitMode = "full-plus-items" | "items-only" | "groups";

export interface MenuCardPageItem {
  id: string;
  label: string;
  text: string;
  isCounter: boolean;
  counterLines: string[];
  hidden?: boolean;
  themeId?: MenuThemeId;
}

export type MenuTemplateKind =
  | "botanical"
  | "velvet"
  | "ribbon"
  | "hydrangea"
  | "sky-floral"
  | "mauve-floral"
  | "sage-blush"
  | "bow-frame";

export type MenuThemeId =
  | "botanical-emerald"
  | "royal-crimson-velvet"
  | "burgundy-ribbon-ivory"
  | "hydrangea-sky-blue"
  | "sky-forget-me-not"
  | "dusty-mauve-floral"
  | "sage-blush-floral"
  | "coquette-bow-frame"
  | "royal-purple-velvet"
  | "midnight-navy-velvet"
  | "obsidian-gold-velvet"
  | "emerald-velvet-gold"
  | "purple-ribbon-ivory"
  | "navy-botanical-cream"
  | "blush-rose-ribbon"
  | "peacock-teal-velvet"
  | "saffron-botanical-cream"
  | "lavender-hydrangea"
  | "champagne-bow-frame"
  | "mint-botanical-cream";

export interface MenuCardTheme {
  id: MenuThemeId;
  name: string;
  subtitleTag: string;
  template: MenuTemplateKind;
  isDark: boolean;
  showFrameBorder?: boolean;
  showSubBrandBanner?: boolean;
  showSocialFooterDefault?: boolean;
  useSansItems?: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  cardBg: string;
  cardBgGradient: string;
  frameColor: string;
  brandTitleColor: string;
  brandSubColor: string;
  taglineColor: string;
  menuHeadingColor: string;
  menuHeadingMode: "script" | "spaced" | "none";
  catBg: string;
  catText: string;
  catBorder: string;
  itemColor: string;
  goldColor: string;
  goldLight: string;
  leafDark: string;
  leafMid: string;
  leafGold: string;
  ribbonColor: string;
  ribbonInnerColor: string;
}

// ============================================================
// 12 LUXURY CATERING MENU CARD VARIETIES (MATCHING ALL REFERENCES)
// ============================================================

export const MENU_CARD_THEMES: MenuCardTheme[] = [
  {
    id: "botanical-emerald",
    name: "Botanical Green",
    subtitleTag: "Leaves & Cream",
    template: "botanical",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#1A3320",
    swatchSecondary: "#FAF3E4",
    cardBg: "#FAF4E6",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FCF9F0 0%, #F4EBD7 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#C5942E",
    brandSubColor: "#1D1D1B",
    taglineColor: "#B3852E",
    menuHeadingColor: "#18301E",
    menuHeadingMode: "script",
    catBg: "#1A3320",
    catText: "#FFFFFF",
    catBorder: "#C59B3B",
    itemColor: "#1F261E",
    goldColor: "#B88A38",
    goldLight: "#E2BF6B",
    leafDark: "#2F4A26",
    leafMid: "#5C7343",
    leafGold: "#B59348",
    ribbonColor: "#1A3320",
    ribbonInnerColor: "#C59B3B",
  },
  {
    id: "royal-crimson-velvet",
    name: "Royal Crimson Velvet",
    subtitleTag: "Rich Velvet & Gold",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#5C070C",
    swatchSecondary: "#E7BE6A",
    cardBg: "#5A070B",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #780D13 0%, #4E0509 58%, #380205 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFF6EA",
    brandSubColor: "#F6E7D4",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#E9C16D",
    catBorder: "#DFB864",
    itemColor: "#FFF7EC",
    goldColor: "#DFB864",
    goldLight: "#F5DC93",
    leafDark: "#4A0509",
    leafMid: "#780D13",
    leafGold: "#DFB864",
    ribbonColor: "#4A0509",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "burgundy-ribbon-ivory",
    name: "Burgundy Ribbon",
    subtitleTag: "Corner Swoop & Cream",
    template: "ribbon",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#5B0A10",
    swatchSecondary: "#FAF1E2",
    cardBg: "#FAF1E2",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FDF9F1 0%, #F4E7D2 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#52080E",
    brandSubColor: "#301214",
    taglineColor: "#B3852E",
    menuHeadingColor: "#52080E",
    menuHeadingMode: "spaced",
    catBg: "#580A10",
    catText: "#FFF8EE",
    catBorder: "#C59B3B",
    itemColor: "#38070B",
    goldColor: "#B88A38",
    goldLight: "#E5C370",
    leafDark: "#580A10",
    leafMid: "#7A161E",
    leafGold: "#DFB864",
    ribbonColor: "#580A10",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "hydrangea-sky-blue",
    name: "Hydrangea Sky Blue",
    subtitleTag: "Blue Floral & White",
    template: "hydrangea",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    useSansItems: true,
    swatchPrimary: "#2A4365",
    swatchSecondary: "#DCEBFA",
    cardBg: "#FFFFFF",
    cardBgGradient: "linear-gradient(180deg, #FFFFFF 0%, #F9FCFF 100%)",
    frameColor: "#93B7D8",
    brandTitleColor: "#2A4365",
    brandSubColor: "#4A6D8C",
    taglineColor: "#5A7D9E",
    menuHeadingColor: "#284366",
    menuHeadingMode: "script",
    catBg: "transparent",
    catText: "#284366",
    catBorder: "#93B7D8",
    itemColor: "#111827",
    goldColor: "#5A84B0",
    goldLight: "#9CC2E6",
    leafDark: "#5F7F68",
    leafMid: "#8AB093",
    leafGold: "#7CA9D9",
    ribbonColor: "#284366",
    ribbonInnerColor: "#9CC2E6",
  },
  {
    id: "sky-forget-me-not",
    name: "Sky Forget-Me-Not",
    subtitleTag: "Powder Blue Wash",
    template: "sky-floral",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    swatchPrimary: "#4A7298",
    swatchSecondary: "#E3EFF8",
    cardBg: "#ECF4FA",
    cardBgGradient: "radial-gradient(circle at 55% 45%, #F8FCFF 0%, #E3F0FA 65%, #D3E4F2 100%)",
    frameColor: "#789BB8",
    brandTitleColor: "#4E7699",
    brandSubColor: "#4E7699",
    taglineColor: "#4A6D8C",
    menuHeadingColor: "#4E7699",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#4A6E8F",
    catBorder: "#8AB0CE",
    itemColor: "#3D6182",
    goldColor: "#5B83A8",
    goldLight: "#8BB3D6",
    leafDark: "#5E7B59",
    leafMid: "#8AA97F",
    leafGold: "#7DAEE0",
    ribbonColor: "#4E7699",
    ribbonInnerColor: "#A9CCE8",
  },
  {
    id: "dusty-mauve-floral",
    name: "Dusty Mauve Floral",
    subtitleTag: "Pressed Daisy & Taupe",
    template: "mauve-floral",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    swatchPrimary: "#6B3832",
    swatchSecondary: "#D9BEBA",
    cardBg: "#D7BCBA",
    cardBgGradient: "radial-gradient(circle at 48% 50%, #D8BAAD 0%, #D4B7BA 60%, #CAAAB0 100%)",
    frameColor: "#8C584C",
    brandTitleColor: "#4A211F",
    brandSubColor: "#5C2D27",
    taglineColor: "#5E312B",
    menuHeadingColor: "#4A211F",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#4A211F",
    catBorder: "#9E6B59",
    itemColor: "#361816",
    goldColor: "#8A543E",
    goldLight: "#DFB864",
    leafDark: "#7D3722",
    leafMid: "#B68C5A",
    leafGold: "#E4C15A",
    ribbonColor: "#6B3832",
    ribbonInnerColor: "#E4C15A",
  },
  {
    id: "sage-blush-floral",
    name: "Sage & Blush Floral",
    subtitleTag: "Roses & Copper Leaves",
    template: "sage-blush",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    useSansItems: true,
    swatchPrimary: "#3B0F4C",
    swatchSecondary: "#F5F0ED",
    cardBg: "#F7F3F0",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FBF9F7 0%, #F1EBE7 100%)",
    frameColor: "#889681",
    brandTitleColor: "#3B0F4C",
    brandSubColor: "#6A7B64",
    taglineColor: "#4D5E49",
    menuHeadingColor: "#3B0F4C",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#687962",
    catBorder: "#B4BFA9",
    itemColor: "#333333",
    goldColor: "#3B0F4C",
    goldLight: "#6A7B64",
    leafDark: "#4B6251",
    leafMid: "#B8714B",
    leafGold: "#E7DBD7",
    ribbonColor: "#3B0F4C",
    ribbonInnerColor: "#B8714B",
  },
  {
    id: "coquette-bow-frame",
    name: "Coquette Bow Frame",
    subtitleTag: "Rose Scallop & Bow",
    template: "bow-frame",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    swatchPrimary: "#9D6A6D",
    swatchSecondary: "#FAF7F7",
    cardBg: "#FAF8F8",
    cardBgGradient: "linear-gradient(180deg, #FCFBFB 0%, #F7F3F3 100%)",
    frameColor: "#9D6A6D",
    brandTitleColor: "#9A676A",
    brandSubColor: "#9A676A",
    taglineColor: "#9A676A",
    menuHeadingColor: "#9A676A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#976467",
    catBorder: "#C59B9D",
    itemColor: "#9D6E71",
    goldColor: "#9D6A6D",
    goldLight: "#BD8E91",
    leafDark: "#9D6A6D",
    leafMid: "#BD8E91",
    leafGold: "#D4AEAF",
    ribbonColor: "#9D6A6D",
    ribbonInnerColor: "#FFFFFF",
  },
  {
    id: "royal-purple-velvet",
    name: "Royal Purple Velvet",
    subtitleTag: "Food Court Velvet",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#3B0D66",
    swatchSecondary: "#E7BE6A",
    cardBg: "#2E094F",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #4A127D 0%, #2B084A 60%, #1B0430 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFF8F0",
    brandSubColor: "#EADDF7",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#EAD087",
    catBorder: "#DFB864",
    itemColor: "#FAF5FF",
    goldColor: "#DFB864",
    goldLight: "#F6DF98",
    leafDark: "#2B084A",
    leafMid: "#4A127D",
    leafGold: "#DFB864",
    ribbonColor: "#2B084A",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "midnight-navy-velvet",
    name: "Midnight Navy Velvet",
    subtitleTag: "Navy & Gold",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#0B1E3B",
    swatchSecondary: "#E7BE6A",
    cardBg: "#0B1E3B",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #153461 0%, #0B1D38 60%, #061224 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFFFFF",
    brandSubColor: "#DCE6F2",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#EAD087",
    catBorder: "#DFB864",
    itemColor: "#F8FAFC",
    goldColor: "#DFB864",
    goldLight: "#F5DC93",
    leafDark: "#0B1D38",
    leafMid: "#153461",
    leafGold: "#DFB864",
    ribbonColor: "#0B1D38",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "obsidian-gold-velvet",
    name: "Obsidian Black VIP",
    subtitleTag: "Black & Gold",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#141416",
    swatchSecondary: "#E7BE6A",
    cardBg: "#121215",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #23201A 0%, #121215 62%, #09090B 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFF8EB",
    brandSubColor: "#D6CFC2",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#E9C16D",
    catBorder: "#DFB864",
    itemColor: "#FAF5E8",
    goldColor: "#DFB864",
    goldLight: "#F5DC93",
    leafDark: "#18181B",
    leafMid: "#27272A",
    leafGold: "#DFB864",
    ribbonColor: "#18181B",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "emerald-velvet-gold",
    name: "Emerald Velvet",
    subtitleTag: "Dark Green & Gold",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#0A3324",
    swatchSecondary: "#E7BE6A",
    cardBg: "#0A3022",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #124D37 0%, #0A3022 60%, #051E15 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFFDF7",
    brandSubColor: "#D7EDE4",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#EAD087",
    catBorder: "#DFB864",
    itemColor: "#F5FBF8",
    goldColor: "#DFB864",
    goldLight: "#F5DC93",
    leafDark: "#0A3022",
    leafMid: "#124D37",
    leafGold: "#DFB864",
    ribbonColor: "#0A3022",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "purple-ribbon-ivory",
    name: "Purple Ribbon Ivory",
    subtitleTag: "Swoop & Parchment",
    template: "ribbon",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#4C1D95",
    swatchSecondary: "#FAF6FD",
    cardBg: "#FAF5FD",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FFFFFF 0%, #F2E8FA 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#4C1D95",
    brandSubColor: "#24103F",
    taglineColor: "#9D7428",
    menuHeadingColor: "#4C1D95",
    menuHeadingMode: "spaced",
    catBg: "#4C1D95",
    catText: "#FFFFFF",
    catBorder: "#C59B3B",
    itemColor: "#24103F",
    goldColor: "#B88A38",
    goldLight: "#E5C370",
    leafDark: "#4C1D95",
    leafMid: "#6D28D9",
    leafGold: "#DFB864",
    ribbonColor: "#431585",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "navy-botanical-cream",
    name: "Navy Botanical",
    subtitleTag: "Leaves & Ivory",
    template: "botanical",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#0F2646",
    swatchSecondary: "#FAF7F0",
    cardBg: "#FAF7F0",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FFFFFF 0%, #EFE8D8 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#0F2646",
    brandSubColor: "#1E293B",
    taglineColor: "#A67C2E",
    menuHeadingColor: "#0F2646",
    menuHeadingMode: "script",
    catBg: "#0F2646",
    catText: "#FFFFFF",
    catBorder: "#C59B3B",
    itemColor: "#0F172A",
    goldColor: "#B88A38",
    goldLight: "#E2BF6B",
    leafDark: "#1E3A5F",
    leafMid: "#476A8A",
    leafGold: "#C59B3B",
    ribbonColor: "#0F2646",
    ribbonInnerColor: "#C59B3B",
  },
  {
    id: "blush-rose-ribbon",
    name: "Blush Rose Ribbon",
    subtitleTag: "Wine Swoop & Blush",
    template: "ribbon",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#831843",
    swatchSecondary: "#FFF2F5",
    cardBg: "#FFF6F8",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FFFDFD 0%, #FCE8EE 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#7A133C",
    brandSubColor: "#4C0519",
    taglineColor: "#A67C2E",
    menuHeadingColor: "#7A133C",
    menuHeadingMode: "spaced",
    catBg: "#831843",
    catText: "#FFF9FB",
    catBorder: "#D4AF37",
    itemColor: "#4C0519",
    goldColor: "#B88A38",
    goldLight: "#E5C370",
    leafDark: "#831843",
    leafMid: "#9D174D",
    leafGold: "#E5C370",
    ribbonColor: "#7A133C",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "peacock-teal-velvet",
    name: "Peacock Teal Velvet",
    subtitleTag: "Teal & Gold",
    template: "velvet",
    isDark: true,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#0D4442",
    swatchSecondary: "#E7BE6A",
    cardBg: "#0A3836",
    cardBgGradient: "radial-gradient(circle at 50% 35%, #125956 0%, #0A3836 60%, #052221 100%)",
    frameColor: "#DFB864",
    brandTitleColor: "#FFFFFF",
    brandSubColor: "#CCFBF1",
    taglineColor: "#E7BE6A",
    menuHeadingColor: "#E7BE6A",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#EAD087",
    catBorder: "#DFB864",
    itemColor: "#F0FDFA",
    goldColor: "#DFB864",
    goldLight: "#F5DC93",
    leafDark: "#0A3836",
    leafMid: "#125956",
    leafGold: "#DFB864",
    ribbonColor: "#0A3836",
    ribbonInnerColor: "#DFB864",
  },
  {
    id: "saffron-botanical-cream",
    name: "Saffron Heritage",
    subtitleTag: "Festive Leaves",
    template: "botanical",
    isDark: false,
    showFrameBorder: true,
    showSubBrandBanner: true,
    swatchPrimary: "#8C2D04",
    swatchSecondary: "#FFF8EB",
    cardBg: "#FDF6E7",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FFFDF8 0%, #F7E8CA 100%)",
    frameColor: "#B88A38",
    brandTitleColor: "#9A3412",
    brandSubColor: "#431407",
    taglineColor: "#B45309",
    menuHeadingColor: "#7C2D12",
    menuHeadingMode: "script",
    catBg: "#7C2D12",
    catText: "#FFFBEB",
    catBorder: "#D97706",
    itemColor: "#3B1306",
    goldColor: "#B88A38",
    goldLight: "#E2BF6B",
    leafDark: "#6B4423",
    leafMid: "#8D6E3F",
    leafGold: "#C59B3B",
    ribbonColor: "#7C2D12",
    ribbonInnerColor: "#D97706",
  },
  {
    id: "lavender-hydrangea",
    name: "Lavender Hydrangea",
    subtitleTag: "Lilac Floral & White",
    template: "hydrangea",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    useSansItems: true,
    swatchPrimary: "#4C1D95",
    swatchSecondary: "#EDE9FE",
    cardBg: "#FFFFFF",
    cardBgGradient: "linear-gradient(180deg, #FFFFFF 0%, #FAF7FF 100%)",
    frameColor: "#A78BFA",
    brandTitleColor: "#4C1D95",
    brandSubColor: "#6D28D9",
    taglineColor: "#7C3AED",
    menuHeadingColor: "#4C1D95",
    menuHeadingMode: "script",
    catBg: "transparent",
    catText: "#4C1D95",
    catBorder: "#C4B5FD",
    itemColor: "#1E1B4B",
    goldColor: "#7C3AED",
    goldLight: "#C4B5FD",
    leafDark: "#5F7F68",
    leafMid: "#8AB093",
    leafGold: "#A78BFA",
    ribbonColor: "#4C1D95",
    ribbonInnerColor: "#DDD6FE",
  },
  {
    id: "champagne-bow-frame",
    name: "Champagne Bow Frame",
    subtitleTag: "Gold Scallop & Bow",
    template: "bow-frame",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    swatchPrimary: "#8A6B2D",
    swatchSecondary: "#FCF9F2",
    cardBg: "#FCF9F2",
    cardBgGradient: "linear-gradient(180deg, #FFFDF9 0%, #F7F0E1 100%)",
    frameColor: "#A67C2E",
    brandTitleColor: "#78571C",
    brandSubColor: "#78571C",
    taglineColor: "#8A6B2D",
    menuHeadingColor: "#78571C",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#78571C",
    catBorder: "#C5A059",
    itemColor: "#4A3614",
    goldColor: "#A67C2E",
    goldLight: "#C5A059",
    leafDark: "#8A6B2D",
    leafMid: "#A67C2E",
    leafGold: "#D4AF37",
    ribbonColor: "#8A6B2D",
    ribbonInnerColor: "#FFFFFF",
  },
  {
    id: "mint-botanical-cream",
    name: "Mint Garden Cream",
    subtitleTag: "Mint Wash & Roses",
    template: "sage-blush",
    isDark: false,
    showFrameBorder: false,
    showSubBrandBanner: false,
    showSocialFooterDefault: true,
    useSansItems: true,
    swatchPrimary: "#065F46",
    swatchSecondary: "#F0FDF4",
    cardBg: "#F4FBF7",
    cardBgGradient: "radial-gradient(circle at 50% 45%, #FFFFFF 0%, #E7F6EC 100%)",
    frameColor: "#34D399",
    brandTitleColor: "#064E3B",
    brandSubColor: "#047857",
    taglineColor: "#065F46",
    menuHeadingColor: "#064E3B",
    menuHeadingMode: "none",
    catBg: "transparent",
    catText: "#047857",
    catBorder: "#A7F3D0",
    itemColor: "#111827",
    goldColor: "#064E3B",
    goldLight: "#10B981",
    leafDark: "#15803D",
    leafMid: "#059669",
    leafGold: "#D1FAE5",
    ribbonColor: "#064E3B",
    ribbonInnerColor: "#34D399",
  },
];

export const SAMPLE_PASTED_MENU = `Welcome Drinks:
Watermelon
Cocktail
Pineapple
Fresh grape

Main Course:
Kuttan Biriyani
Chicken Fried Pulav
Chicken Broast
Arabic salad
Raita
Pickle

Dessert:
Thattukada
Popcorn
Cottan candy
Luqimath
Ghee pak`;

// ============================================================
// SMART COPY-PASTE MENU PARSER
// ============================================================

function stripMarkdownWrapper(line: string): { text: string; wasBoldWrapped: boolean } {
  const trimmed = line.trim();
  const starMatch = trimmed.match(/^\*{1,2}([^*]+?)\*{1,2}:?$/);
  if (starMatch) {
    return { text: starMatch[1].trim(), wasBoldWrapped: true };
  }
  const underMatch = trimmed.match(/^_{1,2}([^_]+?)_{1,2}:?$/);
  if (underMatch) {
    return { text: underMatch[1].trim(), wasBoldWrapped: true };
  }
  return { text: trimmed, wasBoldWrapped: false };
}

function cleanItemText(raw: string): string {
  return raw
    .replace(/^[\s•·▪▫◦‣⁃●○◆◇✦✧★☆✓✔☑➤➢➣👉🍽️🍛🥗🍹🍨🍰]+/, "")
    .replace(/^\d+[\.\)]\s*/, "")
    .replace(/^[-–—*+]\s+/, "")
    .replace(/^\*{1,2}(.+?)\*{1,2}$/, "$1")
    .trim();
}

function isLikelyCategoryHeader(rawLine: string, cleanLine: string, wasBoldWrapped: boolean): boolean {
  if (!cleanLine || cleanLine.length > 52) return false;
  const t = rawLine.trim();
  if (/^#{1,4}\s+/.test(t)) return true;
  if (/^\[.+\]$/.test(t)) return true;
  if (/^={2,}|^-{3,}/.test(t)) return false;
  if (t.endsWith(":") && !t.includes(" - ")) return true;
  if (wasBoldWrapped && !/^\d+[\.\)]/.test(t)) return true;

  const letters = cleanLine.replace(/[^a-zA-Z]/g, "");
  if (letters.length >= 3 && letters === letters.toUpperCase() && !/\d+\s*(kg|g|ml|l|pcs)/i.test(cleanLine)) {
    return true;
  }

  return false;
}

export function parseMenuText(rawText: string): ParsedMenuSection[] {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[-=_*~]{3,}$/.test(l));

  if (lines.length === 0) return [];

  const sections: ParsedMenuSection[] = [];
  let currentSection: ParsedMenuSection | null = null;

  const ensureSection = (title: string) => {
    const cleanTitle = title.replace(/^#{1,4}\s*/, "").replace(/^\[|\]$/g, "").replace(/:+$/, "").trim();
    const sec: ParsedMenuSection = {
      id: `sec_${sections.length + 1}`,
      title: cleanTitle || "Special Menu",
      items: [],
    };
    sections.push(sec);
    currentSection = sec;
    return sec;
  };

  for (const line of lines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx > 1 && colonIdx < 36) {
      const leftRaw = line.slice(0, colonIdx).trim();
      const rightRaw = line.slice(colonIdx + 1).trim();
      const { text: leftClean } = stripMarkdownWrapper(leftRaw);
      if (rightRaw.length > 0 && !/^https?$/i.test(leftClean) && !/^\d{1,2}$/.test(leftClean)) {
        const sec = ensureSection(leftClean);
        const parts = rightRaw
          .split(/[,;|]+/)
          .map((p) => cleanItemText(p))
          .filter(Boolean);
        sec.items.push(...parts);
        continue;
      }
    }

    const { text: unwrapped, wasBoldWrapped } = stripMarkdownWrapper(line);
    const cleaned = cleanItemText(unwrapped);

    if (isLikelyCategoryHeader(line, cleaned, wasBoldWrapped)) {
      ensureSection(cleaned);
      continue;
    }

    if (!currentSection) {
      ensureSection("Special Menu");
    }

    const commaParts = unwrapped.split(/[,;|]+/).map((p) => cleanItemText(p)).filter(Boolean);
    if (commaParts.length >= 2 && !unwrapped.includes("(")) {
      currentSection!.items.push(...commaParts);
    } else if (cleaned) {
      currentSection!.items.push(cleaned);
    }
  }

  return sections.filter((s) => s.items.length > 0);
}

export function buildPagesFromRawText(
  rawText: string,
  splitMode: PageSplitMode
): MenuCardPageItem[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const parsedAll = parseMenuText(normalized);
  if (parsedAll.length === 0) return [];

  if (splitMode === "groups") {
    const blocks = normalized
      .split(/\n\s*\n+/)
      .map((b) => b.trim())
      .filter(Boolean);

    return blocks.map((block, idx) => {
      const lines = block
        .split("\n")
        .map((l) => cleanItemText(l))
        .filter(Boolean);
      const parsedBlock = parseMenuText(block);
      const hasExplicitCategories =
        parsedBlock.length > 1 ||
        (parsedBlock.length === 1 && parsedBlock[0].title !== "Special Menu");

      if (hasExplicitCategories) {
        return {
          id: `page_${idx + 1}`,
          label: parsedBlock.map((s) => s.title).slice(0, 2).join(" & ") || `Menu Page ${idx + 1}`,
          text: block,
          isCounter: false,
          counterLines: [],
        };
      }

      const firstLine = lines[0] || `Counter ${idx + 1}`;
      return {
        id: `page_${idx + 1}`,
        label: lines.length === 1 ? firstLine : `${firstLine} (+${lines.length - 1})`,
        text: lines.join("\n"),
        isCounter: true,
        counterLines: lines,
      };
    });
  }

  const pages: MenuCardPageItem[] = [];

  if (splitMode === "full-plus-items") {
    pages.push({
      id: "page_full_1",
      label: "Full Menu",
      text: normalized,
      isCounter: false,
      counterLines: [],
    });
  }

  let itemCounter = 1;
  for (const sec of parsedAll) {
    for (const item of sec.items) {
      const cleanDish = item.trim();
      if (!cleanDish) continue;
      pages.push({
        id: `page_item_${itemCounter++}`,
        label: cleanDish,
        text: cleanDish,
        isCounter: true,
        counterLines: [cleanDish],
      });
    }
  }

  return pages;
}

// ============================================================
// LUXURY INVITATION VECTOR ARTWORK (MATCHING REFERENCE CARDS)
// ============================================================

export function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/**
 * Converts the active event's Voice Quotation items into formatted Menu Card sections
 * so users can generate luxury Buffet & Counter Menu Cards in 1 tap.
 */
export function quotationToMenuCardText(
  quotation: QuotationData,
  includeSettings = false
): string {
  const validItems = quotation.items.filter((i) => i.name.trim().length > 0);
  if (validItems.length === 0) return '';

  const groups = new Map<string, string[]>();
  for (const item of validItems) {
    const cat = item.category || classifyMenuCategory(item.name);
    if (!includeSettings && cat === 'settings_others') continue;
    const meta = PACKAGE_CATEGORIES.find((c) => c.id === cat);
    const label = meta ? meta.labelEn : 'MAIN COURSE';
    const arr = groups.get(label) || [];
    const displayLine = item.detail?.trim()
      ? `${item.name.trim()} (${item.detail.trim()})`
      : item.name.trim();
    arr.push(displayLine);
    groups.set(label, arr);
  }

  const linesOut: string[] = [];
  for (const meta of PACKAGE_CATEGORIES) {
    const items = groups.get(meta.labelEn);
    if (!items || items.length === 0) continue;
    const prettyHeading = meta.labelEn
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase());
    linesOut.push(`${prettyHeading}:`);
    for (const it of items) linesOut.push(`- ${it}`);
    linesOut.push('');
  }
  return linesOut.join('\n').trim();
}
