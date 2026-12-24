import { signInWithCredentials } from '@/server/CollaboratorRuntime';

interface LoginPayload {
  readonly email?: string;
  readonly password?: string;
}

export async function POST(request: Request): Promise<Response> {
  let payload: LoginPayload;
  try {
    payload = (await request.json()) as LoginPayload;
  } catch {
    return Response.json({ error: 'Solicitud inválida.' }, { status: 400 });
  }

  const email = payload.email?.trim() ?? '';
  const password = payload.password ?? '';
  if (!email || !password) {
    return Response.json({ error: 'Ingresa tu correo y contraseña.' }, { status: 400 });
  }

  const result = await signInWithCredentials(email, password);
  if (!result.ok) {
    return Response.json({ error: result.message }, { status: 401 });
  }
  return Response.json({ ok: true }, { status: 200 });
}
