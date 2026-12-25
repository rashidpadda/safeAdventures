import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serverRenderHeaders, setVisitorHeaders } from './visitor-headers.ts';

const SECRET = 'proxy-secret-for-tests';

function forwarded(incoming: Record<string, string>, secret: string | undefined = SECRET) {
  const headers = new Headers(incoming);
  setVisitorHeaders(headers, secret);
  return { clientIp: headers.get('x-client-ip'), secret: headers.get('x-proxy-secret') };
}

const forged = { 'X-Client-Ip': '198.51.100.66', 'X-Proxy-Secret': 'guessed-secret' };

test('the platform address is sent with the secret', () => {
  assert.deepEqual(forwarded({ 'x-real-ip': '203.0.113.1' }), {
    clientIp: '203.0.113.1',
    secret: SECRET,
  });
});

test('without it, the address the nearest proxy added is used, not what the visitor claimed', () => {
  const chain = { 'x-forwarded-for': '198.51.100.66, 203.0.113.9 , 203.0.113.2' };

  assert.equal(forwarded(chain).clientIp, '203.0.113.2');
});

test('headers a visitor sends are replaced', () => {
  assert.deepEqual(forwarded({ ...forged, 'x-real-ip': '203.0.113.1' }), {
    clientIp: '203.0.113.1',
    secret: SECRET,
  });
});

test('headers a visitor sends are dropped when there is nothing to put in their place', () => {
  const nothing = { clientIp: null, secret: null };

  assert.deepEqual(forwarded(forged), nothing);
  assert.deepEqual(forwarded({ ...forged, 'x-real-ip': '203.0.113.1' }, ''), nothing);
  assert.deepEqual(forwarded({ ...forged, 'x-forwarded-for': ' ' }), nothing);
});

test('other headers pass through', () => {
  const headers = new Headers({ cookie: 'a=b', 'x-real-ip': '203.0.113.1' });

  setVisitorHeaders(headers, SECRET);

  assert.equal(headers.get('cookie'), 'a=b');
});

test('a visitor cannot pass their request off as a server render', () => {
  for (const secret of [SECRET, '']) {
    const headers = new Headers({ 'X-Server-Render': '1', 'x-real-ip': '203.0.113.1' });

    setVisitorHeaders(headers, secret);

    assert.equal(headers.get('x-server-render'), null);
  }
});

test('a server render proves itself with the secret', () => {
  assert.deepEqual(serverRenderHeaders(SECRET), {
    'x-proxy-secret': SECRET,
    'x-server-render': '1',
  });
});

test('without a secret a server render sends nothing extra', () => {
  assert.deepEqual(serverRenderHeaders(undefined), {});
  assert.deepEqual(serverRenderHeaders(''), {});
});
