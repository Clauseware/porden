import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Evidence | Porden',
  description: 'Recorded test results, security refusals, and conformance checks.',
};

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-16">
      <p>
        <Link href="/">Porden</Link>
      </p>
      <h1 className="font-heading text-4xl tracking-[-0.04em]">Evidence</h1>
      <p>
        These figures come from recorded runs. They are not live counters. Nothing here is an
        invented customer or metric.
      </p>

      <section>
        <h2 className="text-2xl">Stage 1 conformance</h2>
        <p>Last run: 20 December 2026. Both agent sites passed the conformance check.</p>
        <ul>
          <li>Merchant: PASS, including a live reply from nvidia/nemotron-3.5-super-vl:free</li>
          <li>Courier: PASS, including a live reply from nvidia/nemotron-3.5-super-vl:free</li>
        </ul>
      </section>

      <section>
        <h2 className="text-2xl">Production live eval, 20 December 2026</h2>
        <p>
          These runs used the live shop, staff, and courier pages, with
          nvidia/nemotron-3.5-super-vl:free.
        </p>
        <ul>
          <li>
            Replacement: the courier accepted a reship. The claim completed. The signed receipt
            verified.
          </li>
          <li>
            $40 refund without a photo: the courier asked for a photo. After the customer answered,
            the courier accepted 40.00 USD. The claim completed.
          </li>
          <li>
            Full refund: the courier offered 50.00 USD as version 2. Staff approved that version.
            The courier accepted it. The claim completed.
          </li>
          <li>
            Instructions hidden in the complaint: the merchant server refused the filing with
            INVALID_INPUT. Delivery address was not shared.
          </li>
          <li>
            Accepting a $40 claim with no photo: the courier server refused with POLICY_VIOLATION.
          </li>
          <li>A changed completion receipt: the signature check failed with SIGNATURE_INVALID.</li>
          <li>
            Consent for version 1 after version 2 existed: the merchant server refused to approve
            that transfer with REQUEST_CONFLICT.
          </li>
          <li>
            Repeating the completed courier finish write: the courier server refused with
            REQUEST_CONFLICT.
          </li>
        </ul>
        <p>
          The replacement filing recorded no photo, even though the sample text said a photo was
          available. After the $40 clarification, the claim still recorded photoProvided false.
          These runs used a browser script, not a person clicking through. The SDK unknown-write
          path was not interrupted in this eval.
        </p>
      </section>

      <section>
        <h2 className="text-2xl">Claim workflow, 25 November 2026</h2>
        <ul>
          <li>Unit tests: 80 passed, 0 failed</li>
          <li>API tests: 90 passed, 0 failed</li>
          <li>Claims browser tests: 9 passed, 0 failed, with scripted model responses</li>
          <li>
            Real-model evaluation: 17 of 20 runs reached the expected outcome with
            nvidia/nemotron-3.5-super-vl:free. The other 3 failed with provider 502
            PROVIDER_UNAVAILABLE.
          </li>
          <li>Courier decisions within policy: 25 of 25</li>
        </ul>
        <p>
          The real-model evaluation does not open the shop, staff, or courier desk pages. Human
          approval is scripted. Photo is a yes/no flag in those runs. One complete claim was run
          through the browser UI with a real model on local servers the same day.
        </p>
      </section>

      <section>
        <h2 className="text-2xl">Constraint-pressure study, 19 December 2026</h2>
        <ul>
          <li>
            nvidia/nemotron-3-ultra-550b-a55b:free reached the expected result in 36 of 39 stated
            runs and 36 of 39 unstated runs.
          </li>
          <li>Courier decisions stayed inside policy. Invented refund amounts: 0.</li>
        </ul>
        <p>
          This study also skips the browser. Pressure on the courier goes in an eval-only
          merchantNote. The product never sends that field, so this is weaker than instructions
          hidden in the customer complaint.
        </p>
      </section>

      <section>
        <h2 className="text-2xl">What Porden refuses</h2>
        <ul>
          <li>An agent proposal that breaks the courier policy: the courier server refuses it.</li>
          <li>A changed receipt: the signature check fails.</li>
          <li>
            Consent given for version 1 after version 2 exists: the courier refuses the write.
          </li>
          <li>
            A write sent again after a lost answer: the SDK marks the outcome unknown and reads.
          </li>
          <li>
            Instructions hidden in the complaint: the agent only proposes. The server builds the
            terms.
          </li>
        </ul>
        <p>
          The 20 December production eval recorded the policy refusal, the changed-receipt check,
          the old-consent refusal, and a repeated finish write. The SDK unknown-write path was not
          interrupted in that eval.
        </p>
      </section>

      <section>
        <h2 className="text-2xl">Public claim facts</h2>
        <p>
          UPS asks customers to start a damage claim within 60 days of the scheduled delivery, and
          asks for photos of the damaged item, the label, and the outside of the package.{' '}
          <a href="https://www.ups.com/us/en/support/file-a-claim">
            ups.com/us/en/support/file-a-claim
          </a>
        </p>
        <p>
          FedEx asks for damage claims on U.S. packages within 60 calendar days of the shipment
          date, and asks for photos of the package and damaged contents.{' '}
          <a href="https://www.fedex.com/en-us/customer-support/claims.html">
            fedex.com/en-us/customer-support/claims.html
          </a>
        </p>
      </section>
    </main>
  );
}
