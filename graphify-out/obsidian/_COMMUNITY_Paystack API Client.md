---
type: community
cohesion: 0.21
members: 14
---

# Paystack API Client

**Cohesion:** 0.21 - loosely connected
**Members:** 14 nodes

## Members
- [[InitializeTransactionInput]] - code - src/lib/paystack.ts
- [[InitializeTransactionResult]] - code - src/lib/paystack.ts
- [[POST()]] - code - src/app/api/webhooks/paystack/route.ts
- [[PaystackWebhookPayload]] - code - src/lib/validations/payment.ts
- [[VerifyTransactionResult]] - code - src/lib/paystack.ts
- [[getSecretKey()]] - code - src/lib/paystack.ts
- [[payment.test.ts]] - code - src/lib/validations/__tests__/payment.test.ts
- [[payment.ts]] - code - src/lib/validations/payment.ts
- [[paystack.ts]] - code - src/lib/paystack.ts
- [[paystackWebhookSchema]] - code - src/lib/validations/payment.ts
- [[route.ts]] - code - src/app/api/webhooks/paystack/route.ts
- [[validPayload]] - code - src/lib/validations/__tests__/payment.test.ts
- [[verifyTransaction()]] - code - src/lib/paystack.ts
- [[verifyWebhookSignature()]] - code - src/lib/paystack.ts

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Paystack_API_Client
SORT file.name ASC
```

## Connections to other communities
- 4 edges to [[_COMMUNITY_Enrollment & Payment Actions]]

## Top bridge nodes
- [[paystack.ts]] - degree 9, connects to 1 community
- [[route.ts]] - degree 6, connects to 1 community
- [[getSecretKey()]] - degree 4, connects to 1 community