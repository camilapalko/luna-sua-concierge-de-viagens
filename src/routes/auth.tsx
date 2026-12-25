import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { SITE_URL } from "@/lib/site";
import { LunaWordmark } from "@/components/LunaLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { authErrorMessage } from "@/lib/auth-errors";
import { PENDING_INTAKE_KEY, PENDING_INTAKE_META } from "@/lib/pending-intake";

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

function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mr-2 size-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasSavedIntake, setHasSavedIntake] = useState(false);
  // null = ainda conferindo; evita mostrar o botão e sumir com ele em seguida.
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [tab, setTab] = useState("entrar");
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  // Esconde "Continuar com Google" enquanto o provedor estiver desligado no
  // Supabase: sem isso, o clique cai numa tela de erro em código.
  useEffect(() => {
    const base = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
    if (!base || !key) {
      setGoogleEnabled(true);
      return;
    }
    let alive = true;
    fetch(`${base}/auth/v1/settings`, { headers: { apikey: key } })
      .then((res) => (res.ok ? res.json() : null))
      .then((settings: { external?: { google?: boolean } } | null) => {
        if (alive) setGoogleEnabled(settings?.external?.google !== false);
      })
      .catch(() => {
        if (alive) setGoogleEnabled(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    try {
      const saved = Boolean(window.localStorage.getItem(PENDING_INTAKE_KEY));
      setHasSavedIntake(saved);
      // Quem acabou de responder o questionário costuma ser novo por aqui.
      if (saved) setTab("criar");
    } catch {
      setHasSavedIntake(false);
    }
  }, []);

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
      toast.error(authErrorMessage(error));
      return;
    }
    void navigate({ to: safePath(redirect), replace: true });
  }

  async function signUp(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    let pendingIntake: string | null = null;
    try {
      pendingIntake = window.localStorage.getItem(PENDING_INTAKE_KEY);
    } catch {
      // ignora bloqueio de localStorage
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${safePath(redirect)}`,
        ...(pendingIntake ? { data: { [PENDING_INTAKE_META]: pendingIntake } } : {}),
      },
    });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    if (!data.session) {
      setConfirmEmail(email.trim());
      return;
    }
    void navigate({ to: safePath(redirect), replace: true });
  }

  async function resendConfirmation() {
    if (!confirmEmail) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: confirmEmail,
      options: { emailRedirectTo: `${window.location.origin}${safePath(redirect)}` },
    });
    setBusy(false);
    if (error) toast.error(authErrorMessage(error));
    else toast.success("Enviei de novo. Confira também a caixa de spam.");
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
    toast.success("Se esse e-mail tiver uma conta, enviamos um link para redefinir a senha.");
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}${safePath(redirect)}`,
      },
    });
    if (error) {
      toast.error("Não foi possível entrar com o Google.");
    }
  }

  if (confirmEmail) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-luna px-4 py-12">
        <div className="card-luna w-full max-w-md p-7 text-center sm:p-8">
          <div className="flex justify-center">
            <LunaWordmark />
          </div>
          <h1 className="mt-5 font-display text-3xl font-normal">Falta só confirmar seu e-mail</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Enviei um link para <span className="text-foreground">{confirmEmail}</span>. Toque nele
            para entrar{hasSavedIntake ? " e a Luna continua a sua viagem de onde você parou" : ""}.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-6 min-h-11 w-full rounded-xl"
            disabled={busy}
            onClick={() => void resendConfirmation()}
          >
            Enviar de novo
          </Button>
          <button
            type="button"
            className="mt-2 inline-flex min-h-11 items-center justify-center text-sm text-primary underline-offset-4 hover:underline"
            onClick={() => setConfirmEmail(null)}
          >
            Usar outro e-mail
          </button>
        </div>
      </main>
    );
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
      <div className="card-luna w-full max-w-md p-7 sm:p-8">
        <h1 className="sr-only">Entrar ou criar conta na Luna</h1>
        <div className="flex justify-center">
          <LunaWordmark />
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Entre para salvar sua viagem e continuar conversando com a Luna.
        </p>

        {hasSavedIntake && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary/5 p-3.5 text-xs leading-relaxed text-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Suas respostas da viagem já estão salvas neste navegador. Assim que você entrar ou
              criar sua conta, a Luna começa o seu planejamento.
            </span>
          </div>
        )}

        {googleEnabled === null ? (
          <div className="mt-6 h-11 animate-pulse rounded-xl bg-muted" />
        ) : googleEnabled ? (
          <>
            <Button
              variant="outline"
              className="mt-6 min-h-11 w-full rounded-xl"
              onClick={() => void google()}
            >
              <GoogleIcon />
              Continuar com Google
            </Button>

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> ou{" "}
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        ) : (
          <div className="mt-6" />
        )}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid h-11 w-full grid-cols-2">
            <TabsTrigger value="entrar" className="min-h-9">
              Entrar
            </TabsTrigger>
            <TabsTrigger value="criar" className="min-h-9">
              Criar conta
            </TabsTrigger>
          </TabsList>

          <TabsContent value="entrar">
            <form className="mt-5 space-y-4" onSubmit={signIn}>
              <Fields
                idPrefix="signin"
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
                idPrefix="signup"
                mode="signup"
                email={email}
                password={password}
                setEmail={setEmail}
                setPassword={setPassword}
              />
              <Button type="submit" className="min-h-11 w-full rounded-xl" disabled={busy}>
                Criar conta gratuita
              </Button>
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                Ao criar a conta, você concorda com os{" "}
                <Link to="/termos" className="text-primary underline underline-offset-2">
                  termos de uso
                </Link>{" "}
                e a{" "}
                <Link to="/privacidade" className="text-primary underline underline-offset-2">
                  política de privacidade
                </Link>
                .
              </p>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function Fields({
  idPrefix,
  email,
  password,
  setEmail,
  setPassword,
  mode = "signin",
}: {
  idPrefix: string;
  email: string;
  password: string;
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
  mode?: "signin" | "signup";
}) {
  const [show, setShow] = useState(false);
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={emailId}>E-mail</Label>
        <Input
          id={emailId}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="voce@email.com"
          className="min-h-11"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={passwordId}>Senha</Label>
        <div className="relative">
          <Input
            id={passwordId}
            type={show ? "text" : "password"}
            required
            minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === "signup" ? "Mínimo de 8 caracteres" : "••••••••"}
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
