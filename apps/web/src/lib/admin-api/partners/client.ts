/** The partners screen talks to this and never knows whether the data is sample or real. */
import type {
  PartnerApplication,
  PartnerDecision,
  PartnerDecisionRequest,
  PartnerRefusal,
} from '@safeadventures/shared';
import type { ClientResult } from '../client-result.ts';

export interface PartnersClient {
  applications(): Promise<ClientResult<PartnerApplication[]>>;
  /** Records the decision only: nothing is sent to the applicant. */
  decide(
    applicationId: string,
    decision: PartnerDecision,
    request: PartnerDecisionRequest,
  ): Promise<ClientResult<PartnerApplication, PartnerRefusal>>;
}
