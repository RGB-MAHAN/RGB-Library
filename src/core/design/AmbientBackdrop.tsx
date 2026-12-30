/**
 * Subtle, GPU-composited drifting RGB ambient backdrop giving RGB Library a lively
 * nocturnal studio feel while preserving WCAG AA contrast in both dark and light modes.
 * Automatically pauses when reduced motion is enabled.
 */
export function AmbientBackdrop({ isPlaying = false }: { isPlaying?: boolean }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Red channel pool */}
      <div
        className="rgb-orb-a absolute -top-[18%] start-[-12%] h-[52vw] max-h-[640px] w-[52vw] max-w-[640px] rounded-full blur-[110px] transition-opacity duration-700"
        style={{
          background: 'radial-gradient(circle, rgba(255, 92, 119, 0.36) 0%, transparent 70%)',
          opacity: isPlaying ? 0.55 : 0.38,
        }}
      />
      {/* Green channel pool */}
      <div
        className="rgb-orb-b absolute top-[32%] end-[-14%] h-[48vw] max-h-[600px] w-[48vw] max-w-[600px] rounded-full blur-[115px] transition-opacity duration-700"
        style={{
          background: 'radial-gradient(circle, rgba(46, 229, 157, 0.30) 0%, transparent 70%)',
          opacity: isPlaying ? 0.52 : 0.32,
        }}
      />
      {/* Blue channel pool */}
      <div
        className="rgb-orb-c absolute -bottom-[20%] start-[22%] h-[54vw] max-h-[660px] w-[54vw] max-w-[660px] rounded-full blur-[120px] transition-opacity duration-700"
        style={{
          background: 'radial-gradient(circle, rgba(77, 163, 255, 0.36) 0%, transparent 70%)',
          opacity: isPlaying ? 0.56 : 0.38,
        }}
      />

      {/* Light mode veil to keep studio white crisp and airy */}
      <div className="absolute inset-0 bg-[var(--bg)]/55 dark:bg-[var(--bg)]/22" />

      {/* Subtle architectural dot-grid for depth */}
      <div
        className="absolute inset-0 opacity-[0.045] dark:opacity-[0.07]"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
}
