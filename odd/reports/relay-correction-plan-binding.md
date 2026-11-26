# Provider defect report — correction-plan capture rejects the collectBinding its own STATUS emitted

Draft for `Gentleman-Programming/gentle-ai`. Prepared from a scrubbed transcript; no project
paths, repository names, usernames or source contents are included.

## Summary

During a `correction_required` review, `gentle_review_capture` with the `correctionLines` plan
rejects the exact `collectBinding` returned by the preceding `gentle_review` STATUS with
`capture-binding-rejected` / "collectBinding is missing or stale for current STATUS", three times,
with no state change in between. The refusal is not caused by the candidate: it reproduces with the
candidate tree byte-identical to the frozen `initial_review_tree`.

## Environment

- Client: Pi + gentle-pi, provider bundle `1.6.0`, contract `gentle-ai.review-integration/v2`
- Native build at failure time: `gentle-ai 4.6.0` (assets directory `.gentle-ai/v4.6.0`)
- Native build now installed (after `gentle-ai sync --agent pi`): `gentle-ai 5.0.0`
- Not yet re-tested on 5.0.0; the report describes the 4.6.0 observation.
- Node `v24.18.0`, `Darwin arm64`

## Observed sequence

1. `gentle_review start` with `{"mode":"ordinary","lenses":["risk","resilience","reliability"],
   "baseRef":"<40-hex commit>","committedOnly":true}` → lineage `review-…`, tier `high`,
   `original_changed_lines` 1941, `correction_budget` 200, state `reviewing`.
2. Reviewer group captured (3 slots, `pi_host_relay`) → `provider_refuter_required`.
3. Refuter captured → closure `correction_required`, four CRITICAL candidate-caused findings
   (all one root cause), so one bounded correction applies.
4. `gentle_review status` → `next_transition.kind: "collect"`,
   `reason_code: "correction_plan_required"`, one input:
   `name: "correction_lines"`, `captureOperation: "review.capture-correction-plan"`,
   `schema: "https://gentle-ai.dev/schema/review-correction-plan/v1"`, arguments
   `--lineage`, `--expected-revision`, `--target`, `--repository-context`, `--request-hash`,
   submission values `[{slot:"correction_lines", domain:"positive_correction_lines", minimum:1,
   maximum:200, substitutionLocation:5}]`.
5. `gentle_review_capture` with that exact canonical binding and `correctionLines: 121` →
   `{"outcome":"capture-binding-rejected","reason":"collectBinding is missing or stale for current
   STATUS","mutation_performed":false,"mutation_outcome":"none"}`.
6. Repeated after a fresh `gentle_review status` with the identical binding → identical rejection.
7. Reverted the candidate to the frozen `initial_review_tree` (git revert, tree byte-identical to
   the reviewed one), re-ran STATUS, confirmed `next_transition` and `request_hash` unchanged, and
   the same binding was rejected again. The opaque values stayed stable across every STATUS call:
   `request_hash` and `expected-revision` constant, `repository-context` handle constant.
   Only the top-level `target_identity` moved (current candidate tree vs
   `authority_target_identity`), which `selectExactReviewCapture` already tolerates for
   correction plans.

The correction itself was applied and verified by the client outside the review lifecycle; the
lineage stayed `correction_required` and was never approved.

## Suspected cause (code reading, not instrumented)

`selectExactReviewCapture` compares the canonical JSON of the submitted binding against the
canonical JSON of the inputs of a STATUS **re-derived inside the capture**:

```ts
const matches = (status.nextTransition.collect?.inputs ?? [])
  .filter((input) => canonicalReviewCaptureBinding(input) === canonicalBinding);
if (matches.length !== 1) return captureBindingRejected(
  "collectBinding is missing or stale for current STATUS");
```

That re-derivation happens in `prepareCaptureContext`, which builds its selector differently from
the path that minted the binding shown to the caller:

```ts
const routes = canonicalBindings.map((b) => readRetainedNativeCaptureRoute(retainedUntrackedSelections, b));
const baseRef = trustedNativeCaptureBaseRef(retainedRoute, candidateViews, cwd, lineageId);
const freshStatus = () => negotiatedStatusForHostTransport(nativeReviewCli, {
  cwd, lineageId,
  ...(baseRef === undefined ? {} : { baseRef, committedOnly: true }),
  ...readRetainedNativeUntrackedSelection(retainedUntrackedSelections, cwd, lineageId),
}, retainedUntrackedSelections, cwd);
```

Two ways the selector diverges, both consistent with the observation:

- `readRetainedNativeCaptureRoute` looks the route up **by binding**, so a slot that was never
  captured successfully has no retained route and falls back to
  `trustedNativeCaptureBaseRef(undefined, candidateViews, …)`, which yields `undefined` when the
  candidate view projection is absent. A dropped `baseRef`/`committedOnly` changes the projection
  and therefore `repository-context` and `expected-revision`.
- `readRetainedNativeUntrackedSelection` reads under `workspaceRoot + lineageId`, while an untracked
  selection resolved during `inspect` is retained under the pre-lineage key
  (`nativePreLineageCandidateIdentity`). The capture side then derives STATUS without
  `--untracked-scope`/`--expected-untracked-inventory`, changing the repository-context digest.

Either divergence makes the opaque tokens inside the correction-plan input differ from the ones the
caller received, so exact canonical equality can never hold for this slot, no matter how faithfully
the caller copies the binding.

## Why the tests do not catch it

`tests/review-controller-native-routing.test.ts` drives correction-plan captures with a mocked
native adapter that returns the same STATUS for the status call and for the capture's internal
re-derivation, so the two derivations can never disagree. The failing combination is
"correction-plan slot + selector retained under a different key or not retained at all".

## Expected vs actual

- Expected: a `collect` transition the caller can satisfy by submitting its own canonical binding,
  as happens for the reviewer group and the refuter slot on the same lineage.
- Actual: the correction-plan binding is unsatisfiable; the only offered correction route is
  permanently rejected, so the lineage cannot be closed by the caller.

## Impact

A live `correction_required` authority cannot be completed after a genuine, confirmed correction.
The candidate cannot be approved, and the pre-delivery guard keeps that committed range
undeliverable until the lineage is abandoned, which discards a refuter-confirmed finding set and
forces a full re-review. Nothing about the finding or the fix requires that cost.

## Suggested fix direction

Derive the capture-time STATUS through the same selector resolution that produced the offered
bindings (or retain the lineage-scoped untracked selection and a per-slot route at START, not only
after a successful capture), and add a regression test whose mocked status is derived twice with a
changed projection so the two derivations can differ.
