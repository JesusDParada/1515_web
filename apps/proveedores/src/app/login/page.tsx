import { redirect } from 'next/navigation';
import { BrandLogo } from '@1515/ui';
import { LoginForm } from '@/components/LoginForm';
import { createContractorRuntime } from '@/server/ContractorRuntime';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  if (session) {
    redirect('/');
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <BrandLogo size="md" />
        <div>
          <p className="portal-eyebrow">Portal Proveedores</p>
          <h1 className="portal-title" style={{ fontSize: '2.15rem' }}>
            Cotizaciones y Cobros
          </h1>
          <p className="portal-subtitle">
            Radica cotizaciones y cuentas de cobro en tus obras asignadas y haz seguimiento a su aprobación y pago.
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
