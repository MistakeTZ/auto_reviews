import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "А/Б-тесты главного фото",
  description: "Сравнение двух главных фото товара Wildberries на рекламном трафике.",
  robots: { index: false, follow: false },
};

export default function AbTestsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
