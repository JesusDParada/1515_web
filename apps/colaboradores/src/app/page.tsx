import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import {
  formatRoleLabel,
  getAllowedModulesForRole,
  isCollaboratorRole,
} from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const allowed = isCollaboratorRole(session.actor.role);
  const modules = getAllowedModulesForRole(session.actor.role);

  return (
    <CollaboratorLayoutShell role={session.actor.role} displayName={session.displayName}>
      {!allowed ? (
        <section className="empty-state">
          <p className="portal-eyebrow">Acceso restringido</p>
          <h1 className="portal-title">Sin permisos para la intranet</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            Esta aplicación es exclusiva para colaboradores internos de 1515 Arquitectura.
          </p>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">{formatRoleLabel(session.actor.role)}</p>
          <h1 className="portal-title">Hola, {session.displayName}</h1>
          <p className="portal-subtitle">
            Selecciona uno de los módulos habilitados para tu rol.
          </p>
          <div className="card-grid">
            {modules.map((item) => (
              <Link key={item.key} href={item.href} className="glass-card glass-card--interactive">
                <h2 className="card-title">{item.label}</h2>
                <p className="doc-card__summary">{item.description}</p>
                <span className="portal-eyebrow" style={{ marginBottom: 0 }}>
                  Abrir módulo →
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </CollaboratorLayoutShell>
  );
}
