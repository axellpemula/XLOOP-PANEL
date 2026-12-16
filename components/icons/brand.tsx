import { cn } from "@/lib/utils/cn";

const PANEL_MARK = (
  <g fill="none" stroke="#f3efe7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22.2 6.8h-11a3.4 3.4 0 0 0-3.4 3.4v11.6a3.4 3.4 0 0 0 3.4 3.4h11" />
    <circle cx="11.8" cy="12.1" r=".7" fill="#f3efe7" stroke="none" />
    <path d="M14.2 12.1h5.9M14.2 16h5.9M14.2 19.9h5.9" />
    <circle cx="11.8" cy="16" r=".7" fill="#f3efe7" stroke="none" />
    <circle cx="11.8" cy="19.9" r=".7" fill="#f3efe7" stroke="none" />
  </g>
);

export interface OpenPanelMarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/** Open frame and three controls form a compact mark that holds at favicon size. */
export function OpenPanelMark({ size = 20, className, title }: OpenPanelMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {PANEL_MARK}
      <path d="M24.5 11.3v9.4" stroke="#b8db72" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function OpenPanelTile({
  size = 32,
  className,
  radius = 9,
  background = "#17191c",
}: {
  size?: number;
  className?: string;
  radius?: number;
  background?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      role="img"
      aria-label="Open Panel"
      focusable="false"
    >
      <rect width="32" height="32" rx={radius} fill={background} />
      {PANEL_MARK}
      <path d="M24.5 11.3v9.4" stroke="#b8db72" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function OpenPanelLogo({
  size = 28,
  wordmark = true,
  className,
  labelClassName,
}: {
  size?: number;
  wordmark?: boolean;
  className?: string;
  labelClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <OpenPanelTile size={size} />
      {wordmark && <span className={cn("text-body font-semibold tracking-wide text-text", labelClassName)}>Open Panel</span>}
    </span>
  );
}
