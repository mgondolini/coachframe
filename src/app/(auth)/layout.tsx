/** Pagine di accesso: una colonna centrata su sfondo chiaro. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="contenuto" className="flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-10">
        {children}
      </div>
    </main>
  );
}
