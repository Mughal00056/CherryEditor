import React from 'react';

interface CherryLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const CherryLogo: React.FC<CherryLogoProps> = ({
  size = 'md',
  showText = true,
}) => {
  const boxSize =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';

  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <div
        className={`${boxSize} relative flex items-center justify-center rounded-xl bg-gradient-to-br from-[#2B0613] via-[#13070D] to-[#0B0B10] border border-[#FF1744]/50 shadow-[0_0_20px_rgba(244,31,82,0.4)]`}
      >
        <svg
          viewBox="0 0 48 48"
          className="w-4/5 h-4/5 overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          {/* Gold Crown */}
          <path
            d="M27 7L31 12L36 8L34 15H24L27 7Z"
            fill="#F5B82E"
            stroke="#FFE082"
            strokeWidth="1"
            strokeLinejoin="round"
            transform="rotate(14 30 11)"
          />
          {/* Crimson Play Triangle */}
          <path
            d="M15 13.5C15 12.1 16.5 11.2 17.8 11.9L36.2 22.4C37.5 23.1 37.5 24.9 36.2 25.6L17.8 36.1C16.5 36.8 15 35.9 15 34.5V13.5Z"
            stroke="#FF1744"
            strokeWidth="3.2"
            fill="rgba(244,31,82,0.22)"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 19.5L29.5 24L20.5 28.5V19.5Z"
            fill="#FF1744"
          />
        </svg>
      </div>
      {showText && (
        <span className="font-display font-bold tracking-tight whitespace-nowrap text-lg">
          <span className="text-[#FF2E5B]">Cherry</span>{' '}
          <span className="text-white">Editor</span>
        </span>
      )}
    </div>
  );
};
