"use client";

import { useState, Suspense } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Loader2, CheckCircle, User, Mail, MapPin, Bell, LogOut } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

const profileSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  asset_type: z.enum(["property", "vehicle"]).nullable().optional(),
  states: z.array(z.string().length(2)).optional(),
  min_price: z.number().positive().nullable().optional(),
  max_price: z.number().positive().nullable().optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

function ProfilePageContent() {
  const { data: session, update } = useSession();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: session?.user?.name || "",
      email: session?.user?.email || "",
      asset_type: null,
      states: [],
      min_price: null,
      max_price: null,
    },
  });

  // Fetch preferences on mount
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  const fetchPreferences = async () => {
    try {
      const response = await fetch("/api/me/preferences");
      if (response.ok) {
        const data = await response.json();
        setValue("asset_type", data.asset_type || null);
        setValue("states", data.states || []);
        setValue("min_price", data.min_price);
        setValue("max_price", data.max_price);
      }
    } catch (err) {
      console.error("Erro ao buscar preferências:", err);
    } finally {
      setPreferencesLoaded(true);
    }
  };

  // Initialize
  if (session && !preferencesLoaded) {
    fetchPreferences();
  }

  const onSubmit = async (data: ProfileForm) => {
    setIsLoading(true);
    setError(null);
    setSaved(false);

    try {
      const response = await fetch("/api/me/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_type: data.asset_type || null,
          states: data.states || [],
          min_price: data.min_price,
          max_price: data.max_price,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Erro ao salvar");
      }

      // Update session name if changed
      if (data.name !== session?.user?.name) {
        await update({ name: data.name });
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar preferências");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <CardTitle>Área restrita</CardTitle>
            <CardDescription>Faça login para acessar seu perfil</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login?callbackUrl=/perfil" className="w-full block text-center">
              <Button className="w-full">Entrar</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Meu Perfil</h1>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* User Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" aria-hidden="true" />
                Informações da conta
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                {...register("name")}
                label="Nome completo"
                error={errors.name?.message}
                disabled={isLoading}
              />
              <Input
                {...register("email")}
                type="email"
                label="Email"
                error={errors.email?.message}
                disabled={true} // Email change would need verification
                className="bg-muted/50"
              />
              <p className="text-xs text-muted-foreground">
                Para alterar o email, entre em contato com o suporte.
              </p>
            </CardContent>
          </Card>

          {/* Preferences */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" aria-hidden="true" />
                Preferências de alerta
              </CardTitle>
              <CardDescription>
                Configure seus interesses para receber alertas futuros (Ciclo 2)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {error && (
                  <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg" role="alert">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </div>
                )}

                {saved && (
                  <div className="flex items-center gap-2 p-3 text-sm text-green-700 bg-green-50 dark:bg-green-900/20 rounded-lg" role="status">
                    <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Preferências salvas com sucesso!
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-2">Tipo de ativo de interesse</label>
                  <div className="flex gap-4">
                    {(["property", "vehicle", null] as const).map((type) => (
                      <label
                        key={type || "both"}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-colors",
                          watch("asset_type") === type
                            ? "border-primary bg-primary/5"
                            : "border-input hover:border-primary/50"
                        )}
                      >
                        <input
                          type="radio"
                          value={type || ""}
                          {...register("asset_type")}
                          className="sr-only"
                          onChange={() => setValue("asset_type", type)}
                        />
                        <span className="font-medium">
                          {type === "property" ? "Imóveis" : type === "vehicle" ? "Veículos" : "Ambos"}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Estados de interesse</label>
                  <div className="flex flex-wrap gap-2">
                    {STATES.map((state) => (
                      <label
                        key={state}
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm cursor-pointer transition-colors",
                          (watch("states") || []).includes(state)
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-input hover:border-primary/50"
                        )}
                      >
                        <input
                          type="checkbox"
                          value={state}
                          {...register("states")}
                          className="sr-only"
                          onChange={(e) => {
                            const current = (watch("states") || []) as string[];
                            if (e.target.checked) {
                              setValue("states", [...current, state]);
                            } else {
                              setValue("states", current.filter((s) => s !== state));
                            }
                          }}
                        />
                        {state}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    {...register("min_price", { valueAsNumber: true })}
                    type="number"
                    label="Preço mínimo (R$)"
                    placeholder="0"
                    error={errors.min_price?.message}
                    disabled={isLoading}
                  />
                  <Input
                    {...register("max_price", { valueAsNumber: true })}
                    type="number"
                    label="Preço máximo (R$)"
                    placeholder="1000000"
                    error={errors.max_price?.message}
                    disabled={isLoading}
                  />
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar preferências"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Usage Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Estatísticas de uso</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3 text-center">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold text-primary">0</p>
                  <p className="text-sm text-muted-foreground">Análises este mês</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold text-accent">0</p>
                  <p className="text-sm text-muted-foreground">Alertas configurados</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold text-muted-foreground">1</p>
                  <p className="text-sm text-muted-foreground">Limite mensal (gratuito)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <ProfilePageContent />
    </Suspense>
  );
}