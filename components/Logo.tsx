export function Logo({
  showTagline = false,
  inverted = false,
}: {
  showTagline?: boolean
  inverted?: boolean
}) {
  return (
    <div className="flex items-center gap-3">
      <svg
        width="40"
        height="40"
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://w3.org"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="anisora-gradient" x1="0" y1="0" x2="48" y2="48">
            <stop offset="0%" stopColor={inverted ? '#60A5FA' : '#2563EB'} />
            <stop offset="100%" stopColor={inverted ? '#FFFFFF' : '#1E3A8A'} />
          </linearGradient>
        </defs>
        <rect
          width="48"
          height="48"
          rx="13"
          fill={inverted ? 'rgba(255,255,255,0.16)' : 'url(#anisora-gradient)'}
          stroke={inverted ? 'rgba(255,255,255,0.35)' : 'none'}
          strokeWidth="1.5"
        />
        <path
          d="M13 35 L24 17 L35 35"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M19.5 28.5 H28.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <div className="flex flex-col leading-tight">
        <span
          className={`text-[19px] font-extrabold tracking-tight ${
            inverted ? 'text-white' : 'text-[#172554] dark:text-slate-50'
          }`}
        >
          ANISORA
        </span>
        {showTagline && (
          <span
            className={`text-[10px] font-semibold tracking-[0.14em] uppercase ${
              inverted ? 'text-blue-200' : 'text-[#2563EB] dark:text-blue-400'
            }`}
          >
            Smart Personal Finance
          </span>
        )}
      </div>
    </div>
  )
}