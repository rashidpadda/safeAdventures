import { randomUUID } from 'crypto';
import type { Options } from 'pino-http';

/** How each request is logged: with its id, and without the headers that carry credentials. */
export function requestLogOptions(nodeEnv: string | undefined): Options {
  return {
    genReqId: (req, res) => {
      const header = req.headers['x-request-id'];
      const id = (Array.isArray(header) ? header[0] : header) ?? randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-proxy-secret"]',
      'res.headers["set-cookie"]',
    ],
    level: nodeEnv === 'test' ? 'silent' : 'info',
    transport:
      nodeEnv === 'production' || nodeEnv === 'test'
        ? undefined
        : { target: 'pino-pretty', options: { singleLine: true } },
  };
}
