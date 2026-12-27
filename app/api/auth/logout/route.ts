import { NextResponse } from 'next/server';
import { clearSessionCookie } from '../../../../lib/server/auth';
import { withApi } from '../../../../lib/server/request-store';

async function handlePost() {
  const response = NextResponse.json({
    success: true,
    message: 'Signed out cleanly.',
  });
  clearSessionCookie(response);
  return response;
}

export const POST = withApi(handlePost);
