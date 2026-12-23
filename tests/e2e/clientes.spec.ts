import { expect, test } from '@playwright/test';

const CLIENT_EMAIL = 'cliente.brune@1515arquitectura.com';
const CLIENT_PASSWORD = 'DemoCliente2026!';

test.describe('Portal Clientes — flujo E2E', () => {
  test('redirects unauthenticated visits to /login without public signup', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Seguimiento de Obra' })).toBeVisible();
    await expect(page.getByRole('link', { name: /registr/i })).toHaveCount(0);
    await expect(
      page.getByText('creadas exclusivamente por el Administrador de 1515 Arquitectura')
    ).toBeVisible();
  });

  test('shows visible error on invalid login credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
    await page.getByLabel('Contraseña').fill('clave-incorrecta');
    await page.getByRole('button', { name: 'Ingresar al portal' }).click();

    await expect(
      page.getByRole('alert').filter({ hasText: 'Correo o contraseña inválidos' })
    ).toBeVisible();
  });

  test('isolates projects, hides drafts, proxies thumbnails, blocks unauthorized access, and logs out', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
    await page.getByLabel('Contraseña').fill(CLIENT_PASSWORD);
    await page.getByRole('button', { name: 'Ingresar al portal' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Casa Bruné' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Consultorio Quo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Essen' })).toHaveCount(0);

    await page.getByRole('link', { name: /Casa Bruné/i }).click();
    await expect(page).toHaveURL(/\/proyectos\/proj-brune$/);

    const reportHeadings = page.locator('.report-list .card-title');
    await expect(reportHeadings).toHaveCount(2);
    await expect(reportHeadings.nth(0)).toHaveText('Estructura primer nivel y losa');
    await expect(reportHeadings.nth(1)).toHaveText('Replanteo y excavación inicial');
    await expect(page.getByText('Borrador interno semana 3')).toHaveCount(0);

    const thumbnailResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/drive/thumbnail/doc-brune-foto-1') && response.status() === 200
    );
    await page.getByRole('link', { name: /Estructura primer nivel y losa/i }).click();
    const thumbnailResponse = await thumbnailResponsePromise;
    expect(thumbnailResponse.ok()).toBe(true);

    await expect(page).toHaveURL(/\/proyectos\/proj-brune\/reportes\/rep-brune-2$/);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '46');
    await expect(
      page.getByText('Fundición completada con control de asentamiento y curado inicial.')
    ).toBeVisible();

    const driveLinks = page.getByRole('link', { name: 'Abrir en Google Drive' });
    await expect(driveLinks).toHaveCount(2);
    await expect(driveLinks.nth(0)).toHaveAttribute(
      'href',
      'https://drive.google.com/file/d/drive-brune-foto-1/view'
    );

    await page.goto('/proyectos/proj-essen');
    await expect(page.getByText('Proyecto no autorizado')).toBeVisible();

    const draftThumbResponse = await page.request.get(
      '/api/drive/thumbnail/doc-brune-foto-1?projectId=proj-brune&reportId=rep-brune-draft'
    );
    expect(draftThumbResponse.status()).toBe(403);

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
