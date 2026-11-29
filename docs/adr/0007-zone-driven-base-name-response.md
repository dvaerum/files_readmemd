# ADR-0007: Zone-driven Base name response

Status: Accepted — follow-up to ADR-0004 and Phase 3 of `docs/improvements-plan.md`.

The Base name response was a literal `footer` branch in `ConfigController`,
while the admin template duplicated one block per Zone. A response-semantics
field in each Zone in `zones.json` now drives both admin rendering and the Base
name response. The four Zone spellings from ADR-0004 stay unchanged; the field
removed the last literal Zone token from controller code so future reviews do
not re-propose it.
