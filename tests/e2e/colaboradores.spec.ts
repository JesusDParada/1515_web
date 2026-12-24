import { expect, test, type Page } from '@playwright/test';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar a la intranet' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe('Intranet Colaboradores — flujo multi-rol E2E', () => {
  test('redirects unauthenticated visits to /login and blocks client role', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('link', { name: /registr/i })).toHaveCount(0);

    await loginAs(page, 'cliente.brune@1515arquitectura.com', 'DemoCliente2026!');
    await expect(page.getByRole('heading', { name: 'Sin permisos para la intranet' })).toBeVisible();
  });

  test('executes full invoice approval flow: resident -> accountant -> admin payment with receipt', async ({
    page,
  }) => {
    await loginAs(page, 'residente@1515arquitectura.com', 'DemoResidente2026!');
    await page.getByRole('link', { name: /Radicaciones/i }).first().click();
    const residentCard = page.locator('article.glass-card', {
      hasText: 'Corte #2 — Estructura metálica',
    });
    await residentCard.getByLabel('Observación de revisión').fill('Avance verificado en sitio.');
    await residentCard.getByRole('button', { name: 'Aprobar' }).click();
    await expect(residentCard.locator('.status-pill', { hasText: 'En revisión' })).toBeVisible();
    await logout(page);

    await loginAs(page, 'contadora@1515arquitectura.com', 'DemoContadora2026!');
    await page.getByRole('link', { name: /Radicaciones/i }).first().click();
    const accCard = page.locator('article.glass-card', {
      hasText: 'Corte #2 — Estructura metálica',
    });
    await accCard.getByLabel('Observación de revisión').fill('Factura fiscal validada.');
    await accCard.getByRole('button', { name: 'Aprobar' }).click();
    await expect(accCard.locator('.status-pill', { hasText: 'Lista para pago' })).toBeVisible();
    await expect(accCard.getByRole('button', { name: 'Registrar pago y comprobante' })).toHaveCount(0);
    await logout(page);

    await loginAs(page, 'admin@1515arquitectura.com', 'DemoAdmin2026!');
    await page.getByRole('link', { name: /Radicaciones/i }).first().click();
    const adminCard = page.locator('article.glass-card', {
      hasText: 'Corte #2 — Estructura metálica',
    });
    await adminCard
      .getByLabel('Enlace comprobante de pago (HTTPS)')
      .fill('https://drive.google.com/file/d/comprobante-final/view');
    await adminCard.getByRole('button', { name: 'Registrar pago y comprobante' }).click();
    await expect(adminCard.locator('.status-pill', { hasText: 'Pagada' })).toBeVisible();
  });

  test('restricts design architect navigation and adds planned vs actual Gantt task', async ({
    page,
  }) => {
    await loginAs(page, 'diseno@1515arquitectura.com', 'DemoDiseno2026!');
    const nav = page.getByRole('navigation', { name: 'Módulos disponibles' });
    await expect(nav.getByRole('link', { name: 'Diseño y Reuniones' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Cronograma Gantt' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Radicaciones' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Finanzas' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Cartera y Legal' })).toHaveCount(0);

    await nav.getByRole('link', { name: 'Cronograma Gantt' }).click();
    await expect(page.getByText('Cimentación y vigas de amarre')).toBeVisible();

    await page.getByLabel('Actividad').fill('Planos de iluminación interior');
    await page.getByLabel('Inicio planeado').fill('2026-12-20');
    await page.getByLabel('Fin planeado').fill('2026-12-28');
    await page.getByLabel('Inicio real (opcional)').fill('2026-12-21');
    await page.getByLabel('Fin real (opcional)').fill('2026-12-30');
    await page.getByLabel('Avance (%)').fill('100');
    await page.getByRole('button', { name: 'Agregar tarea Gantt' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Tarea agregada' })).toBeVisible();
    await expect(page.getByText('Planos de iluminación interior')).toBeVisible();
  });

  test('grants lawyer billing, payment receipt upload, and legal docs while blocking finances/submissions', async ({
    page,
  }) => {
    await loginAs(page, 'abogada@1515arquitectura.com', 'DemoAbogada2026!');
    await page.getByRole('link', { name: /Cartera y Legal/i }).first().click();
    await expect(page.getByText('cliente.brune@1515arquitectura.com')).toBeVisible();

    await page.getByLabel('Valor abonado (COP)').fill('5000000');
    await page.getByLabel('Soporte en Drive (HTTPS)').fill('https://drive.google.com/file/d/cp-law/view');
    await page.getByRole('button', { name: 'Registrar pago cliente' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Pago de cliente registrado' })).toBeVisible();

    await page.getByLabel('Título del documento legal').fill('Otrosí #2 acabados');
    await page.getByLabel('Enlace en Google Drive (HTTPS)').fill('https://drive.google.com/file/d/leg-2/view');
    await page.getByRole('button', { name: 'Registrar documento legal' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Documento legal registrado' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Otrosí #2 acabados' })).toBeVisible();

    await page.goto('/finanzas');
    await expect(page.getByRole('heading', { name: /Módulo exclusivo/i })).toBeVisible();
    await page.goto('/radicaciones');
    await expect(page.getByRole('heading', { name: /Módulo no disponible/i })).toBeVisible();
  });
});
