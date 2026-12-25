import { Injectable } from '@nestjs/common';
import type {
  CreatePriceRuleRequest,
  PriceRuleRecord,
  UpdatePriceRuleRequest,
} from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { newRuleId } from '../../catalog/price-rule-identity';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { assertHasBase, changedRule } from './price-rule-changes';
import { PriceRuleRepository, type RuledPackage } from './price-rule.repository';
import { toPriceRule } from './product.mapper';

@Injectable()
export class PriceRuleService {
  constructor(
    private readonly repository: PriceRuleRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async list(variantId: string): Promise<PriceRuleRecord[]> {
    const variant = await this.packageOf(variantId);
    return variant.priceRules
      .filter((rule) => rule.priority > 0)
      .map((rule) => toPriceRule(rule, variant));
  }

  create(
    variantId: string,
    request: CreatePriceRuleRequest,
    staff: StaffMember,
  ): Promise<PriceRuleRecord> {
    return this.transactions.run(async (session) => {
      const variant = await this.packageOf(variantId, session);
      assertHasBase(variant.priceRules, request.paxType);
      const rule = { ...request, id: newRuleId(), updatedAt: new Date() };
      await this.repository.save(variantId, [...variant.priceRules, rule], session);
      await this.record(staff, 'product.rule.create', variant, { after: rule }, session);
      return toPriceRule(rule, variant);
    });
  }

  update(
    variantId: string,
    ruleId: string,
    { updatedAt, ...change }: UpdatePriceRuleRequest,
    staff: StaffMember,
  ): Promise<PriceRuleRecord> {
    return this.transactions.run(async (session) => {
      const variant = await this.packageOf(variantId, session);
      const stored = this.ruleOf(variant, ruleId);
      if ((stored.updatedAt ?? variant.updatedAt).getTime() !== Date.parse(updatedAt)) {
        throw new DomainError(409, 'VERSION_CONFLICT');
      }
      const fields = changedRule(stored, change);
      assertHasBase(variant.priceRules, fields.paxType);
      const rule = { ...fields, id: ruleId, updatedAt: new Date() };
      const rules = variant.priceRules.map((row) => (row.id === ruleId ? rule : row));
      await this.repository.save(variantId, rules, session);
      const details = { before: stored, after: rule };
      await this.record(staff, 'product.rule.update', variant, details, session);
      return toPriceRule(rule, variant);
    });
  }

  remove(variantId: string, ruleId: string, staff: StaffMember): Promise<{ ok: boolean }> {
    return this.transactions.run(async (session) => {
      const variant = await this.packageOf(variantId, session);
      const stored = this.ruleOf(variant, ruleId);
      const kept = variant.priceRules.filter((row) => row !== stored);
      await this.repository.save(variantId, kept, session);
      await this.record(staff, 'product.rule.delete', variant, { before: stored }, session);
      return { ok: true };
    });
  }

  private async packageOf(variantId: string, session?: ClientSession): Promise<RuledPackage> {
    const variant = await this.repository.find(variantId, session);
    if (!variant) throw new DomainError(404, 'NOT_FOUND');
    return variant;
  }

  private ruleOf(variant: RuledPackage, ruleId: string) {
    const rule = variant.priceRules.find((row) => row.priority > 0 && row.id === ruleId);
    if (!rule) throw new DomainError(404, 'NOT_FOUND');
    return rule;
  }

  private record(
    staff: StaffMember,
    action: string,
    variant: RuledPackage,
    details: Record<string, unknown>,
    session: ClientSession,
  ) {
    return this.audit.record(
      {
        actorId: staff.id,
        action,
        entity: 'product',
        entityId: variant.productId,
        details: { variantId: String(variant._id), ...details },
      },
      session,
    );
  }
}
