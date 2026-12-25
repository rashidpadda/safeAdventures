import { createServer } from 'http';
import type { AddressInfo } from 'net';
import pinoHttp from 'pino-http';
import { requestLogOptions } from './request-log.options';

/** Everything the request log writes for one request with these headers. */
async function loggedFor(headers: Record<string, string>): Promise<string> {
  const lines: string[] = [];
  const logger = pinoHttp(
    { ...requestLogOptions('production'), level: 'info' },
    { write: (line: string) => lines.push(line) },
  );
  const server = createServer((req, res) => {
    logger(req, res);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await fetch(`http://127.0.0.1:${port}/`, { headers });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return lines.join('');
}

describe('request log', () => {
  it.each(['authorization', 'cookie', 'x-proxy-secret'])(
    'never holds the %s header',
    async (name) => {
      const logged = await loggedFor({ [name]: 'value-that-must-not-be-logged' });

      expect(logged).toContain(name);
      expect(logged).not.toContain('value-that-must-not-be-logged');
    },
  );

  it('keeps the id the request came with', async () => {
    expect(await loggedFor({ 'x-request-id': 'request-42' })).toContain('"id":"request-42"');
  });
});
