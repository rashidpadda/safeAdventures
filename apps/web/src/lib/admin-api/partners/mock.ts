/** The partners screen's data client on made-up applications. Nothing is sent to anyone. */
import {
  partnerDecisionRequestSchema,
  type PartnerApplication,
  type PartnerDecision,
  type PartnerRefusal,
} from '@safeadventures/shared';
import { failed, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { PartnersClient } from './client.ts';

const STATUS_OF = { approve: 'approved', reject: 'rejected', ask: 'info_requested' } as const;

const application = (number: number, extra: Partial<PartnerApplication> = {}) => ({
  id: `64b0000000000000000008${String(number).padStart(2, '0')}`,
  companyName: `Test Travel Company ${number}`,
  licenceNo: `TEST-LIC-${number}`,
  email: `partner0${number}@example.test`,
  phone: `+00000000010${number}`,
  message: 'We would like to offer your safaris to our guests.',
  status: 'pending' as const,
  appliedAt: `2026-12-0${number}T08:00:00.000Z`,
  ...extra,
});

export function createMockPartnersClient(options: MockOptions = {}): PartnersClient {
  const applications: PartnerApplication[] = [
    application(3),
    application(2),
    application(1, {
      status: 'approved',
      decidedAt: '2026-12-02T09:00:00.000Z',
      decidedByName: 'Test Staff 01',
    }),
  ];
  const server = createMockServer(applications, options);
  const now = options.now ?? (() => new Date());

  return {
    applications: () => server.answer(() => succeeded(structuredClone([...server.visible()]))),
    decide: (applicationId, decision: PartnerDecision, input) =>
      server.answer(() => {
        const request = partnerDecisionRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return server.onRow<PartnerApplication, PartnerRefusal>(applicationId, (current) => {
          const status = STATUS_OF[decision];
          const isFinal = current.status === 'approved' || current.status === 'rejected';
          if (isFinal) {
            // The same decision again is answered as before, so a repeat changes nothing.
            if (current.status === status) return { row: current, data: { ...current } };
            return { refused: 'already_decided' as const };
          }
          const next: PartnerApplication = {
            ...current,
            status,
            decidedAt: now().toISOString(),
            decidedByName: 'Test Staff 01',
            ...(request.data.note ? { note: request.data.note } : {}),
          };
          return { row: next, data: { ...next } };
        });
      }),
  };
}
