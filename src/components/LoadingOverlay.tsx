type Props = {
  /** Whether the overlay covers the whole container (generation) or is inline (evaluation streaming). */
  variant?: "overlay" | "inline";
  message?: string;
};

export default function LoadingOverlay({
  variant = "overlay",
  message,
}: Props) {
  return (
    <div className="gotit-loading-overlay" data-variant={variant}>
      <div className="gotit-loading-animation">
        <div className="gotit-loading-ring gotit-loading-ring-1" />
        <div className="gotit-loading-ring gotit-loading-ring-2" />
        <div className="gotit-loading-ring gotit-loading-ring-3" />
        <div className="gotit-loading-dot gotit-loading-dot-1" />
        <div className="gotit-loading-dot gotit-loading-dot-2" />
        <div className="gotit-loading-dot gotit-loading-dot-3" />
        <div className="gotit-loading-dot gotit-loading-dot-4" />
        <div className="gotit-loading-center" />
      </div>
      {message && <div className="gotit-loading-text">{message}</div>}
    </div>
  );
}
