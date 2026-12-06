interface ApexLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md';
}

export function ApexLogo({ inverted = false, size = 'md' }: ApexLogoProps) {
  const width = size === 'sm' ? 32 : 40;
  const height = size === 'sm' ? 36 : 46;
  const strokeColor = inverted ? '#ffffff' : 'var(--brand)';

  return (
    <div
      className={`flex items-center gap-2.5 font-extrabold tracking-tight whitespace-nowrap shrink-0 ${
        size === 'sm' ? 'text-[20px]' : 'text-[22px]'
      }`}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 40 46"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 3h34v22c0 9-7 15-17 18C10 40 3 34 3 25z"
          stroke={strokeColor}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M10 31 18 14l4 7 3-5 6 15z" fill="#FFC93C" />
      </svg>
      <span>Apex SAT</span>
    </div>
  );
}
