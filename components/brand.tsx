import Link from 'next/link';

export function Brand() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-2.5 text-[25px] font-semibold leading-none tracking-[-.055em] text-white" aria-label="Trackr home">
      <svg viewBox="0 0 36 36" className="size-8" fill="none" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="18" cy="18" r="14.7" stroke="#89adff" opacity=".3" />
        <path d="M32.7 18.3A14.7 14.7 0 1 1 24.8 5" stroke="#8badff" />
        <path d="m10.7 17.5 5.7 5.7L30.1 9" stroke="currentColor" />
      </svg>
      Trackr
    </Link>
  );
}
