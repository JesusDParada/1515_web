import type { ReactNode } from 'react';
import { BrandLogo } from './BrandLogo';

export interface PortalShellProps {
  readonly portalLabel: string;
  readonly userLabel?: string;
  readonly logoutAction?: string;
  readonly homeHref?: string;
  readonly children: ReactNode;
}

export function PortalShell({
  portalLabel,
  userLabel,
  logoutAction = '/api/auth/logout',
  homeHref = '/',
  children,
}: PortalShellProps) {
  return (
    <div className="portal-shell">
      <header className="portal-header">
        <div className="portal-header__brand">
          <a href={homeHref}>
            <BrandLogo size="sm" />
          </a>
          <span className="portal-badge">{portalLabel}</span>
        </div>
        <div className="portal-header__user">
          {userLabel && <span className="portal-user-label">{userLabel}</span>}
          <form method="post" action={logoutAction}>
            <button type="submit" className="btn-pill btn-pill--ghost">
              Cerrar sesión
            </button>
          </form>
        </div>
      </header>
      <main className="portal-main">{children}</main>
    </div>
  );
}
