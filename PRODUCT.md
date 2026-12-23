# Porden

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Teams whose agents make agreements with another organization's agents: claims, quotes, procurement, freight.

A judge evaluating the Open Agentic Web Challenge completes the judged demo on two fictional business sites. A customer reports a damaged parcel. The shop and courier sites record the exact claim version and signed receipt.

## Product Purpose

Porden is infrastructure for agreements between AI agents in different organizations. The customer reviews the exact fields before the claim leaves the shop. The receiver accepts or refuses. Porden signs a receipt for each step. Anyone can verify that receipt against published keys.

Success is a completed claim whose agreed version, approval, and receipt can be checked without trusting either site's prose.

## Positioning

The courier can counter-offer. That becomes version 2. Approval of version 1 does not carry over. Consent given for version 1 is refused once version 2 is current.

## Operating Context

Two fictional businesses use Porden. A judge completes the flow on those two sites.

- **Wren & Ash** is a small homeware shop. A customer reports a damaged vase. The shop's agent drafts and submits the claim after the customer reviews the shared fields.
- **Redwharf Couriers** is a regional parcel courier. Its claims desk reviews the claim against its own policy. It can accept, ask a question, or make a counter-offer.

Porden is the layer underneath, as a shop uses a payment provider. The Porden site is the product site, docs, SDK, and evidence. It is not required to finish the demo.

## Capabilities and Constraints

- Keep the damaged-parcel claim.
- No invented customers, logos, users, or metrics.
- No custom domain, Otari sign-in, or NANDA registration in this pass.
- Shop and courier each have their own token set. Porden keeps its dark identity.
- The Porden site is supporting evidence, not a required step in the judged path.
- Interviews, video, posts, and deploy stay with the human.

## Brand Commitments

- Porden keeps the dark identity in `apps/brand.css`.
- Wren & Ash uses `apps/wren.css`.
- Redwharf Couriers uses `apps/redwharf.css`.
- Business names are Wren & Ash and Redwharf Couriers.

## Evidence on Hand

Recorded Stage 1 conformance, the 20 December 2026 production live eval, security refusals, earlier claim-workflow counts, and public UPS and FedEx claim facts live on the Porden `/evidence` page. Do not invent customers, quotes, or metrics.

## Product Principles

- Agents propose. Servers enforce.
- The customer reviews one exact set of shared fields.
- Old consent does not carry over after the terms change.
- Unknown writes stay unknown until a read reconciles them.
- The judged path is the two business sites, with Porden underneath.
