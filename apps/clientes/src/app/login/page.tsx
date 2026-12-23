import { redirect } from 'next/navigation';
import { BrandLogo } from '@1515/ui';
import { LoginForm } from '@/components/LoginForm';
import { createPortalRuntime } from '@/server/PortalRuntime';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const runtime = await createPortalRuntime();
  const session = await runtime.getSessionIdentity();
  if (session) {
    redirect('/');
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <BrandLogo size="md" />
        <div>
          <p className="portal-eyebrow">Portal Clientes</p>
          <h1 className="portal-title" style={{ fontSize: '2.15rem' }}>
            Seguimiento de Obra
          </h1>
          <p className="portal-subtitle">
            Consulta los reportes de avance y registros cargados por tu arquitecto residente.
          </p>
        </div>
        <LoginForm />
        <p className="auth-note">
          Las cuentas de acceso son creadas exclusivamente por el Administrador de 1515 Arquitectura.
        </p>
      </section>
    </main>
  );
}
