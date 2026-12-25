import { NextRequest } from 'next/server';
import { apiUrl } from '@/lib/api-url';
import { setVisitorHeaders } from '@/lib/visitor-headers';

export const dynamic = 'force-dynamic';

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  headers.delete('origin');
  setVisitorHeaders(headers, process.env.PROXY_SHARED_SECRET);
  const target = `${apiUrl(`v1/${path.join('/')}`)}${request.nextUrl.search}`;
  const response = await fetch(target, {
    method: request.method,
    headers,
    body:
      request.method === 'GET' || request.method === 'HEAD'
        ? undefined
        : await request.arrayBuffer(),
    redirect: 'manual',
  });
  const outgoing = new Headers();
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie') outgoing.append(key, value);
  });
  for (const cookie of response.headers.getSetCookie()) outgoing.append('set-cookie', cookie);
  return new Response(response.body, { status: response.status, headers: outgoing });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
