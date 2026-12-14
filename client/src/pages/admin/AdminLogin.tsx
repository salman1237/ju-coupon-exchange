import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, LogIn } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { PageTransition } from "../../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS, FIELD_ERROR_CLASS } from "../../components/fieldStyles";

export default function AdminLogin() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () => api.post<{ email: string }>("/admin/login", { email, password }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-me"] });
      navigate("/admin/events");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!email) errors.email = "Email is required";
    if (!password) errors.password = "Password is required";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    mutation.mutate();
  }

  return (
    <PageTransition>
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-hero-radial" aria-hidden="true" />
        <Card className="w-full max-w-sm p-7">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-100">
            <Lock className="h-5 w-5 text-brand-700" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold tracking-tight text-neutral-900">Admin login</h1>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className={FIELD_LABEL_CLASS}>
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={FIELD_CLASS}
                aria-invalid={Boolean(fieldErrors.email)}
              />
              {fieldErrors.email && <p className={FIELD_ERROR_CLASS}>{fieldErrors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className={FIELD_LABEL_CLASS}>
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={FIELD_CLASS}
                aria-invalid={Boolean(fieldErrors.password)}
              />
              {fieldErrors.password && <p className={FIELD_ERROR_CLASS}>{fieldErrors.password}</p>}
            </div>

            {mutation.isError && (
              <p className="text-sm text-red-600" role="alert">
                {mutation.error instanceof ApiError ? mutation.error.message : "Something went wrong"}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={mutation.isPending}
              icon={<LogIn className="h-4 w-4" aria-hidden="true" />}
              className="w-full"
            >
              {mutation.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </Card>
      </main>
    </PageTransition>
  );
}
