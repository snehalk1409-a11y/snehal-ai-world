# Founder console database changes

The production Supabase migration was applied and tested. `founder-console.sql` is a sanitized deployment template: privately replace the two VERIFIED_FOUNDER placeholders with the confirmed founder account from Supabase Auth, then apply once to a fresh equivalent database. Do not commit private identity details, credentials or service keys. Apply `restrict-public-catalog.sql` second.

All privileged functions are in the non-exposed saw_admin schema; public RPC wrappers use SECURITY INVOKER. Direct table access is denied; users require a valid Auth session, and all administrative reads and writes require AAL2. Support staff have a narrower role than the founder. Test data and simulated sessions were rolled back.

Payments, credits, refunds and paid AI generation remain disabled. Manual ledger entries are bookkeeping only. Browser export history counts saved metadata, not all device exports. The budget setting is not a provider spending cap. Before enabling external AI/payment services, implement persistent job/credit accounting, a provider-enforced spending ceiling and signed payment-webhook verification under explicit owner approval.
