"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { abFetch, errorText } from "../_lib/api";
import type { ProductCard } from "../_lib/types";
import { PhotoThumb } from "./PhotoThumb";

type ProductPickerProps = {
  jwt: string | null;
  t: (key: string) => string;
  selected: ProductCard | null;
  onSelect: (card: ProductCard | null) => void;
  disabled?: boolean;
};

function ProductLine({ card, t }: { card: ProductCard; t: (key: string) => string }) {
  return (
    <div className="min-w-0 text-left">
      <p className="truncate text-sm font-medium text-neutral-900">{card.title}</p>
      <p className="truncate text-xs text-neutral-500">
        {[card.subject, card.brand].filter(Boolean).join(" · ")}
      </p>
      <p className="truncate text-xs text-neutral-500">
        {t("abTests.wbArticle")}: {card.nm_id}
        {card.vendor_code ? ` · ${card.vendor_code}` : ""}
      </p>
    </div>
  );
}

/** Search the seller's WB cards by article, vendor code or barcode and pick one. */
export function ProductPicker({ jwt, t, selected, onSelect, disabled }: ProductPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<ProductCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(async () => {
      const request = ++requestRef.current;
      setLoading(true);
      setError("");
      try {
        const cards = await abFetch<ProductCard[]>(jwt, `/products?q=${encodeURIComponent(query.trim())}`);
        if (request === requestRef.current) setResults(cards);
      } catch (e) {
        if (request === requestRef.current) {
          setResults([]);
          setError(errorText(e, t));
        }
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [query, open, jwt, t]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3">
        <PhotoThumb src={selected.photo?.thumb} alt={selected.title} />
        <div className="min-w-0 flex-1">
          <ProductLine card={selected} t={t} />
        </div>
        {!disabled && (
          <Button icon size="sm" variant="ghost" aria-label={t("abTests.productChange")} onClick={() => onSelect(null)}>
            <X size={16} />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" aria-hidden />
        <Input
          id="ab-product"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t("abTests.productSearch")}
          aria-label={t("abTests.productSearchLabel")}
          aria-expanded={open}
          aria-controls="ab-product-results"
          autoComplete="off"
          className="pl-9"
        />
        {loading && (
          <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-neutral-400" aria-hidden />
        )}
      </div>
      {open && (
        <div
          id="ab-product-results"
          className="absolute left-0 right-0 top-12 z-20 max-h-80 overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 shadow-lg animate-fade-in"
        >
          {error ? (
            <p className="px-3 py-3 text-sm text-red-600">{error}</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-sm text-neutral-500">
              {loading ? t("common.loading") : t("abTests.productNotFound")}
            </p>
          ) : (
            results.map((card) => (
              <button
                key={card.nm_id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                  onSelect(card);
                }}
                className="flex w-full items-center gap-3 px-3 py-2 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none"
              >
                <PhotoThumb src={card.photo?.thumb} alt={card.title} />
                <ProductLine card={card} t={t} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
