import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { LunaWordmark } from "@/components/LunaLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [{ title: "Nova senha · Luna" }, { name: "robots", content: "noindex" }],
  }),
  component: ResetPasswordPage,
});

// Destino do link enviado por "Esqueci minha senha". O cliente do Supabase lê
// o token do endereço e abre uma sessão temporária de recuperação; com ela
// dá para trocar a senha.
function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Senha atualizada! Você já pode continuar.");
    void navigate({ to: "/chat", replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-luna px-4 py-12">
      <div className="card-luna w-full max-w-md p-8">
        <div className="flex justify-center">
          <LunaWordmark />
        </div>
        <h1 className="mt-4 text-center font-display text-3xl">Criar nova senha</h1>

        {loading ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">Verificando o link…</p>
        ) : !session ? (
          <div className="mt-6 space-y-4 text-center text-sm text-muted-foreground">
            <p>Este link é inválido ou expirou. Peça um novo na tela de entrada.</p>
            <Button asChild className="min-h-11 rounded-xl">
              <Link to="/auth" search={{ redirect: "/chat" }}>
                Voltar para entrar
              </Link>
            </Button>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Repita a senha</Label>
              <Input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                className="min-h-11"
              />
            </div>
            <Button type="submit" className="min-h-11 w-full rounded-xl" disabled={busy}>
              Salvar nova senha
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
