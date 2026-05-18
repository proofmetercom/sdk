# proofmeter

Signed usage receipts for AI systems. Zero dependencies.

[![npm](https://img.shields.io/npm/v/proofmeter)](https://www.npmjs.com/package/proofmeter)

## Install

```bash
npm install proofmeter
```

## Quick Start

```typescript
import { ProofMeter } from 'proofmeter';

const meter = new ProofMeter({
  apiKey: 'pm_live_...',
  namespaceId: 'ns_...',
});

// Record a spend event → get a signed receipt
const receipt = await meter.spend({
  actor_id: 'my-agent',
  provider_id: 'anthropic',
  usage_unit: 'tokens',
  usage_quantity: 2500,
  cost_cents: 8,
});

console.log(receipt.receipt_id);   // "rct_7f3a..."
console.log(receipt.signature);    // Ed25519 signature
console.log(receipt.receipt_hash); // SHA-256 hash
```

## API

### `new ProofMeter(options)`

| Option | Type | Description |
|--------|------|-------------|
| `apiKey` | string | Your API key |
| `namespaceId` | string | Default namespace ID |
| `baseUrl` | string | API URL (default: `https://api.proofmeter.com`) |

### Methods

| Method | Description |
|--------|-------------|
| `meter.spend(params)` | Record a billable event, get a signed receipt |
| `meter.authorize(params)` | Create a budget capability for an agent |
| `meter.budget(capabilityId)` | Check remaining budget |
| `meter.settle(params)` | Batch receipts into a Merkle-rooted settlement |
| `meter.verify(receiptId)` | Cryptographically verify a receipt (public, no auth) |
| `meter.receipts(params?)` | List/filter receipts |
| `meter.revoke(capabilityId)` | Revoke a capability and children |
| `meter.dispute(receiptId, reason)` | Contest a receipt |

## Verify any receipt (no auth required)

```typescript
const result = await meter.verify('rct_7f3a...');
// { verified: true, checks: { hash_integrity: true, signature_valid: true, ... } }
```

## What a receipt proves

- Resource usage was recorded in a structured event
- The receipt payload matches its hash and Ed25519 signature
- The receipt chain and sequence are intact
- The declared price book hash matches the valuation

## What a receipt does not prove by default

- The provider's internal bill (unless invoice data is reconciled)
- The customer's private contract rates (unless an authorized price book is applied)
- Actual billed cost (until reconciliation is connected)

## Links

- [proofmeter.com](https://proofmeter.com) — homepage
- [Explorer](https://proofmeter.com/explorer) — inspect receipts and settlements
- [API Docs](https://proofmeter.com/docs/api) — full REST API reference
- [Python SDK](https://pypi.org/project/proofmeter/) — `pip install proofmeter`
- [Protocol Spec](https://api.proofmeter.com/v1/spec) — JSON schemas

Patent Pending. Apache-2.0.
