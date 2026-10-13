import { cn } from "@/lib/cn";

type Tab<T extends string> = { value: T; label: React.ReactNode; count?: number };

type TabsProps<T extends string> = {
  tabs: Tab<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

export function Tabs<T extends string>({ tabs, value, onChange, className }: TabsProps<T>) {
  return (
    <div role="tablist" className={cn("flex gap-1 border-b border-neutral-200", className)}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-t-md",
              active
                ? "border-brand-600 text-neutral-900"
                : "border-transparent text-neutral-500 hover:text-neutral-800",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="rounded bg-neutral-100 px-1.5 text-xs text-neutral-600">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
