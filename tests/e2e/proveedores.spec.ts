import { expect, test } from '@playwright/test';

const CONTRACTOR_EMAIL = 'contratista.civiles@1515arquitectura.com';
const CONTRACTOR_PASSWORD = 'DemoProveedor2026!';
const CLIENT_EMAIL = 'cliente.brune@1515arquitectura.com';
const CLIENT_PASSWORD = 'DemoCliente2026!';

test.describe('Portal Proveedores — flujo E2E', () => {
  test('redirects unauthenticated visits to /login without public signup', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Cotizaciones y Cobros' })).toBeVisible();
    await expect(page.getByRole('link', { name: /registr/i })).toHaveCount(0);
    await expect(
      page.getByText('creadas exclusivamente por el Administrador de 1515 Arquitectura')
    ).toBeVisible();
  });

  test('blocks client role from accessing the contractor portal', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
    await page.getByLabel('Contraseña').fill(CLIENT_PASSWORD);
    await page.getByRole('button', { name: 'Ingresar al portal' }).click();

    await expect(page.getByRole('heading', { name: 'Sin permisos para este portal' })).toBeVisible();
  });

  test('isolates assigned works, creates invoice, resubmits feedback, views paid receipt, and logs out', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(CONTRACTOR_EMAIL);
    await page.getByLabel('Contraseña').fill(CONTRACTOR_PASSWORD);
    await page.getByRole('button', { name: 'Ingresar al portal' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Casa Bruné' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Essen' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sneyco' })).toHaveCount(0);

    await page.goto('/obras/proj-sneyco');
    await expect(page.getByRole('heading', { name: 'Obra no asignada' })).toBeVisible();

    await page.goto('/obras/proj-brune');
    await page.getByLabel('Tipo de documento').selectOption('invoice');
    await page.getByLabel('Valor (COP)').fill('9500000');
    await page.getByLabel('Concepto o título').fill('Corte #2 — Mampostería');
    await page
      .getByLabel('Enlace del soporte en Google Drive (HTTPS)')
      .fill('https://drive.google.com/file/d/drive-corte-2/view');
    await page.getByRole('button', { name: 'Radicar documento' }).click();

    await expect(
      page.getByRole('status').filter({ hasText: 'Radicación registrada correctamente.' })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Corte #2 — Mampostería' })).toBeVisible();

    await page.getByRole('link', { name: /Corte #1 — Cimentación y vigas/i }).click();
    await expect(page).toHaveURL(/\/obras\/proj-brune\/radicaciones\/sub-brune-changes$/);
    await expect(
      page.getByText('Adjuntar planilla de seguridad social del mes vigente.').first()
    ).toBeVisible();

    await page
      .getByLabel('Nuevo enlace en Google Drive (HTTPS)')
      .fill('https://drive.google.com/file/d/drive-corte-1-v2/view');
    await page.getByLabel('Nota de respuesta').fill('Planilla de seguridad social adjuntada.');
    await page.getByRole('button', { name: 'Re-radicar documento' }).click();

    await expect(
      page.getByRole('status').filter({ hasText: 'Documento re-radicado' })
    ).toBeVisible();
    await expect(page.locator('.status-pill', { hasText: 'Radicada' })).toBeVisible();

    await page.goto('/obras/proj-brune/radicaciones/sub-brune-paid');
    await expect(page.locator('.status-pill', { hasText: 'Pagada' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver comprobante de pago' })).toHaveAttribute(
      'href',
      'https://drive.google.com/file/d/drive-receipt-2/view'
    );

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
