import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 py-24 text-center">
      <p className="text-5xl font-bold text-neutral-300">404</p>
      <h1 className="text-xl font-semibold text-neutral-900">Страница не найдена</h1>
      <p className="max-w-sm text-sm text-neutral-500">
        Возможно, ссылка устарела или в адресе опечатка.
      </p>
      <Link href="/" className={buttonClasses({ variant: "outline", className: "mt-2" })}>
        На главную
      </Link>
    </div>
  );
}
