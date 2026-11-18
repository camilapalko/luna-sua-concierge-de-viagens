import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { SITE_URL } from "@/lib/site";
import { toast } from "sonner";
import { LunaWordmark } from "@/components/LunaLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar na Luna" },
      {
        name: "description",
        content:
          "Acesse sua conta Luna para salvar viagens e continuar a conversa com a concierge.",
      },
      { property: "og:title", content: "Entrar na Luna" },
      { property: "og:description", content: "Acesse sua conta e continue planejando sua viagem." },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search["redirect"] === "string" ? (search["redirect"] as string) : "/chat",
  }),
  component: AuthPage,
});

function safePath(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/chat";
}

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      void navigate({ to: safePath(redirect), replace: true });
    }
  }, [loading, session, navigate, redirect]);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    void navigate({ to: safePath(redirect), replace: true });
  }

  async function signUp(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}${safePath(redirect)}` },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      toast.success("Conta criada! Confirme seu e-mail para continuar.");
      return;
    }
    void navigate({ to: safePath(redirect), replace: true });
  }

  async function forgotPassword() {
    if (!email.trim()) {
      toast.error("Digite seu e-mail acima para receber o link de redefinição.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${SITE_URL}/reset-password`,
    });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível enviar o e-mail agora. Tente de novo em instantes.");
      return;
    }
    // Resposta genérica de propósito: não revela se o e-mail tem conta.
    toast.success("Se esse e-mail tiver uma conta, enviamos um link para redefinir a senha.");
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Não foi possível entrar com o Google.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: safePath(redirect), replace: true });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-luna px-4 py-12">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Voltar para o início
        </Link>
      </div>
      <div className="card-luna w-full max-w-md p-8">
        <h1 className="sr-only">Entrar ou criar conta na Luna</h1>
        <div className="flex justify-center">
          <LunaWordmark />
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Entre para salvar sua viagem e continuar conversando com a Luna.
        </p>

        <Button variant="outline" className="mt-6 w-full rounded-xl" onClick={() => void google()}>
          Continuar com Google
        </Button>

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
        </div>

        <Tabs defaultValue="entrar">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="entrar">Entrar</TabsTrigger>
            <TabsTrigger value="criar">Criar conta</TabsTrigger>
          </TabsList>

          <TabsContent value="entrar">
            <form className="mt-5 space-y-4" onSubmit={signIn}>
              <Fields
                email={email}
                password={password}
                setEmail={setEmail}
                setPassword={setPassword}
              />
              <Button type="submit" className="min-h-11 w-full rounded-xl" disabled={busy}>
                Entrar
              </Button>
              <button
                type="button"
                onClick={() => void forgotPassword()}
                disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center text-sm text-primary underline-offset-4 hover:underline"
              >
                Esqueci minha senha
              </button>
            </form>
          </TabsContent>

          <TabsContent value="criar">
            <form className="mt-5 space-y-4" onSubmit={signUp}>
              <Fields
                mode="signup"
                email={email}
                password={password}
                setEmail={setEmail}
                setPassword={setPassword}
              />
              <Button type="submit" className="w-full rounded-xl" disabled={busy}>
                Criar conta
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function Fields({
  email,
  password,
  setEmail,
  setPassword,
  mode = "signin",
}: {
  email: string;
  password: string;
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
  mode?: "signin" | "signup";
}) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="voce@email.com"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Senha</Label>
        <div className="relative">
          <Input
            id="password"
            type={show ? "text" : "password"}
            required
            minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            className="min-h-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
    </>
  );
}
