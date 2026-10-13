import Link from "next/link";
import { MessageCircle } from "lucide-react";

type AuthLayoutProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

/** Shared frame for login / register / password recovery. */
export function AuthLayout({ title, subtitle, footer, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-neutral-50">
      <Link href="/" className="mb-8 flex items-center gap-2 text-neutral-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
          <MessageCircle size={16} />
        </span>
        <span className="text-lg font-bold">reAnswer</span>
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-sm text-neutral-600">{footer}</div>}
    </div>
  );
}

export function FormError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {children}
    </p>
  );
}
