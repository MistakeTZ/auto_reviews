"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/Button";
import { Input, Field } from "@/components/ui/Input";
import { AuthLayout, FormError } from "@/components/ui/AuthLayout";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";

export default function LoginPage() {
  const login = useAppStore((state) => state.login);
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (email && password) {
      setLoading(true);
      try {
        const formData = new URLSearchParams();
        formData.append("username", email);
        formData.append("password", password);

        const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
        const res = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          login(data.access_token);
          router.push("/dashboard");
        } else {
          setError(t("auth.invalidCredentials"));
        }
      } catch {
        setError(t("auth.connectionError"));
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <AuthLayout
      title={t("auth.welcomeBack")}
      footer={
        <>
          {t("auth.noAccount")}{" "}
          <Link href="/register" className="font-medium text-brand-600 hover:underline">
            {t("common.signUp")}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
        <Field
          label={
            <span className="flex items-center justify-between">
              {t("auth.password")}
              <Link href="/forgot-password" className="font-normal text-brand-600 hover:underline">
                {t("auth.forgotPassword")}
              </Link>
            </span>
          }
          htmlFor="password"
        >
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" className="w-full" loading={loading}>
          {t("auth.signIn")}
        </Button>
      </form>
    </AuthLayout>
  );
}
