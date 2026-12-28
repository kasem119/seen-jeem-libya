export function GhadamesBackdrop() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-[.045]"
    >
      <pattern id="weave" width="96" height="96" patternUnits="userSpaceOnUse">
        <path
          stroke="#f2d28b"
          fill="none"
          d="M48 0 96 48 48 96 0 48Z M48 10 86 48 48 86 10 48Z M0 12 12 0M84 96 96 84M0 84 12 96M84 0 96 12"
        />
        <path fill="#f2d28b" d="m48 30 18 18-18 18-18-18Z" />
      </pattern>
      <rect width="100%" height="100%" fill="url(#weave)" />
    </svg>
  );
}
