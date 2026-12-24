import { redirect } from 'next/navigation';
import { BrandLogo } from '@1515/ui';
import { LoginForm } from '@/components/LoginForm';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (session) {
    redirect('/');
  }
  return (
    <main className="auth-page">
      <section className="auth-card">
        <BrandLogo size="md" />
        <div>
          <p className="portal-eyebrow">Intranet Colaboradores</p>
          <h1 className="portal-title" style={{ fontSize: '2.15rem' }}>
            Equipo 1515
          </h1>
          <p className="portal-subtitle">
            Acceso interno según rol: dirección, arquitectura de diseño y obra, contabilidad y jurídica.
          </p>
        </div>
        <LoginForm />
        <p className="auth-note">
          Las cuentas internas son administradas exclusivamente por Dirección 1515.
        </p>
      </section>
    </main>
  );
}
