export function ShoporaLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="11"
          className="fill-[#6B3FA0] dark:fill-[#A77BE8]"
        />
        <path
          d="M14.5 15.5V13.8C14.5 10.7 16.9 8.5 20 8.5C23.1 8.5 25.5 10.7 25.5 13.8V15.5"
          stroke="white"
          className="dark:stroke-[#120D1A]"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect
          x="10.5"
          y="15.5"
          width="19"
          height="15.5"
          rx="4.2"
          className="fill-white dark:fill-[#120D1A]"
        />
        <path
          d="M22.5 20.6C21.8 19.9 20.9 19.6 19.8 19.6C18.3 19.6 17.4 20.3 17.4 21.3C17.4 22.3 18.3 22.8 20.1 23.2C21.9 23.6 22.9 24.3 22.9 25.5C22.9 26.8 21.7 27.6 19.9 27.6C18.5 27.6 17.4 27.1 16.7 26.3"
          className="stroke-[#6B3FA0] dark:stroke-[#A77BE8]"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-bold tracking-[0.12em] uppercase text-[#191124] dark:text-[#F5EFFB] ${textSize}`}
      >
        SHOPORA
      </span>
    </span>
  );
}
