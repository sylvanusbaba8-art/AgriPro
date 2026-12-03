import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion — AgriRecouvrement Pro" },
      { name: "description", content: "Connectez-vous à AgriRecouvrement Pro pour suivre vos dossiers de crédit agricole." },
      { property: "og:title", content: "Connexion — AgriRecouvrement Pro" },
      { property: "og:description", content: "Connexion des cinq niveaux d’accès au recouvrement agricole." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/tableau-de-bord" });
  }, [loading, user, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Entrez votre email");
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Un lien de réinitialisation vient de vous être envoyé par email.");
        return;
      }
      if (password.length < 6) {
        toast.error("Le mot de passe doit contenir au moins 6 caractères");
        return;
      }
      if (mode === "signup") {
        if (!fullName.trim()) {
          toast.error("Entrez votre nom complet");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: fullName.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          setSent("Compte créé ! Confirmez votre adresse en cliquant sur le lien reçu par email, puis connectez-vous.");
        }
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      void navigate({ to: "/tableau-de-bord" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(
        msg.includes("Invalid login") ? "Email ou mot de passe incorrect" : msg.includes("already registered") ? "Cet email a déjà un compte" : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) {
      toast.error("Connexion impossible, réessayez.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/tableau-de-bord" });
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip">
      <div className="flex items-center justify-between px-4 py-3 sm:px-8">
        <Link to="/">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-start justify-center px-4 pb-10 pt-6 sm:items-center">
        <div className="w-full max-w-md animate-rise rounded-2xl border bg-card p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-extrabold">
            {mode === "signup" ? "Créer un compte" : mode === "forgot" ? "Mot de passe oublié" : "Connexion"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signup"
              ? "Après inscription, le Super Admin valide votre compte et vous attribue votre rôle et vos agences."
              : mode === "forgot"
                ? "Recevez un lien pour choisir un nouveau mot de passe."
                : "Accédez à vos dossiers de recouvrement."}
          </p>

          {sent ? (
            <div className="mt-6 rounded-lg border border-success/40 bg-success/10 p-4 text-sm">{sent}</div>
          ) : (
            <>
              {mode !== "forgot" ? (
                <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")} className="mt-5">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="signin">Se connecter</TabsTrigger>
                    <TabsTrigger value="signup">S'inscrire</TabsTrigger>
                  </TabsList>
                </Tabs>
              ) : null}

              <form onSubmit={submit} className="mt-5 space-y-4">
                {mode === "signup" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName">Nom complet</Label>
                    <Input id="fullName" className="h-11" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                </div>
                {mode !== "forgot" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Mot de passe</Label>
                      {mode === "signin" ? (
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => setMode("forgot")}>
                          Mot de passe oublié ?
                        </button>
                      ) : null}
                    </div>
                    <Input
                      id="password"
                      type="password"
                      className="h-11"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    />
                  </div>
                ) : null}
                <Button type="submit" variant="hero" size="xl" className="w-full" disabled={busy}>
                  {busy ? "Patientez…" : mode === "signup" ? "Créer mon compte" : mode === "forgot" ? "Envoyer le lien" : "Se connecter"}
                </Button>
                {mode === "forgot" ? (
                  <button type="button" className="w-full text-center text-sm text-muted-foreground hover:text-foreground" onClick={() => setMode("signin")}>
                    Retour à la connexion
                  </button>
                ) : null}
              </form>

              {mode !== "forgot" ? (
                <>
                  <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid gap-2">
                    <Button type="button" variant="outline" size="xl" className="w-full text-sm" onClick={() => void oauth("google")}>
                      <GoogleLogo /> Continuer avec Google
                    </Button>
                    <Button type="button" variant="outline" size="xl" className="w-full text-sm" onClick={() => void oauth("lovable")}>
                      <LovableMark className="size-[18px]" /> Continuer avec Lovable
                    </Button>
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
