// Sóng 5 vạch báo đang chờ. Màu theo chữ xung quanh (currentColor).
export function Wave({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`wave ${className}`}>
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
