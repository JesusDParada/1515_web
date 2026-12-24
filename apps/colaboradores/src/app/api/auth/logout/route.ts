import { NextResponse } from 'next/server';
import { signOutCurrentUser } from '@/server/CollaboratorRuntime';

export async function POST(request: Request): Promise<Response> {
  await signOutCurrentUser();
  return NextResponse.redirect(new URL('/login', request.url), { status: 303 });
}
