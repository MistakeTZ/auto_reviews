"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";
import { checkIsSpamApp } from "@/lib/isSpamApp";
import { Button } from "@/components/ui/Button";
import { Input, Field } from "@/components/ui/Input";
import { AuthLayout, FormError } from "@/components/ui/AuthLayout";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { trackMetrikaGoal } from "@/lib/metrika";

function RegisterPageContent() {
  const login = useAppStore((state) => state.login);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoValid, setPromoValid] = useState<boolean | null>(null);
  const [promoBonusDays, setPromoBonusDays] = useState(0);
  const [promoMessage, setPromoMessage] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

  useEffect(() => {
    const refFromQuery = searchParams.get("ref")?.trim() || "";
    if (refFromQuery) {
      localStorage.setItem("pendingReferralCode", refFromQuery);
    }
    const sourceFromQuery = searchParams.get("source")?.trim() || "";
    if (sourceFromQuery) {
      localStorage.setItem("pendingReferralSource", sourceFromQuery);
    }
  }, [searchParams]);

  useEffect(() => {
    const code = promoCode.trim();
    if (!code) {
      setPromoChecking(false);
      setPromoValid(null);
      setPromoBonusDays(0);
      setPromoMessage("");
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPromoChecking(true);
      try {
        const res = await fetch(
          `${API_URL}/auth/check-promocode?code=${encodeURIComponent(code)}`,
        );
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        const isValid = Boolean(data.valid);
        setPromoValid(isValid);
        setPromoBonusDays(Number(data.days_on_registration || 0));
        setPromoMessage(String(data.message || ""));
      } catch {
        if (cancelled) return;
        setPromoValid(false);
        setPromoBonusDays(0);
        setPromoMessage(
          language === "ru"
            ? "Не удалось проверить промокод"
            : "Could not verify promo code",
        );
      } finally {
        if (!cancelled) setPromoChecking(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [promoCode, API_URL, language]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (email && password && name) {
      setLoading(true);
      try {
        const pendingReferralCode =
          localStorage.getItem("pendingReferralCode")?.trim() || "";
        const pendingReferralSource =
          localStorage.getItem("pendingReferralSource")?.trim() || "";
        const trimmedPromoCode = promoCode.trim();
        const payload = {
          email,
          name,
          password,
          ...(pendingReferralCode
            ? { referral_code: pendingReferralCode }
            : {}),
          ...(pendingReferralSource
            ? { referral_source: pendingReferralSource }
            : {}),
          ...(trimmedPromoCode ? { promo_code: trimmedPromoCode } : {}),
        };
        const regRes = await fetch(`${API_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (regRes.ok) {
          trackMetrikaGoal(
            "userRegistered",
            `userRegistered:${email.trim().toLowerCase()}`,
          );
          if (pendingReferralCode) {
            localStorage.removeItem("pendingReferralCode");
          }
          if (pendingReferralSource) {
            localStorage.removeItem("pendingReferralSource");
          }
          const formData = new URLSearchParams();
          formData.append("username", email);
          formData.append("password", password);

          const loginRes = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: formData,
          });

          if (loginRes.ok) {
            const data = await loginRes.json();
            login(data.access_token);
            const isSpamApp = checkIsSpamApp();
            if (isSpamApp) {
              router.push("/dashboard");
            } else if (pendingReferralSource === "respam") {
              window.location.href = "https://spam.reanswer.ru/dashboard";
            } else {
              router.push("/dashboard");
            }
          } else {
            setError(t("auth.loginAfterRegisterFailed"));
          }
        } else {
          const errData = await regRes.json().catch(() => ({}));
          setError(
            String(errData.detail || t("auth.registrationFailedMaybeEmail")),
          );
        }
      } catch {
        setError(t("auth.connectionError"));
      } finally {
        setLoading(false);
      }
    }
  };

  const promoTone = promoChecking ? "text-neutral-500" : promoValid ? "text-emerald-700" : "text-red-600";

  return (
    <AuthLayout
      title={t("auth.createAccount")}
      footer={
        <>
          {t("auth.hasAccount")}{" "}
          <Link href="/login" className="font-medium text-brand-600 hover:underline">
            {t("auth.signIn")}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t("auth.fullName")} htmlFor="name">
          <Input
            id="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>
        <Field label={t("auth.email")} htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </Field>
        <Field label={t("auth.password")} htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <Field
          label={
            <>
              {t("auth.promoCode")}{" "}
              <span className="font-normal text-neutral-400">· {t("auth.promoCodeOptional")}</span>
            </>
          }
          htmlFor="promo"
        >
          <Input
            id="promo"
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value)}
            aria-invalid={promoCode.trim() !== "" && !promoChecking && promoValid === false}
          />
          {promoCode.trim() && (
            <p className={`text-xs ${promoTone}`}>
              {promoChecking
                ? t("auth.promoChecking")
                : promoValid
                  ? promoBonusDays > 0
                    ? `${t("auth.promoValidPrefix")} +${promoBonusDays} ${t("auth.promoDaysSuffix")}`
                    : t("auth.promoValid")
                  : promoMessage || t("auth.promoInvalid")}
            </p>
          )}
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" className="w-full" loading={loading}>
          {t("common.signUp")}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-neutral-50" />}>
      <RegisterPageContent />
    </Suspense>
  );
}
