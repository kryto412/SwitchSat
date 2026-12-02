/**
 * Dark "stage" backdrop: black room, a soft spotlight from the upper right
 * and a dim horizon glow along the bottom. The `dark` prop is kept for
 * compatibility; both variants now render the same stage.
 */
export function AmbientBackdrop(_props: { dark?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_80%_10%,rgba(255,255,255,0.10),transparent_70%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[45vh] bg-[radial-gradient(ellipse_80%_100%_at_50%_100%,rgba(63,63,70,0.35),transparent_70%)]" />
    </div>
  );
}
