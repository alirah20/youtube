import Link from "next/link";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-10 border-b-4 border-sky-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">🌟</span>
            <span className="text-xl font-extrabold text-sky-600">
              قنواتي
            </span>
          </Link>
          <p className="hidden text-sm font-medium text-slate-500 sm:block">
            فيديوهات ممتعة وآمنة يختارها أهلك
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        <Link href="/admin" className="hover:text-slate-600">
          دخول الأدمن
        </Link>
      </footer>
    </>
  );
}
