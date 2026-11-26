export function AmbientBackdrop({ dark = false }: { dark?: boolean }) {
  if (dark) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#081526]"
        style={{
          backgroundImage:
            "radial-gradient(at 15% 15%, rgba(56, 189, 248, 0.22) 0px, transparent 50%), radial-gradient(at 85% 20%, rgba(99, 102, 241, 0.25) 0px, transparent 50%), radial-gradient(at 50% 85%, rgba(29, 78, 216, 0.22) 0px, transparent 55%)",
        }}
      >
        <div className="antigravity-float-1 absolute -left-24 -top-24 h-[500px] w-[500px] rounded-full bg-blue-500/25 blur-[120px]" />
        <div className="antigravity-float-2 absolute right-[-80px] top-1/4 h-[440px] w-[440px] rounded-full bg-indigo-500/20 blur-[120px]" />
        <div className="antigravity-float-3 absolute bottom-[-120px] left-1/3 h-[480px] w-[480px] rounded-full bg-cyan-400/15 blur-[120px]" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#EEF3FA]"
      style={{
        backgroundImage:
          "radial-gradient(at 10% 10%, rgba(147, 197, 253, 0.45) 0px, transparent 50%), radial-gradient(at 90% 15%, rgba(196, 181, 253, 0.4) 0px, transparent 50%), radial-gradient(at 45% 90%, rgba(125, 211, 252, 0.35) 0px, transparent 55%)",
      }}
    >
      <div className="antigravity-float-1 absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full bg-blue-300/35 blur-[110px]" />
      <div className="antigravity-float-2 absolute right-[-60px] top-16 h-[440px] w-[440px] rounded-full bg-indigo-300/30 blur-[110px]" />
      <div className="antigravity-float-3 absolute bottom-[-100px] left-1/3 h-[480px] w-[480px] rounded-full bg-sky-200/40 blur-[110px]" />
    </div>
  );
}
