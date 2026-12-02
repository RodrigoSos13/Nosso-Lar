"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="login-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        setPending(true);
        setError("");
        try {
          const result = await authClient.signIn.email({
            email: String(fields.get("email")).trim(),
            password: String(fields.get("password")),
          });
          if (result.error)
            setError(
              result.error.status === 429
                ? "Muitas tentativas. Aguarde um minuto."
                : "E-mail ou senha inválidos.",
            );
          else {
            router.replace("/admin");
            router.refresh();
          }
        } catch {
          setError("Não foi possível entrar. Tente novamente.");
        } finally {
          setPending(false);
        }
      }}
    >
      <label>
        E-mail
        <input name="email" type="email" autoComplete="username" required maxLength={254} />
      </label>
      <label>
        Senha
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button disabled={pending}>
        <LogIn size={18} />
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
