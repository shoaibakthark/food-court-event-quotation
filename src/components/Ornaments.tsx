export function CornerFlourish({
  position,
}: {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}) {
  const rotation =
    position === 'top-left'
      ? undefined
      : position === 'top-right'
        ? 'rotate(90 24 24)'
        : position === 'bottom-right'
          ? 'rotate(180 24 24)'
          : 'rotate(270 24 24)';

  const posClass =
    position === 'top-left'
      ? 'top-[5px] left-[5px]'
      : position === 'top-right'
        ? 'top-[5px] right-[5px]'
        : position === 'bottom-right'
          ? 'bottom-[5px] right-[5px]'
          : 'bottom-[5px] left-[5px]';

  return (
    <svg
      className={`pointer-events-none absolute h-[42px] w-[42px] ${posClass}`}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <g transform={rotation}>
        {/* Outer gold angled corner matching template */}
        <path d="M2 2 H34 L28 6 H6 V28 L2 34 V2 Z" fill="#B38A56" />
        <path d="M6 6 H20 L16 9 H9 V16 L6 20 V6 Z" fill="#D5B988" opacity="0.7" />
        {/* Delicate inner diagonal flourish */}
        <path d="M7 7 L19 19" stroke="#B38A56" strokeWidth="1" strokeLinecap="round" />
        <path d="M13 13 C17 11, 20 13, 21 17" stroke="#A67E4A" strokeWidth="1" fill="none" strokeLinecap="round" />
        <path d="M13 13 C11 17, 13 20, 17 21" stroke="#A67E4A" strokeWidth="1" fill="none" strokeLinecap="round" />
        <circle cx="13" cy="13" r="1.4" fill="#B38A56" />
      </g>
    </svg>
  );
}

export function TopTitleFlourish() {
  return (
    <svg className="mx-auto h-[22px] w-[170px]" viewBox="0 0 200 28" fill="none" aria-hidden="true">
      <line x1="8" y1="15" x2="66" y2="15" stroke="#B8935B" strokeWidth="1" />
      <line x1="134" y1="15" x2="192" y2="15" stroke="#B8935B" strokeWidth="1" />
      <path
        d="M100 3 C93 3, 89 9, 95 14 C88 12, 81 10, 76 14 C72 17, 75 23, 82 21 C88 19, 94 17, 100 22 C106 17, 112 19, 118 21 C125 23, 128 17, 124 14 C119 10, 112 12, 105 14 C111 9, 107 3, 100 3 Z"
        stroke="#B38A56"
        strokeWidth="1.25"
        fill="rgba(179,138,86,0.12)"
        strokeLinejoin="round"
      />
      <circle cx="100" cy="14" r="1.8" fill="#B38A56" />
    </svg>
  );
}

export function BottomTitleFlourish() {
  return (
    <svg className="mx-auto h-[20px] w-[260px]" viewBox="0 0 300 24" fill="none" aria-hidden="true">
      <line x1="8" y1="12" x2="122" y2="12" stroke="#B8935B" strokeWidth="1" />
      <line x1="178" y1="12" x2="292" y2="12" stroke="#B8935B" strokeWidth="1" />
      {/* Center ornamental knot matching uploaded template */}
      <path
        d="M150 3 C145 7, 145 12, 150 12 C155 12, 155 7, 150 3 Z"
        stroke="#9F7742"
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M150 21 C145 17, 145 12, 150 12 C155 12, 155 17, 150 21 Z"
        stroke="#9F7742"
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M126 12 C133 6, 140 8, 147 12 C140 16, 133 18, 126 12 Z"
        stroke="#9F7742"
        strokeWidth="1.1"
        fill="rgba(179,138,86,0.08)"
      />
      <path
        d="M174 12 C167 6, 160 8, 153 12 C160 16, 167 18, 174 12 Z"
        stroke="#9F7742"
        strokeWidth="1.1"
        fill="rgba(179,138,86,0.08)"
      />
      <circle cx="150" cy="12" r="1.5" fill="#9F7742" />
    </svg>
  );
}

export function ThankYouDividerSide({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      className="h-[14px] w-[96px] shrink-0"
      viewBox="0 0 110 16"
      fill="none"
      aria-hidden="true"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <line x1="2" y1="8" x2="80" y2="8" stroke="#B8935B" strokeWidth="1" />
      <path
        d="M84 8 L90 3 L96 8 L90 13 Z"
        stroke="#9F7742"
        strokeWidth="1.1"
        fill="rgba(179,138,86,0.12)"
      />
      <circle cx="90" cy="8" r="1.4" fill="#9F7742" />
      <circle cx="101" cy="8" r="1.2" fill="#B8935B" />
    </svg>
  );
}

export function BottomMiniOrnament() {
  return (
    <svg className="mx-auto h-[13px] w-[140px]" viewBox="0 0 160 16" fill="none" aria-hidden="true">
      <line x1="8" y1="8" x2="64" y2="8" stroke="#C1A06C" strokeWidth="0.9" />
      <line x1="96" y1="8" x2="152" y2="8" stroke="#C1A06C" strokeWidth="0.9" />
      <path d="M80 2 L86 8 L80 14 L74 8 Z" stroke="#A67E4A" strokeWidth="1" fill="none" />
      <circle cx="80" cy="8" r="1.5" fill="#A67E4A" />
      <path d="M66 8 C69 5, 72 5, 74 8 C72 11, 69 11, 66 8 Z" stroke="#B8935B" strokeWidth="0.9" fill="none" />
      <path d="M94 8 C91 5, 88 5, 86 8 C88 11, 91 11, 94 8 Z" stroke="#B8935B" strokeWidth="0.9" fill="none" />
    </svg>
  );
}

export function SubtleFloralCorner({
  position,
}: {
  position: 'top-right' | 'bottom-left';
}) {
  return (
    <svg
      className={`pointer-events-none absolute h-[145px] w-[145px] opacity-[0.075] ${
        position === 'top-right' ? 'top-[12px] right-[12px]' : 'bottom-[12px] left-[12px] rotate-180'
      }`}
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M150 10 C120 18, 96 36, 78 66 C94 58, 118 48, 148 34"
        stroke="#B38A56"
        strokeWidth="3"
        fill="rgba(179,138,86,0.22)"
      />
      <path
        d="M148 48 C118 54, 88 74, 62 104 C86 98, 114 88, 144 74"
        stroke="#B38A56"
        strokeWidth="2.5"
        fill="rgba(179,138,86,0.16)"
      />
      <path
        d="M112 10 C98 30, 86 52, 82 78 C72 56, 68 34, 72 10"
        stroke="#B38A56"
        strokeWidth="2.5"
        fill="rgba(179,138,86,0.14)"
      />
      <circle cx="132" cy="24" r="10" fill="#B38A56" opacity="0.28" />
      <circle cx="104" cy="46" r="12" fill="#C9A26B" opacity="0.24" />
      <circle cx="122" cy="88" r="9" fill="#B38A56" opacity="0.2" />
    </svg>
  );
}

export function ChefHatWatermark() {
  return (
    <svg
      className="pointer-events-none absolute -right-[10px] -bottom-[14px] h-[112px] w-[112px] opacity-[0.09]"
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <g transform="rotate(-14 60 60)">
        <path
          d="M34 56 C18 54, 14 34, 30 28 C34 14, 56 10, 66 20 C78 12, 98 20, 94 38 C108 42, 106 62, 86 64 L82 96 L36 96 L34 56 Z"
          stroke="#9E7944"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <line x1="36" y1="82" x2="82" y2="82" stroke="#9E7944" strokeWidth="5" strokeLinecap="round" />
        <path d="M44 58 C56 54, 68 54, 78 58" stroke="#9E7944" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
