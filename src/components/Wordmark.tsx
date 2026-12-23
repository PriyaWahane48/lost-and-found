interface WordmarkProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Wordmark({ tone = 'dark', size = 'md', className = '' }: WordmarkProps) {
  const isLight = tone === 'light';
  const topSize =
    size === 'lg'
      ? 'text-[1.75rem] sm:text-[2.1rem]'
      : size === 'sm'
        ? 'text-[1.05rem]'
        : 'text-[1.3rem]';
  const bottomSize =
    size === 'lg'
      ? 'text-[1.5rem] sm:text-[1.8rem]'
      : size === 'sm'
        ? 'text-[0.95rem]'
        : 'text-[1.15rem]';

  return (
    <span
      className={`inline-flex flex-col leading-[0.94] tracking-[-0.03em] select-none shrink-0 ${className}`}
      aria-label="Lost and Found"
    >
      <span
        className={`font-bold whitespace-nowrap ${topSize} ${
          isLight ? 'text-white' : 'text-steel-ink'
        }`}
      >
        Lost
      </span>
      <span
        className={`font-semibold whitespace-nowrap ${bottomSize} ${
          isLight ? 'text-white/92' : 'text-ink'
        }`}
      >
        <span className={isLight ? 'text-[#FFC2B4]' : 'text-coral'}>&amp;</span> Found
      </span>
    </span>
  );
}
