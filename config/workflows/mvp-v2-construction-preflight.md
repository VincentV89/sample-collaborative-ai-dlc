# MVP v2 Construction Preflight

Run readiness checks from this stage's sandbox before Construction starts. Use the
approved scope and design to identify the planned toolchain. Run read-only probes
or use a temporary scratch copy for install, build and test commands. Put a time
limit on each command. Keep the checked-out repository untouched, avoid cloud
deployments, and omit credentials, private URLs and full environment dumps from
the evidence. Independent checks can run concurrently.

- `agent` — Record the CLI and model actually serving this turn. A successful
  turn demonstrates current access. It provides no guarantee of capacity for
  the rest of the workflow.
- `workspace` — Verify every attached repository has a readable checkout, that
  the scratch directory is writable, and that the tools the approved design calls
  for are available. Record versions and probe commands.
- `dependencies` — Use the repository's lockfile and package manager to perform
  a frozen install in scratch. For a greenfield repository, fetch a representative
  package from each registry the approved design expects to use, using a fresh
  cache so an offline cache hit cannot pass. Record the command and result.
- `project-verification` — Run available typecheck, build, unit and integration
  tests, and CDK synth when the repository defines them. Record each command and
  result. Use `deferred` only when the commands or manifests do not exist yet.
- `aws-emulator` — When the project configures an AWS emulator, run its local
  smoke check and verify the configured services respond. Use `deferred` when
  there is no emulator configuration yet. Never use real AWS endpoints as a
  fallback.

Write one artifact using `create_artifact`, with ID and type
`mvp-v2-preflight-report` and title **Construction Preflight**. Include a concise
summary and a fenced JSON block whose root is an object with a `checks` array.
Each entry has `id` (one of the five IDs above), `status` (`pass`, `fail` or
`deferred`) and nonempty `evidence` (the command, exit result, or specific
reason for deferral). If a probe cannot run or fails, record it as `fail`. Preserve
the actual failure and identify a next action. Do not ask the user a question
or change an approved requirement to make a check pass.
