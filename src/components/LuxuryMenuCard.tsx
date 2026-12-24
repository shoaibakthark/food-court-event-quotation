import React, { useEffect, useRef, useState } from 'react';
import type { MenuCardTheme, ParsedMenuSection } from '../lib/menuCardThemes';
import { MENU_FONT_PRESETS, type MenuFontPreset } from '../lib/menuCardFonts';
function ChefHatEmblem({
  color: _color,
  accent: _accent,
  src = "/chef-hat-logo.png",
}: {
  color: string;
  accent: string;
  src?: string;
}) {
  return (
    <img
      src={src}
      alt="Food Court Official Logo"
      style={{
        height: "56px",
        width: "auto",
        objectFit: "contain",
        display: "block",
        margin: "0 auto",
      }}
    />
  );
}

function BotanicalCornerBranch({
  leafDark,
  leafMid,
  leafGold,
  flip = false,
}: {
  leafDark: string;
  leafMid: string;
  leafGold: string;
  flip?: boolean;
}) {
  return (
    <svg
      width="175"
      height="175"
      viewBox="0 0 180 180"
      fill="none"
      style={{
        transform: flip ? "rotate(180deg)" : "none",
        display: "block",
        pointerEvents: "none",
      }}
    >
      {/* Main curved stems */}
      <path d="M-4 148C22 108 42 74 72 34" stroke={leafGold} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 126C26 90 48 64 96 22" stroke={leafDark} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
      <path d="M22 114C14 82 14 52 24 14" stroke={leafMid} strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />

      {/* Botanical leaves */}
      <path d="M18 118C2 104 2 84 16 74C24 88 26 104 18 118Z" fill={leafDark} opacity="0.92" />
      <path d="M26 98C12 78 18 54 34 44C38 64 36 82 26 98Z" fill={leafMid} opacity="0.9" />
      <path d="M40 78C36 56 46 34 68 24C64 46 54 64 40 78Z" fill={leafDark} opacity="0.9" />
      <path d="M56 54C56 32 70 14 94 10C86 30 74 44 56 54Z" fill={leafGold} opacity="0.88" />
      <path d="M20 74C4 56 6 32 22 16C28 36 28 56 20 74Z" fill={leafMid} opacity="0.85" />
      <path d="M48 92C68 82 90 84 108 94C88 102 66 102 48 92Z" fill={leafDark} opacity="0.88" />
      <path d="M32 116C52 104 74 106 90 116C72 124 50 124 32 116Z" fill={leafMid} opacity="0.86" />
      <path d="M62 66C84 56 106 58 124 68C102 78 80 78 62 66Z" fill={leafGold} opacity="0.82" />
      <path d="M74 36C96 24 120 22 140 28C120 40 96 44 74 36Z" fill={leafDark} opacity="0.88" />
      <path d="M2 140C16 122 36 120 50 130C34 140 16 144 2 140Z" fill={leafGold} opacity="0.85" />

      {/* Leaf veins */}
      <path d="M42 76C50 56 60 38 68 24" stroke={leafGold} strokeWidth="0.9" opacity="0.65" />
      <path d="M49 92C69 89 89 90 106 94" stroke={leafGold} strokeWidth="0.9" opacity="0.65" />
      <path d="M74 36C96 32 118 29 138 28" stroke={leafGold} strokeWidth="0.9" opacity="0.65" />
    </svg>
  );
}

function CornerRibbonSwoop({
  ribbonColor,
  goldColor,
  flip = false,
}: {
  ribbonColor: string;
  goldColor: string;
  flip?: boolean;
}) {
  return (
    <svg
      width="200"
      height="145"
      viewBox="0 0 210 150"
      fill="none"
      style={{
        transform: flip ? "rotate(180deg)" : "none",
        display: "block",
        pointerEvents: "none",
      }}
    >
      {/* Sweeping curved ribbon */}
      <path d="M0 0H188C126 14 78 54 0 132V0Z" fill={ribbonColor} />
      <path d="M188 0C126 14 78 54 0 132" stroke={goldColor} strokeWidth="3.2" />
      <path d="M168 0C114 14 68 50 0 116" stroke={goldColor} strokeWidth="1.2" opacity="0.8" />
      {/* Gold botanical line art inside ribbon */}
      <path d="M14 82C30 56 48 34 72 16" stroke={goldColor} strokeWidth="1.2" opacity="0.85" />
      <path d="M26 64C18 46 22 28 34 18C38 34 36 50 26 64Z" stroke={goldColor} strokeWidth="1.1" opacity="0.85" />
      <path d="M44 46C42 28 52 14 68 10C64 26 56 38 44 46Z" stroke={goldColor} strokeWidth="1.1" opacity="0.85" />
      <path d="M36 54C52 48 68 48 80 56C64 62 48 60 36 54Z" stroke={goldColor} strokeWidth="1.1" opacity="0.85" />
    </svg>
  );
}

function TaperingGoldDivider({
  goldColor,
  withDiamond = true,
  width = 360,
}: {
  goldColor: string;
  withDiamond?: boolean;
  width?: number;
}) {
  const uid = React.useId().replace(/:/g, "");
  const gradId = `gdiv-${uid}`;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        maxWidth: `${width}px`,
        margin: "8px auto",
      }}
    >
      <svg width="100%" height="14" viewBox="0 0 360 14" fill="none" style={{ width: "100%", maxWidth: `${width}px`, display: "block" }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={goldColor} stopOpacity="0" />
            <stop offset="30%" stopColor={goldColor} stopOpacity="0.95" />
            <stop offset="50%" stopColor={goldColor} stopOpacity="1" />
            <stop offset="70%" stopColor={goldColor} stopOpacity="0.95" />
            <stop offset="100%" stopColor={goldColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="8" y1="7" x2="165" y2="7" stroke={`url(#${gradId})`} strokeWidth="1.4" />
        <line x1="195" y1="7" x2="352" y2="7" stroke={`url(#${gradId})`} strokeWidth="1.4" />
        {withDiamond ? (
          <path d="M180 2L186 7L180 12L174 7Z" fill={goldColor} />
        ) : (
          <line x1="165" y1="7" x2="195" y2="7" stroke={goldColor} strokeWidth="1.4" />
        )}
      </svg>
    </div>
  );
}

function BottomFiligreeScroll({ goldColor }: { goldColor: string }) {
  return (
    <svg width="100%" height="26" viewBox="0 0 320 26" fill="none" style={{ display: "block", margin: "12px auto 2px", width: "100%", maxWidth: "320px" }}>
      <line x1="10" y1="13" x2="112" y2="13" stroke={goldColor} strokeWidth="1.3" opacity="0.85" />
      <line x1="208" y1="13" x2="310" y2="13" stroke={goldColor} strokeWidth="1.3" opacity="0.85" />
      <circle cx="118" cy="13" r="2" fill={goldColor} />
      <circle cx="202" cy="13" r="2" fill={goldColor} />
      <path d="M126 13C134 6 146 6 150 13C146 19 136 19 134 14" stroke={goldColor} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M194 13C186 6 174 6 170 13C174 19 184 19 186 14" stroke={goldColor} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M160 4L165 13L160 22L155 13Z" fill={goldColor} />
      <path d="M150 13C154 9 158 9 160 13C162 9 166 9 170 13" stroke={goldColor} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ScriptMenuHeading({
  color,
  goldColor,
  showUnderline = true,
  fontFamily = '"Brush Script MT", "Segoe Script", "Snell Roundhand", "Apple Chancery", Georgia, cursive',
  fontSizePx = 52,
}: {
  color: string;
  goldColor: string;
  showUnderline?: boolean;
  fontFamily?: string;
  fontSizePx?: number;
}) {
  return (
    <div style={{ textAlign: "center", margin: "4px 0 8px" }}>
      <div
        style={{
          fontFamily,
          fontSize: `${Math.round(fontSizePx * 10) / 10}px`,
          fontWeight: 600,
          fontStyle: "italic",
          lineHeight: 0.98,
          color,
          letterSpacing: "0.5px",
        }}
      >
        Menu
      </div>
      {showUnderline && (
        <svg width="175" height="12" viewBox="0 0 180 12" fill="none" style={{ display: "block", margin: "0 auto" }}>
          <path d="M16 9C66 2 126 2 168 8" stroke={goldColor} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

// ============================================================
// NEW FLORAL / WATERCOLOR / BOW ARTWORK (MATCHING 5 NEW REFS)
// ============================================================

function HydrangeaBackdrop({
  leafDark,
  leafMid,
  petalTint,
  splashTint,
}: {
  leafDark: string;
  leafMid: string;
  petalTint?: string;
  splashTint?: string;
}) {
  const isLavender = petalTint === "#A78BFA";
  const petalColors = isLavender
    ? ["#C4B5FD", "#DDD6FE", "#A78BFA", "#EDE9FE", "#B794F4"]
    : ["#9CC2E6", "#B7D6F2", "#7AA6D6", "#D2E6F8", "#8AB5E0"];
  const splash = splashTint || "#BFD8EE";
  const dot = isLavender ? "#8B5CF6" : "#7CA6D4";
  const cluster = (cx: number, cy: number, flipX = false, flipY = false) => {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const pts = [
      [28, 24, 11], [54, 18, 12], [80, 26, 10], [34, 48, 12],
      [62, 46, 13], [88, 52, 10], [22, 74, 11], [52, 72, 11], [108, 20, 9],
    ];
    return (
      <g transform={`translate(${cx}, ${cy}) scale(${sx}, ${sy})`}>
        {/* Soft sage leaves behind petals */}
        <path d="M62 72C94 58 124 64 146 82C116 90 86 88 62 72Z" fill={leafMid} opacity="0.72" />
        <path d="M40 88C54 114 54 142 42 164C26 138 24 112 40 88Z" fill={leafDark} opacity="0.65" />
        <path d="M96 34C122 14 148 12 168 24C144 40 120 44 96 34Z" fill={leafDark} opacity="0.6" />
        {pts.map(([x, y, r], i) => (
          <g key={i} transform={`translate(${x}, ${y})`}>
            <circle cx={-r * 0.45} cy="0" r={r * 0.56} fill={petalColors[i % petalColors.length]} opacity="0.92" />
            <circle cx={r * 0.45} cy="0" r={r * 0.56} fill={petalColors[(i + 1) % petalColors.length]} opacity="0.9" />
            <circle cx="0" cy={-r * 0.45} r={r * 0.56} fill={petalColors[(i + 2) % petalColors.length]} opacity="0.92" />
            <circle cx="0" cy={r * 0.45} r={r * 0.56} fill={petalColors[(i + 3) % petalColors.length]} opacity="0.88" />
            <circle cx="0" cy="0" r="2.1" fill="#F8FAFC" />
          </g>
        ))}
      </g>
    );
  };

  return (
    <svg
      width="560"
      height="780"
      viewBox="0 0 560 780"
      fill="none"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
    >
      {/* Soft watercolor splashes on left & right */}
      <ellipse cx="32" cy="300" rx="88" ry="130" fill={splash} opacity="0.34" />
      <ellipse cx="528" cy="465" rx="92" ry="135" fill={splash} opacity="0.34" />
      <circle cx="52" cy="240" r="3" fill={dot} opacity="0.45" />
      <circle cx="76" cy="320" r="2.2" fill={dot} opacity="0.4" />
      <circle cx="494" cy="420" r="3" fill={dot} opacity="0.45" />
      <circle cx="478" cy="510" r="2.2" fill={dot} opacity="0.4" />
      {cluster(-6, -8)}
      {cluster(566, -8, true, false)}
      {cluster(-6, 788, false, true)}
      {cluster(566, 788, true, true)}
    </svg>
  );
}

function SkyFloralBackdrop({
  leafDark,
  leafMid,
}: {
  leafDark: string;
  leafMid: string;
}) {
  const blossom = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x}, ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-9"
          rx="5.5"
          ry="7.5"
          fill="#A9CCF0"
          stroke="#7FAEDB"
          strokeWidth="0.6"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="3.2" fill="#F2D06B" />
    </g>
  );

  return (
    <svg
      width="560"
      height="780"
      viewBox="0 0 560 780"
      fill="none"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
    >
      {/* Misty sky watercolor clouds */}
      <ellipse cx="70" cy="55" rx="140" ry="95" fill="#BCD7EB" opacity="0.55" />
      <ellipse cx="485" cy="85" rx="125" ry="95" fill="#C7DFF2" opacity="0.55" />
      <ellipse cx="60" cy="690" rx="125" ry="120" fill="#BBD6EA" opacity="0.58" />
      <ellipse cx="495" cy="705" rx="135" ry="110" fill="#B5D1E8" opacity="0.6" />
      {/* Top-right forget-me-not branch */}
      <path d="M565 42C510 56 462 78 415 110" stroke={leafDark} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M475 74C458 92 444 106 432 124" stroke={leafMid} strokeWidth="1.3" strokeLinecap="round" />
      {blossom(475, 22, 1.05)}
      {blossom(446, 56, 0.95)}
      {blossom(510, 56, 1.0)}
      {blossom(412, 88, 0.95)}
      {blossom(452, 92, 0.9)}
      {blossom(486, 102, 0.95)}
      {/* Bottom-left forget-me-not branch */}
      <path d="M-5 660C28 598 48 548 64 490" stroke={leafDark} strokeWidth="1.8" strokeLinecap="round" />
      {blossom(58, 492, 0.95)}
      {blossom(32, 535, 1.0)}
      {blossom(88, 534, 0.9)}
      {blossom(54, 578, 1.05)}
      {blossom(20, 608, 0.9)}
      {blossom(82, 604, 0.92)}
    </svg>
  );
}

function MauveFloralBackdrop({
  leafDark,
  leafMid,
  leafGold,
}: {
  leafDark: string;
  leafMid: string;
  leafGold: string;
}) {
  const daisy = (x: number, y: number, scale = 1) => (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {Array.from({ length: 14 }).map((_, i) => (
        <ellipse
          key={i}
          cx="0"
          cy="-26"
          rx="6.5"
          ry="21"
          fill="#DEC2AE"
          stroke="#9E7358"
          strokeWidth="0.8"
          opacity="0.92"
          transform={`rotate(${i * (360 / 14)})`}
        />
      ))}
      <circle cx="0" cy="0" r="10" fill="#5A2F23" />
    </g>
  );

  const goldSprig = (x: number, y: number, rot = 0) => (
    <g transform={`translate(${x}, ${y}) rotate(${rot})`}>
      <path d="M0 0C16 26 28 52 36 82" stroke={leafGold} strokeWidth="1.6" />
      {[12, 28, 44, 60].map((d, idx) => (
        <g key={idx}>
          <ellipse cx={d * 0.42 - 8} cy={d} rx="5" ry="12" fill={leafGold} opacity="0.88" transform={`rotate(-35 ${d * 0.42 - 8} ${d})`} />
          <ellipse cx={d * 0.42 + 10} cy={d + 4} rx="5" ry="12" fill={leafGold} opacity="0.85" transform={`rotate(35 ${d * 0.42 + 10} ${d + 4})`} />
        </g>
      ))}
    </g>
  );

  return (
    <svg
      width="560"
      height="780"
      viewBox="0 0 560 780"
      fill="none"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
    >
      {/* Top-left & bottom-right pressed daisies */}
      {daisy(64, 42, 1.15)}
      {daisy(154, 24, 0.92)}
      {daisy(18, 128, 0.9)}
      {goldSprig(205, 16, -24)}
      {goldSprig(16, 178, -5)}

      {daisy(496, 738, 1.15)}
      {daisy(406, 756, 0.92)}
      {daisy(542, 652, 0.9)}
      {goldSprig(355, 764, 156)}
      {goldSprig(544, 602, 175)}

      {/* Burnt sienna sprigs top-right & bottom-left */}
      <path d="M460 22C488 64 514 106 544 164" stroke={leafDark} strokeWidth="1.6" />
      <ellipse cx="478" cy="48" rx="4.5" ry="11" fill={leafDark} transform="rotate(-40 478 48)" opacity="0.85" />
      <ellipse cx="500" cy="78" rx="4.5" ry="11" fill={leafMid} transform="rotate(30 500 78)" opacity="0.85" />
      <ellipse cx="520" cy="112" rx="4.5" ry="11" fill={leafDark} transform="rotate(-35 520 112)" opacity="0.85" />

      <path d="M100 758C72 716 46 674 16 616" stroke={leafDark} strokeWidth="1.6" />
      <ellipse cx="82" cy="732" rx="4.5" ry="11" fill={leafDark} transform="rotate(140 82 732)" opacity="0.85" />
      <ellipse cx="60" cy="702" rx="4.5" ry="11" fill={leafMid} transform="rotate(-150 60 702)" opacity="0.85" />
      <ellipse cx="40" cy="668" rx="4.5" ry="11" fill={leafDark} transform="rotate(145 40 668)" opacity="0.85" />
    </svg>
  );
}

function SageBlushFloralBackdrop({
  leafDark,
  leafMid,
}: {
  leafDark: string;
  leafMid: string;
}) {
  const rose = (cx: number, cy: number, r = 34) => (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle cx="0" cy="0" r={r} fill="#EFE2DF" opacity="0.92" />
      <circle cx="-6" cy="-4" r={r * 0.72} fill="#FAF5F3" opacity="0.92" />
      <circle cx="6" cy="5" r={r * 0.56} fill="#E4D0CD" opacity="0.88" />
      <circle cx="0" cy="0" r={r * 0.34} fill="#D5B9B5" opacity="0.85" />
    </g>
  );

  return (
    <svg
      width="560"
      height="780"
      viewBox="0 0 560 780"
      fill="none"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
    >
      {/* Top-left blush roses & sage leaves */}
      <path d="M12 104C6 138 10 172 22 204" stroke={leafDark} strokeWidth="1.5" />
      <ellipse cx="26" cy="148" rx="6" ry="16" fill={leafDark} opacity="0.82" transform="rotate(24 26 148)" />
      <ellipse cx="64" cy="134" rx="6" ry="16" fill={leafDark} opacity="0.8" transform="rotate(42 64 134)" />
      <ellipse cx="146" cy="46" rx="7" ry="18" fill={leafDark} opacity="0.82" transform="rotate(55 146 46)" />
      {rose(46, 48, 38)}
      {rose(112, 34, 30)}
      {rose(82, 82, 26)}

      {/* Top-right copper/rust foliage */}
      <path d="M554 14C502 58 460 112 426 168" stroke={leafMid} strokeWidth="1.7" />
      <ellipse cx="478" cy="54" rx="8" ry="26" fill={leafMid} opacity="0.84" transform="rotate(64 478 54)" />
      <ellipse cx="446" cy="96" rx="8" ry="24" fill={leafMid} opacity="0.78" transform="rotate(50 446 96)" />
      <ellipse cx="496" cy="126" rx="8" ry="24" fill={leafMid} opacity="0.82" transform="rotate(115 496 126)" />
      <ellipse cx="526" cy="82" rx="7" ry="22" fill={leafMid} opacity="0.78" transform="rotate(140 526 82)" />

      {/* Bottom-left olive leaf */}
      <path d="M4 585C28 634 46 682 54 736" stroke="#7E8E5A" strokeWidth="1.5" />
      <ellipse cx="24" cy="640" rx="8" ry="24" fill="#8B9B65" opacity="0.78" transform="rotate(-18 24 640)" />
      <ellipse cx="48" cy="690" rx="8" ry="24" fill="#7B8B56" opacity="0.78" transform="rotate(24 48 690)" />

      {/* Bottom-right blush roses & sage leaves */}
      <ellipse cx="418" cy="726" rx="7" ry="18" fill={leafDark} opacity="0.82" transform="rotate(-55 418 726)" />
      <ellipse cx="454" cy="662" rx="6" ry="16" fill={leafDark} opacity="0.82" transform="rotate(-38 454 662)" />
      {rose(514, 728, 38)}
      {rose(452, 742, 28)}
      {rose(486, 684, 24)}
    </svg>
  );
}

function CoquetteBowBackdrop({ strokeColor }: { strokeColor: string }) {
  return (
    <svg
      width="560"
      height="780"
      viewBox="0 0 560 780"
      fill="none"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 2 }}
    >
      {/* Hand-drawn scalloped outer & inner double frame */}
      <path
        d="M 80 42 H 480 C 484 72 504 88 530 92 V 688 C 504 692 484 708 480 738 H 80 C 76 708 56 692 30 688 V 92 C 56 88 76 72 80 42 Z"
        stroke={strokeColor}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M 88 52 H 472 C 478 80 496 96 520 100 V 680 C 496 684 478 700 472 728 H 88 C 82 700 64 684 40 680 V 100 C 64 96 82 80 88 52 Z"
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Top Center Ribbon Bow (wide, graceful tails kept strictly above the logo) */}
      <g transform="translate(280, 42)">
        {/* Left & right loops */}
        <path d="M-8 -4C-42 -26 -82 -24 -82 -4C-82 14 -44 10 -8 2Z" fill="#FAF8F8" stroke={strokeColor} strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M8 -4C42 -26 82 -24 82 -4C82 14 44 10 8 2Z" fill="#FAF8F8" stroke={strokeColor} strokeWidth="2.8" strokeLinejoin="round" />
        {/* Graceful wide-flared short trailing ribbons strictly above y=94 */}
        <path d="M-7 4C-38 14 -72 28 -102 42L-86 44L-84 52C-54 38 -28 22 -4 8" fill="#FAF8F8" stroke={strokeColor} strokeWidth="2.3" strokeLinejoin="round" />
        <path d="M7 4C38 14 72 28 102 42L86 44L84 52C54 38 28 22 4 8" fill="#FAF8F8" stroke={strokeColor} strokeWidth="2.3" strokeLinejoin="round" />
        {/* Center knot */}
        <rect x="-11" y="-11" width="22" height="20" rx="7" fill="#FAF8F8" stroke={strokeColor} strokeWidth="2.8" />
      </g>
    </svg>
  );
}

function InstaQrBadge({ color, src = "/insta-qr.png" }: { color: string; src?: string }) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        padding: "3px",
        borderRadius: "6px",
        border: `1px solid ${color}`,
        flexShrink: 0,
        boxShadow: "0 2px 6px rgba(0, 0, 0, 0.08)",
      }}
    >
      <img
        src={src}
        alt="Instagram QR Scanner"
        style={{
          width: "56px",
          height: "56px",
          objectFit: "contain",
          display: "block",
        }}
      />
    </div>
  );
}

// ============================================================
// REFERENCE-ACCURATE INVITATION MENU CARD COMPONENT
// ============================================================

export function LuxuryMenuCard({
  theme,
  brandName,
  brandSub,
  tagline,
  menuLabel,
  eventMeta,
  contactPhone,
  instaHandle,
  contactEmail,
  showSocialFooter,
  sections,
  isCounterCard = false,
  counterLines = [],
  columnsMode,
  itemStyle,
  showChefHat,
  isFullExport = false,
  exportNodeId,
  logoSrc,
  qrSrc,
  fontPreset,
  itemFontScale = 1,
  headingFontScale = 1,
}: {
  theme: MenuCardTheme;
  brandName: string;
  brandSub: string;
  tagline: string;
  menuLabel: string;
  eventMeta: string;
  contactPhone: string;
  instaHandle: string;
  contactEmail: string;
  showSocialFooter: boolean;
  sections: ParsedMenuSection[];
  isCounterCard?: boolean;
  counterLines?: string[];
  columnsMode: "auto" | "1" | "2";
  itemStyle: "clean" | "bullet" | "number";
  showChefHat: boolean;
  isFullExport?: boolean;
  exportNodeId?: string;
  logoSrc?: string;
  qrSrc?: string;
  fontPreset?: MenuFontPreset;
  itemFontScale?: number;
  headingFontScale?: number;
}) {
  const activeFont = fontPreset || MENU_FONT_PRESETS[0];
  const scalePx = (base: number, factor: number) => `${Math.round(base * factor * 10) / 10}px`;
  const totalItems = sections.reduce((acc, s) => acc + s.items.length, 0);
  const isCompact = totalItems > 14 || sections.length > 4;
  const useTwoColumns = columnsMode === "2" || (columnsMode === "auto" && totalItems > 22);

  const baseItemSize = theme.template === "hydrangea" ? 16 : isCompact ? 15.5 : 17;
  const itemFontSize = scalePx(baseItemSize, itemFontScale);
  const itemLineHeight = isCompact ? 1.5 : 1.65;

  const isMinimalHeaderStyle =
    theme.template === "hydrangea" ||
    theme.template === "sky-floral" ||
    theme.template === "mauve-floral" ||
    theme.template === "sage-blush" ||
    theme.template === "bow-frame";

  const showTopBrand = true;
  const showFooterBlock = showSocialFooter;

  // Balance sections into two visually even vertical columns while preserving course order
  const splitColumns = (() => {
    if (!useTwoColumns || sections.length <= 1) return [sections, [] as ParsedMenuSection[]];
    const weight = (s: ParsedMenuSection) => s.items.length + 2.2;
    const totalWeight = sections.reduce((sum, s) => sum + weight(s), 0);
    let running = 0;
    let bestIdx = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < sections.length; i++) {
      running += weight(sections[i - 1]);
      const diff = Math.abs(totalWeight - 2 * running);
      if (diff <= bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return [sections.slice(0, bestIdx), sections.slice(bestIdx)];
  })();

  const renderSection = (sec: ParsedMenuSection, sIdx: number) => (
    <div key={sec.id} style={{ textAlign: "center", width: "100%", minWidth: 0 }}>
      {/* CATEGORY HEADER BY TEMPLATE STYLE */}
      {theme.template === "velvet" && (
        <div style={{ marginBottom: useTwoColumns ? "6px" : "8px", width: "100%" }}>
          {(!useTwoColumns || sIdx > 0) && (
            <TaperingGoldDivider
              goldColor={theme.goldColor}
              withDiamond={true}
              width={useTwoColumns ? 190 : 280}
            />
          )}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: useTwoColumns ? "8px" : "14px",
              marginTop: sIdx > 0 || !useTwoColumns ? "4px" : "0px",
              width: "100%",
            }}
          >
            <span
              style={{
                flex: 1,
                minWidth: "10px",
                maxWidth: useTwoColumns ? "28px" : "70px",
                height: "1.2px",
                background: `linear-gradient(90deg, transparent, ${theme.goldColor})`,
              }}
            />
            <h2
              style={{
                margin: 0,
                fontFamily: activeFont.headingFont,
                fontSize: scalePx(useTwoColumns ? 15.5 : isCompact ? 20 : 23, headingFontScale),
                fontWeight: 600,
                fontStyle: activeFont.isScriptDisplay ? "normal" : "italic",
                color: theme.catText,
                letterSpacing: useTwoColumns ? "0.2px" : "0.3px",
                lineHeight: 1.15,
                whiteSpace: useTwoColumns ? "nowrap" : "normal",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: "100%",
              }}
            >
              {sec.title}
            </h2>
            <span
              style={{
                flex: 1,
                minWidth: "10px",
                maxWidth: useTwoColumns ? "28px" : "70px",
                height: "1.2px",
                background: `linear-gradient(90deg, ${theme.goldColor}, transparent)`,
              }}
            />
          </div>
        </div>
      )}

      {theme.template === "botanical" && (
        <div style={{ marginBottom: useTwoColumns ? "6px" : "8px", width: "100%" }}>
          {sIdx > 0 && (
            <TaperingGoldDivider
              goldColor={theme.goldColor}
              withDiamond={true}
              width={useTwoColumns ? 190 : 330}
            />
          )}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: useTwoColumns ? "6px" : "8px",
              marginTop: sIdx > 0 ? "5px" : "0px",
              width: "100%",
            }}
          >
            <span
              style={{
                flex: 1,
                minWidth: "8px",
                maxWidth: useTwoColumns ? "24px" : "46px",
                height: "1.4px",
                background: `linear-gradient(90deg, transparent, ${theme.goldColor})`,
              }}
            />
            <div
              style={{
                background: theme.catBg,
                color: theme.catText,
                border: `1.5px solid ${theme.catBorder}`,
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.22)",
                borderRadius: useTwoColumns ? "8px" : "10px",
                padding: useTwoColumns ? "4px 12px" : "5px 24px",
                fontFamily: activeFont.headingFont,
                fontSize: scalePx(useTwoColumns ? 13 : isCompact ? 16 : 18, headingFontScale),
                fontWeight: 600,
                letterSpacing: useTwoColumns ? "0.2px" : "0.4px",
                lineHeight: 1.2,
                minWidth: useTwoColumns ? "0px" : "170px",
                maxWidth: "100%",
                whiteSpace: useTwoColumns ? "nowrap" : "normal",
              }}
            >
              {sec.title}
            </div>
            <span
              style={{
                flex: 1,
                minWidth: "8px",
                maxWidth: useTwoColumns ? "24px" : "46px",
                height: "1.4px",
                background: `linear-gradient(90deg, ${theme.goldColor}, transparent)`,
              }}
            />
          </div>
        </div>
      )}

      {theme.template === "ribbon" && (
        <div style={{ marginBottom: useTwoColumns ? "6px" : "8px", width: "100%" }}>
          {sIdx > 0 && (
            <TaperingGoldDivider
              goldColor={theme.goldColor}
              withDiamond={true}
              width={useTwoColumns ? 185 : 310}
            />
          )}
          <div
            style={{
              display: "inline-block",
              marginTop: sIdx > 0 ? "4px" : "0px",
              background: theme.catBg,
              color: theme.catText,
              border: `1.5px solid ${theme.catBorder}`,
              boxShadow: `inset 0 0 0 1.5px ${theme.catBg}, inset 0 0 0 2.5px ${theme.catBorder}`,
              borderRadius: "999px",
              padding: useTwoColumns ? "4px 15px" : "5px 30px",
              fontFamily: activeFont.headingFont,
              fontSize: scalePx(useTwoColumns ? 11.5 : isCompact ? 13.5 : 15, headingFontScale),
              fontWeight: 600,
              letterSpacing: activeFont.isScriptDisplay ? "1px" : useTwoColumns ? "1.1px" : "2px",
              textTransform: activeFont.isScriptDisplay ? "none" : "uppercase",
              lineHeight: 1.2,
              minWidth: useTwoColumns ? "0px" : "200px",
              maxWidth: "100%",
              whiteSpace: useTwoColumns ? "nowrap" : "normal",
            }}
          >
            {sec.title}
          </div>
        </div>
      )}

      {isMinimalHeaderStyle && (
        <div style={{ marginBottom: "6px", marginTop: sIdx > 0 ? "10px" : "0px", width: "100%" }}>
          <h2
            style={{
              margin: 0,
              fontFamily: activeFont.headingFont,
              fontSize: scalePx(useTwoColumns ? 13.5 : isCompact ? 15 : 17, headingFontScale),
              fontWeight: theme.template === "hydrangea" ? 500 : 700,
              letterSpacing: activeFont.isScriptDisplay
                ? "1px"
                : theme.template === "hydrangea"
                ? useTwoColumns
                  ? "2.2px"
                  : "4.5px"
                : useTwoColumns
                ? "1.4px"
                : "2.2px",
              textTransform: activeFont.isScriptDisplay ? "none" : "uppercase",
              color: theme.catText,
              lineHeight: 1.2,
              whiteSpace: useTwoColumns ? "nowrap" : "normal",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {sec.title}
          </h2>
        </div>
      )}

      {/* DISH ITEMS */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: isCompact ? "1.5px" : "2.5px",
          marginBottom: "4px",
          width: "100%",
        }}
      >
        {sec.items.map((item, idx) => (
          <div
            key={`${sec.id}-${idx}`}
            style={{
              fontFamily: activeFont.bodyFont,
              fontSize: useTwoColumns ? scalePx(Math.min(baseItemSize, 14.5), itemFontScale) : itemFontSize,
              lineHeight: useTwoColumns ? 1.46 : itemLineHeight,
              color: theme.itemColor,
              fontWeight: theme.template === "hydrangea" ? 700 : 400,
              letterSpacing: "0.1px",
              maxWidth: "100%",
              overflowWrap: "break-word",
            }}
          >
            {itemStyle === "bullet" && (
              <span style={{ color: theme.goldColor, marginRight: "6px", fontSize: "11px" }}>✦</span>
            )}
            {itemStyle === "number" && (
              <span style={{ color: theme.goldColor, marginRight: "5px", fontWeight: 700, fontSize: "12px" }}>
                {idx + 1}.
              </span>
            )}
            {item}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      id={exportNodeId}
      className="menu-card-surface"
      style={{
        width: "560px",
        minWidth: "560px",
        maxWidth: "560px",
        minHeight: "780px",
        background: theme.cardBgGradient || theme.cardBg,
        color: theme.itemColor,
        borderRadius: isFullExport ? "0px" : "10px",
        boxShadow: isFullExport ? "none" : "0 20px 50px rgba(10, 4, 20, 0.42)",
        position: "relative",
        padding:
          theme.template === "bow-frame"
            ? "104px 60px 68px"
            : theme.template === "ribbon"
            ? "42px 44px 38px"
            : theme.template === "sky-floral" || theme.template === "mauve-floral" || theme.template === "sage-blush" || theme.template === "hydrangea"
            ? "38px 46px 36px"
            : "36px 44px 34px",
        boxSizing: "border-box",
        fontFamily: activeFont.bodyFont,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* OUTER GOLD NOTCHED FRAME BORDER */}
      {theme.showFrameBorder && (
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 560 780"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          <path
            d="M 28 14 H 532 A 14 14 0 0 0 546 28 V 752 A 14 14 0 0 0 532 766 H 28 A 14 14 0 0 0 14 752 V 28 A 14 14 0 0 0 28 14 Z"
            fill="none"
            stroke={theme.frameColor}
            strokeWidth="1.6"
            opacity="0.92"
          />
        </svg>
      )}

      {/* TEMPLATE DECORATIONS */}
      {theme.template === "botanical" && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, zIndex: 2, pointerEvents: "none" }}>
            <BotanicalCornerBranch
              leafDark={theme.leafDark}
              leafMid={theme.leafMid}
              leafGold={theme.leafGold}
            />
          </div>
          <div style={{ position: "absolute", bottom: 0, right: 0, zIndex: 2, pointerEvents: "none" }}>
            <BotanicalCornerBranch
              leafDark={theme.leafDark}
              leafMid={theme.leafMid}
              leafGold={theme.leafGold}
              flip
            />
          </div>
        </>
      )}

      {theme.template === "ribbon" && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, zIndex: 2, pointerEvents: "none" }}>
            <CornerRibbonSwoop ribbonColor={theme.ribbonColor} goldColor={theme.ribbonInnerColor} />
          </div>
          <div style={{ position: "absolute", bottom: 0, right: 0, zIndex: 2, pointerEvents: "none" }}>
            <CornerRibbonSwoop ribbonColor={theme.ribbonColor} goldColor={theme.ribbonInnerColor} flip />
          </div>
        </>
      )}

      {theme.template === "hydrangea" && (
        <HydrangeaBackdrop
          leafDark={theme.leafDark}
          leafMid={theme.leafMid}
          petalTint={theme.leafGold}
          splashTint={theme.ribbonInnerColor}
        />
      )}

      {theme.template === "sky-floral" && (
        <SkyFloralBackdrop leafDark={theme.leafDark} leafMid={theme.leafMid} />
      )}

      {theme.template === "mauve-floral" && (
        <MauveFloralBackdrop leafDark={theme.leafDark} leafMid={theme.leafMid} leafGold={theme.leafGold} />
      )}

      {theme.template === "sage-blush" && (
        <SageBlushFloralBackdrop leafDark={theme.leafDark} leafMid={theme.leafMid} />
      )}

      {theme.template === "bow-frame" && (
        <CoquetteBowBackdrop strokeColor={theme.frameColor} />
      )}

      {/* CARD CONTENT */}
      <div style={{ position: "relative", zIndex: 3, flex: 1, display: "flex", flexDirection: "column" }}>
        {/* BRAND HEADER */}
        {showTopBrand && (
          <div style={{ textAlign: "center", marginBottom: isMinimalHeaderStyle ? "16px" : "8px" }}>
            {showChefHat && (
              <div style={{ marginBottom: "2px" }}>
                <ChefHatEmblem
                  color={theme.template === "sage-blush" ? theme.brandTitleColor : theme.goldColor}
                  accent={theme.template === "sage-blush" ? theme.brandTitleColor : theme.goldLight}
                  src={logoSrc}
                />
              </div>
            )}

            <h1
              style={{
                margin: 0,
                fontFamily: activeFont.headingFont,
                fontSize: scalePx(
                  (theme.template === "bow-frame" ? 30 : 36) * (activeFont.isScriptDisplay ? 1.18 : 1),
                  headingFontScale
                ),
                fontWeight: activeFont.isScriptDisplay ? 400 : 700,
                fontStyle: activeFont.isScriptDisplay ? "normal" : "italic",
                letterSpacing: activeFont.isScriptDisplay ? "0.8px" : "0.4px",
                lineHeight: 1.08,
                color: theme.brandTitleColor,
              }}
            >
              {brandName || "Food Court"}
            </h1>

            {theme.showSubBrandBanner && (
              <>
                <div
                  style={{
                    display: "inline-block",
                    marginTop: "6px",
                    padding: "4px 12px",
                    borderTop: `1px solid ${theme.goldColor}`,
                    borderBottom: `1px solid ${theme.goldColor}`,
                    fontFamily: 'Inter, "Segoe UI", system-ui, -apple-system, Arial, sans-serif',
                    fontSize: "10.5px",
                    fontWeight: 600,
                    letterSpacing: "2.4px",
                    textTransform: "uppercase",
                    color: theme.brandSubColor,
                  }}
                >
                  {brandSub || "CATERING & EVENT PLANNERS"}
                </div>

                {tagline && (
                  <div
                    style={{
                      marginTop: "5px",
                      fontSize: "12.5px",
                      fontStyle: theme.template === "ribbon" ? "italic" : "normal",
                      letterSpacing: "0.5px",
                      color: theme.taglineColor,
                    }}
                  >
                    {tagline}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* MENU TITLE HEADING (SCRIPT / SPACED / NONE) */}
        {!isCounterCard && theme.menuHeadingMode === "script" && (
          <div style={{ marginTop: "0px", marginBottom: "10px" }}>
            <ScriptMenuHeading
              color={theme.menuHeadingColor}
              goldColor={theme.goldColor}
              showUnderline={theme.template !== "hydrangea"}
              fontFamily={activeFont.scriptFont}
              fontSizePx={52 * headingFontScale}
            />
          </div>
        )}

        {!isCounterCard && theme.menuHeadingMode === "spaced" && (
          <div style={{ textAlign: "center", margin: "6px 0 10px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "16px",
              }}
            >
              <span
                style={{
                  height: "1.3px",
                  width: "84px",
                  background: `linear-gradient(90deg, transparent, ${theme.goldColor})`,
                }}
              />
              <span
                style={{
                  fontFamily: activeFont.headingFont,
                  fontSize: scalePx(28, headingFontScale),
                  fontWeight: 600,
                  letterSpacing: activeFont.isScriptDisplay ? "3px" : "10px",
                  textTransform: activeFont.isScriptDisplay ? "none" : "uppercase",
                  color: theme.menuHeadingColor,
                  paddingLeft: activeFont.isScriptDisplay ? "0px" : "10px",
                }}
              >
                {menuLabel || "MENU"}
              </span>
              <span
                style={{
                  height: "1.3px",
                  width: "84px",
                  background: `linear-gradient(90deg, ${theme.goldColor}, transparent)`,
                }}
              />
            </div>
            <div style={{ color: theme.menuHeadingColor, fontSize: "14px", marginTop: "2px", opacity: 0.85 }}>
              ❧
            </div>
          </div>
        )}

        {eventMeta && (
          <div
            style={{
              textAlign: "center",
              marginBottom: "10px",
              fontSize: "12px",
              fontStyle: "italic",
              color: theme.taglineColor,
              letterSpacing: "0.4px",
            }}
          >
            {eventMeta}
          </div>
        )}

        {/* MENU SECTIONS OR CENTERED COUNTER CARD */}
        {isCounterCard ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "20px 10px",
              gap: "10px",
            }}
          >
            {counterLines.length === 0 ? (
              <div style={{ color: theme.taglineColor, fontSize: "15px" }}>
                Add dish name(s) for this counter card
              </div>
            ) : (
              counterLines.map((line, idx) => (
                <div
                  key={idx}
                  style={{
                    fontFamily: activeFont.bodyFont,
                    fontSize: scalePx(
                      counterLines.length === 1
                        ? line.length > 22
                          ? 28
                          : 34
                        : counterLines.length <= 4
                        ? 25
                        : 20,
                      itemFontScale
                    ),
                    fontWeight: 600,
                    letterSpacing: "1.4px",
                    textTransform: "uppercase",
                    lineHeight: 1.32,
                    color: theme.itemColor,
                  }}
                >
                  {line}
                </div>
              ))
            )}
          </div>
        ) : sections.length === 0 ? (
          <div
            style={{
              margin: "auto 0",
              textAlign: "center",
              padding: "40px 20px",
              border: `1px dashed ${theme.goldColor}`,
              borderRadius: "10px",
              color: theme.taglineColor,
              fontSize: "14px",
            }}
          >
            Paste your menu on the left to auto-generate this menu card.
          </div>
        ) : useTwoColumns ? (
          <div
            style={{
              marginTop: "6px",
              flex: 1,
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) 1px minmax(0, 1fr)",
              columnGap: "16px",
              alignItems: "start",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
              {splitColumns[0].map((sec, idx) => renderSection(sec, idx))}
            </div>
            <div
              aria-hidden="true"
              style={{
                width: "1px",
                height: "100%",
                minHeight: "120px",
                alignSelf: "stretch",
                background: `linear-gradient(180deg, transparent, ${theme.goldColor}, transparent)`,
                opacity: 0.42,
              }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
              {splitColumns[1].map((sec, idx) => renderSection(sec, idx))}
            </div>
          </div>
        ) : (
          <div
            style={{
              marginTop: "6px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: isCompact ? "8px" : "12px",
              alignItems: "stretch",
            }}
          >
            {sections.map((sec, idx) => renderSection(sec, idx))}
          </div>
        )}

        {/* BOTTOM ORNAMENT / SOCIAL & QR FOOTER */}
        <div style={{ textAlign: "center", marginTop: "10px" }}>
          {theme.template === "velvet" ? (
            <BottomFiligreeScroll goldColor={theme.goldColor} />
          ) : theme.template === "ribbon" ? (
            <TaperingGoldDivider goldColor={theme.goldColor} withDiamond={true} width={250} />
          ) : null}

          {showFooterBlock && (
            <div
              style={{
                marginTop: "12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "14px",
                textAlign: "left",
                fontFamily: activeFont.bodyFont,
              }}
            >
              <InstaQrBadge color={theme.itemColor} src={qrSrc} />
              <div style={{ fontSize: "12px", lineHeight: 1.55, color: theme.itemColor, fontWeight: 600 }}>
                {contactPhone && <div>Contact : {contactPhone}</div>}
                {instaHandle && <div>Insta : {instaHandle}</div>}
                {contactEmail && <div>Email: {contactEmail}</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// SCALED CARD CONTAINER FOR 12-VARIETY GALLERY
// ============================================================

export function ScaledCardFrame({
  scale = 0.51,
  children,
}: {
  scale?: number;
  children: React.ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number>(Math.round(780 * scale));

  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const updateHeight = () => {
      const h = el.offsetHeight || 780;
      setHeight(Math.ceil(h * scale));
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scale]);

  return (
    <div
      style={{
        width: `${Math.round(560 * scale)}px`,
        height: `${height}px`,
        position: "relative",
        overflow: "hidden",
        borderRadius: "6px",
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: "560px",
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

// ============================================================
// PAGE COMPONENT
// ============================================================

