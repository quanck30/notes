import Link from "next/link";

export function Header({
  title,
  back,
  action,
}: {
  title: string;
  back?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-gray-200 bg-white/95 px-2 backdrop-blur">
      {back ? (
        <Link href={back} aria-label="Quay lại" className="flex size-10 items-center justify-center rounded-full text-2xl active:bg-gray-100">
          ‹
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
      {action}
    </header>
  );
}
