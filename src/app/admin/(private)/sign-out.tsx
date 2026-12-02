"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
export function SignOut() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <div>
      <Button
        variant="ghost"
        onClick={async () => {
          try {
            const result = await authClient.signOut();
            if (result.error) throw new Error();
            router.replace("/admin/login");
            router.refresh();
          } catch {
            setMessage("Não foi possível sair. Tente novamente.");
          }
        }}
      >
        <LogOut size={17} /> Sair
      </Button>
      {message && <span role="alert">{message}</span>}
    </div>
  );
}
