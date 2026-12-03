import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="text-4xl">🔍</div>
        <h1 className="text-xl font-bold text-zinc-100">Página não encontrada</h1>
        <p className="text-zinc-500 text-sm">
          O que você procura não existe aqui.
        </p>
        <Link
          href="/"
          className="inline-block px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white text-sm transition-colors"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
