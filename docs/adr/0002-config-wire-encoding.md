# ADR-0002: Config wire encoding

Status: Accepted.

## Context

`occ config:app:set files_readmemd <key> --type=boolean` stores `1`, which the
frontend and templates do not recognize. The app's wire map already uses the
strings `true` and `false`, and filename lists are JSON arrays. PHP, Vue and the
browser CI harness all depend on that encoding.

## Decision

Keep the wire map string-valued: boolean-ish keys carry `true`/`false`, and
`fileslist_header` / `fileslist_footer` carry JSON arrays. `ConfigSnapshot`
parses stored values into typed booleans and Base name lists internally, but
the endpoint and initial state still emit the same string map derived from the
engine and Zone declarations.

## Consequences

- CI setup must keep using plain `--value=true` / `--value=false`, never
  `--type=boolean`.
- Frontend, template and harness read the same encoding; no migration layer is
  needed.
- A future switch to real booleans needs a new ADR and a coordinated frontend,
  template and harness change.
