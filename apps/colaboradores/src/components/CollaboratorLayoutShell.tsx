import Link from 'next/link';
import type { ReactNode } from 'react';
import type { AppRole } from '@1515/domain';
import { PortalShell } from '@1515/ui';
import {
  formatRoleLabel,
  getAllowedModulesForRole,
  type CollaboratorModuleKey,
} from '@/server/CollaboratorNavigation';

export interface CollaboratorLayoutShellProps {
  readonly role: AppRole;
  readonly displayName: string;
  readonly activeModule?: CollaboratorModuleKey;
  readonly children: ReactNode;
}

export function CollaboratorLayoutShell({
  role,
  displayName,
  activeModule,
  children,
}: CollaboratorLayoutShellProps) {
  const modules = getAllowedModulesForRole(role);
  return (
    <PortalShell portalLabel={formatRoleLabel(role)} userLabel={displayName}>
      {modules.length > 0 && (
        <nav aria-label="Módulos disponibles" className="module-nav">
          <Link
            href="/"
            className={`module-nav__link${activeModule ? '' : ' module-nav__link--active'}`}
          >
            Inicio
          </Link>
          {modules.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={`module-nav__link${
                activeModule === item.key ? ' module-nav__link--active' : ''
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
      {children}
    </PortalShell>
  );
}
