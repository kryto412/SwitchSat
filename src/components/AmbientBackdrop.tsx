/**
 * Stage backdrop: page-coloured room, a soft spotlight from the upper right
 * and a dim horizon glow along the bottom. The `dark` prop is kept for
 * compatibility; both variants now render the same stage.
 */
export function AmbientBackdrop(_props: { dark?: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-glisse-backdrop=""
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_80%_10%,var(--stage-light),transparent_70%),radial-gradient(ellipse_45%_50%_at_10%_60%,var(--stage-light-2),transparent_70%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[45vh] bg-[radial-gradient(ellipse_80%_100%_at_50%_100%,var(--stage-floor),transparent_70%)]" />
    </div>
  );
}
