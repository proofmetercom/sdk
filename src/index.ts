/**
 * ProofMeter SDK — Signed usage receipts for AI systems.
 *
 * Standalone HTTP client. No external dependencies.
 *
 * Usage:
 *   import { ProofMeter } from 'proofmeter';
 *   const meter = new ProofMeter({ apiKey: 'pm_live_...' });
 *   const receipt = await meter.spend({ ... });
 */

export interface ProofMeterOptions {
  apiKey: string;
  namespaceId?: string;
  baseUrl?: string;
}

export interface SpendParams {
  namespace_id?: string;
  actor_id: string;
  provider_id: string;
  usage_unit: string;
  usage_quantity: number;
  cost_cents: number;
  occurred_at?: string;
  capability_id?: string;
  task_id?: string;
  endpoint_class?: string;
  metadata?: Record<string, unknown>;
}

export interface SpendReceipt {
  receipt_id: string;
  receipt_hash: string;
  prev_hash: string;
  signature: string;
  capability_remaining_cents: number | null;
  status: string;
  signed_at: string;
}

export interface BudgetParams {
  namespace_id?: string;
  authorized_agent_id: string;
  max_budget_cents: number;
  scope?: Record<string, unknown>;
  expires_at?: string;
}

export interface BudgetResult {
  capability_id: string;
  status: string;
  max_budget_cents: number;
  spent_cents: number;
  remaining_cents: number;
  issuer_signature: string;
  created_at: string;
}

export interface BudgetStatus {
  capability_id: string;
  status: string;
  max_budget_cents: number;
  spent_cents: number;
  remaining_cents: number;
  receipt_count: number;
  children: Array<{
    capability_id: string;
    authorized_agent_id: string;
    max_budget_cents: number;
    spent_cents: number;
    status: string;
  }>;
}

export interface SettleParams {
  namespace_id?: string;
  capability_id?: string;
  task_id?: string;
}

export interface Settlement {
  settlement_id: string;
  merkle_root: string;
  total_cost_cents: number;
  receipt_count: number;
  signature: string;
  status: string;
}

export interface VerifyResult {
  receipt_id: string;
  verified: boolean;
  checks: {
    hash_integrity: boolean;
    signature_valid: boolean;
    chain_continuity: boolean;
    merkle_inclusion: boolean | null;
    settlement_id: string | null;
  };
}

export interface ListReceiptsParams {
  namespace_id?: string;
  capability_id?: string;
  task_id?: string;
  actor_id?: string;
  provider_id?: string;
  status?: string;
  since?: string;
  until?: string;
  limit?: number;
  offset?: number;
}

export class ProofMeterError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ProofMeterError';
  }
}

export class ProofMeter {
  private apiKey: string;
  private namespaceId: string;
  private baseUrl: string;

  constructor(options: ProofMeterOptions) {
    this.apiKey = options.apiKey;
    this.namespaceId = options.namespaceId ?? '';
    this.baseUrl = (options.baseUrl ?? 'https://api.proofmeter.com').replace(/\/+$/, '');
  }

  /** Record a billable event. Returns a signed, hash-chained receipt. */
  async spend(params: SpendParams): Promise<SpendReceipt> {
    const body = {
      ...params,
      namespace_id: params.namespace_id || this.namespaceId,
      occurred_at: params.occurred_at || new Date().toISOString(),
    };
    return this.post<SpendReceipt>('/meter/spend', body);
  }

  /** Create a budget authorization for an agent. */
  async authorize(params: BudgetParams): Promise<BudgetResult> {
    const body = { ...params, namespace_id: params.namespace_id || this.namespaceId };
    return this.post<BudgetResult>('/meter/capabilities', body);
  }

  /** Check remaining budget for a capability. */
  async budget(capabilityId: string): Promise<BudgetStatus> {
    return this.get<BudgetStatus>(`/meter/budget/${capabilityId}`);
  }

  /** Settle receipts into a Merkle-rooted settlement. */
  async settle(params: SettleParams): Promise<Settlement> {
    const body = { ...params, namespace_id: params.namespace_id || this.namespaceId };
    return this.post<Settlement>('/meter/settle', body);
  }

  /** Verify a receipt cryptographically. Public — no auth required. */
  async verify(receiptId: string): Promise<VerifyResult> {
    return this.get<VerifyResult>(`/meter/receipts/${receiptId}/verify`, false);
  }

  /** List receipts with optional filters. */
  async receipts(params?: ListReceiptsParams): Promise<{ data: unknown[]; total: number }> {
    const qs = new URLSearchParams();
    const ns = params?.namespace_id || this.namespaceId;
    if (ns) qs.set('namespace_id', ns);
    if (params?.capability_id) qs.set('capability_id', params.capability_id);
    if (params?.task_id) qs.set('task_id', params.task_id);
    if (params?.actor_id) qs.set('actor_id', params.actor_id);
    if (params?.provider_id) qs.set('provider_id', params.provider_id);
    if (params?.status) qs.set('status', params.status);
    if (params?.since) qs.set('since', params.since);
    if (params?.until) qs.set('until', params.until);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return this.get(`/meter/receipts?${qs.toString()}`);
  }

  /** Revoke a budget capability and all its children. */
  async revoke(capabilityId: string, namespaceId?: string): Promise<unknown> {
    return this.post(`/meter/capabilities/${capabilityId}/revoke`, {
      namespace_id: namespaceId || this.namespaceId,
    });
  }

  /** Dispute a receipt. */
  async dispute(receiptId: string, reason: string, namespaceId?: string): Promise<unknown> {
    return this.post(`/meter/receipts/${receiptId}/dispute`, {
      namespace_id: namespaceId || this.namespaceId,
      reason,
    });
  }

  // ── HTTP ──

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        'User-Agent': 'proofmeter-sdk/0.2.0',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { parsed = text; }
      throw new ProofMeterError(`${res.status} ${res.statusText}`, res.status, parsed);
    }
    return res.json() as Promise<T>;
  }

  private async get<T>(path: string, auth = true): Promise<T> {
    const headers: Record<string, string> = { 'User-Agent': 'proofmeter-sdk/0.2.0' };
    if (auth) headers['Authorization'] = `Bearer ${this.apiKey}`;
    const res = await fetch(`${this.baseUrl}${path}`, { headers });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { parsed = text; }
      throw new ProofMeterError(`${res.status} ${res.statusText}`, res.status, parsed);
    }
    return res.json() as Promise<T>;
  }
}

export default ProofMeter;
