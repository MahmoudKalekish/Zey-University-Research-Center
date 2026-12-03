# Feedback audit and proposed implementation

Date: 3 December 2026

## Status

**The recommended approach was approved and implemented in source.** This file preserves the original audit/design as historical context. For the actual delivered changes, final execution status, migration commands and acceptance checklist, use [FEEDBACK_FIXES_AND_TESTING.md](FEEDBACK_FIXES_AND_TESTING.md). Final runtime verification and application migration are deferred at the user's request. The original untracked `docs/CHATGPT_PROJECT_BRIEFING.md` has not been changed.

## Findings established from the repository

| Concern | Current evidence | Required action |
| --- | --- | --- |
| Duplicate account email | `User.email` is unique and registration lowercases/checks it. Exact duplicate registration should already return 409. Admin user creation/editing does not share that normalization; PostgreSQL string uniqueness is case-sensitive. The reported exact sequence has not yet been reproduced against the running database. | Add a regression test for the reported sequence, normalize every write path, enforce case-insensitive database uniqueness, inspect existing collisions without silently merging accounts. |
| Unverified ownership | Registration returns a JWT immediately. There are no email verification tokens or mail delivery service. | Require email verification before issuing sessions or accepting authenticated actions. |
| Separate account/profile email | Researcher self-edit accepts the general researcher schema, including email and active fields. Admin account changes do not synchronize an existing linked profile email. | Give researchers a restricted self-edit schema. Treat account email as authoritative for linked profiles. Verify any replacement account email before activating it. |
| Researcher login ID | Researcher has only its internal database ID; login accepts only an email. | Add an immutable, unique researcher number and support email-or-number login with the same password. |
| Researcher projects | Only admins can create projects; researcher workspace displays assigned projects. | Add researcher project submissions with server-assigned project numbers and admin review before public visibility. |
| Duplicate project content | Internal IDs and unique slugs already identify records. No deliberate duplicate-content policy or retry-safe submission API exists. | Separate permanent project numbers from duplicate submission detection. |
| Uncontrolled profile/application fields | Institution, department, position, affiliation, interests and keywords accept free text. Application keywords enforce lengths/counts, not subject relevance. | Replace categorical fields with admin-managed choices validated in the API. Remove free-entry keyword requirements from researcher forms. |
| DOI / ORCID | Both fields exist and are individually unique, but accept arbitrary strings. | Canonicalize, validate and link identifiers; normalize equivalent representations before checking uniqueness. |
| Demonstration records | Seed invents researcher ORCIDs and publication DOIs, as well as fictional scholarly content. | Remove fabricated identifiers and keep demo fixtures clearly distinguished from sourced real records. Never assign fictional papers to real doctors. |
| Catalogue | Publication filters omit valid publication types and hard-code years. Project filter omits planned/suspended. Area cards link to a selection the area page ignores, and its introduction claims five areas regardless of data. | Complete filters and implement meaningful area navigation with truthful counts/copy. |
| Input handling | Public list pagination accepts fractional/nonfinite numbers; enum/date filters are not comprehensively validated. Project/event dates have no chronology rule. | Validate query parameters and reject invalid date ranges with helpful 4xx responses. |
| Existing test failure | Client test run reports an unhandled missing `status.replaceAll` error in PublicationDocumentPanel during the draft-editor test. | Trace the response/mock contract, add a regression check and resolve the actual cause. |

These findings are from inspected source and test output. They are not an exhaustive penetration test or proof of the state of a deployed instance.

## Proposed design

### Approach

Recommended: keep React, Express, Prisma and PostgreSQL, and harden their existing boundaries. Use SMTP for both local testing and configured real delivery.

An external identity provider could handle verification but introduces another account system and migration dependency. Frontend-only validation cannot enforce ownership or concurrency safety. A custom browser-accessible production mailbox is inappropriate for ownership verification. The existing stack with a private local testing inbox fits the requested local demonstration and deployment path.

### Accounts, verification and email

- Normalize email with trimming and lowercase consistently across registration, login, admin changes, profile linking and verification. Do not strip dots or plus tags based on assumptions about providers.
- Enforce normalized uniqueness in PostgreSQL, including concurrent requests. Migration preflight must identify collisions and stop for an explicit resolution; do not delete or merge identities automatically.
- Registration creates an unverified visitor and sends a cryptographically random verification link. It returns a pending-verification response, not a session.
- Store only a hash of the verification token, with account/email binding and expiry. Consume tokens atomically once; invalidate superseded tokens. Provide rate-limited resend with a neutral response.
- Gate login and authenticated middleware on current active and verified account state. A token minted before verification must not bypass the gate.
- Use a configurable SMTP transport and a durable mail/outbox record so delivery failure does not lose approval or researcher-ID notification. Support retries and understandable delivery errors without exposing secrets.
- Add Mailpit to local Docker Compose: SMTP at `127.0.0.1:1025`, web inbox at `http://localhost:8025`. Local capture simulates delivery; it does not prove control of a real external inbox. Production uses configured real SMTP with TLS and no public testing inbox.
- Existing accounts must follow an explicit migration policy. Do not silently mark every existing account verified. Document how the existing administrator regains verified access without public privilege escalation.
- Keep administrator approval of researcher affiliation separate from email ownership verification.

### Researcher identity

- Allocate a permanent unique number, for example `ZURC-R-000001`, through a database sequence when provisioning a researcher profile. Backfill existing profiles deterministically without changing their internal foreign keys.
- Login accepts one identifier field: normalized account email or researcher number. Both require the account's password and verified/active status. ID knowledge alone grants no access.
- Resolve ID login only through the linked account, never by automatically claiming a matching unlinked public profile.
- Show the researcher number in the private workspace and admin management, and email it when researcher access is approved. Do not expose login numbers through the public directory by default.
- Restrict self-editing to appropriate profile content and validated classifications. Account identity, role, verification and activation are not researcher-controlled profile fields.

### Projects and duplicate submissions

- Assign every project a permanent database-generated unique number, for example `ZURC-P-000001`; retain internal IDs for relationships. A title edit does not change the number.
- Add researcher submission/create UI and ownership checks. Set the authenticated researcher as submitter/team member server-side. New researcher submissions stay pending until administrator review; applicants cannot publish projects directly or assign arbitrary privileged state.
- Add retry-safe creation using a request/idempotency key scoped to the submitting account. Repeated clicks/retries return the original project rather than creating another record.
- Compare normalized title/content and provide a useful duplicate warning or conflict. Use a defined exact duplicate policy for the same submitting researcher; similar titles across independent projects require administrator judgment, not automatic merging.
- Project numbers identify projects; they cannot establish that two descriptions represent different research. Do not invent RAiD or DOI registrations. RAiD integration remains optional institutional work.

### Controlled classifications and admin tools

- Add managed institutions, departments (linked to institution), positions and research topics; reuse existing research areas.
- Require active choices on create/update APIs, not merely in dropdown widgets. Department must belong to the selected institution. Disabled options cannot be newly selected.
- Admin can add, rename and retire choices. Preserve historical references when a choice is used; allow hard deletion only for unused choices. Show validation and dependency errors in the dashboard.
- Replace free-text interests/keywords with approved topics/areas in researcher-facing forms, or remove a keyword field where it duplicates area selection. Existing arrays may be retained temporarily for compatibility/search migration but are not a bypass for new arbitrary terms.
- Keep personal names, project/publication titles, biography, proposal, experience, objectives and abstracts as text with sensible limits and review. A dropdown cannot express original research. Do not pretend a minimum length proves scholarly quality or rejects all nonsense.

### DOI and ORCID

- DOI: optional for outputs without one. Accept supported DOI URLs and bare DOI strings, store a canonical value, reject malformed values, enforce case-insensitive uniqueness, and display `https://doi.org/...` links. Changing case or adding the resolver URL must not bypass duplicate checks.
- Offer Crossref metadata lookup with clear preview/confirmation, timeouts and failure states; do not overwrite entered work or silently claim every valid DOI is in Crossref. Never mint a DOI locally.
- ORCID: optional; accept bare IDs and official ORCID URLs, validate structure and checksum, store a canonical unique value and display an official profile link. Manual entry is self-reported, not authenticated ownership.
- Authenticated ORCID linking requires its OAuth flow and configured client credentials. Do not label an entered identifier as verified, or use it as account login without that flow.

### Real doctor and publication data

Requested names: Dr. Jalal Abdelhalim, Mirna Atieh, Nada Meskaoui, Ali El Moussaoui, Ali Kalakech, Yehia Al Rabih.

Confirm the intended university/faculty and identity matches before importing profiles. An official Lebanese University faculty council page lists Ali Kalakech and Yahia Rabih, but that alone does not establish that every supplied name belongs to the same faculty or establish their publication lists.

- Record source URLs and retrieval date for each imported fact.
- Import only supported affiliations, biographies and publication metadata. Leave unknown photos, emails, ORCIDs and DOIs absent.
- Do not create login accounts or send unsolicited email to sourced doctors. A directory profile is not authorization to create credentials for that person.
- Provide a non-destructive import/upsert path. Keep any destructive demo seed explicitly opt-in. Real people must not inherit fictional papers, projects, passwords or generated identifiers from the demo.

## Baseline checks actually run

| Command | Result |
| --- | --- |
| `npm test` | Failed overall. Server: 90 passed, 2 skipped. Client: 27 assertions passed, but one unhandled `PublicationDocumentPanel` exception makes the run fail. |
| `npm run lint` | Passed for server and client. |
| `npm run build` | Passed for server and client. |
| `docker compose ps` | Sandbox could not access the Docker daemon socket. No containers or databases were modified. |

The two skipped tests require explicit acceptance-test configuration and a dedicated disposable database. Do not enable them against the application database.

## Implementation order

1. Reproduce duplicate-email scenarios and add authentication/identity regression coverage.
2. Add safe migration/preflight, normalized uniqueness, verification, SMTP/outbox and local inbox.
3. Add researcher numbers, email-or-number login, notification delivery and restricted profile writes.
4. Add managed classification schema, admin controls and researcher-facing selections with server validation.
5. Add project numbers, researcher project submissions, review/ownership controls and retry protection.
6. Add DOI/ORCID normalization, validation, links and DOI metadata preview.
7. Import source-backed people/publications once identity scope is established; remove misleading demo identifiers.
8. Resolve baseline test error, input/filter/navigation issues and related regressions discovered in the affected flows.
9. Run automated checks and dedicated database acceptance tests, then exercise registration/email, researcher approval, project submission and admin workflows in the browser.
10. Update this file with actual changes, migration/setup commands, test results, limitations and manual testing instructions.

## Acceptance checklist for the completed implementation

These boxes remain unchecked until implementation and verification.

- [ ] Register once; submitting the same email with another name/password returns a clear conflict and leaves the first password unchanged.
- [ ] Case/whitespace variants and concurrent submissions cannot create a second identity.
- [ ] Registration grants no authenticated session before email verification.
- [ ] Wrong, expired, superseded and reused verification links fail safely; resend works and is limited.
- [ ] Existing-account/admin onboarding is documented and tested.
- [ ] Local verification email is visible in Mailpit; real SMTP configuration is documented separately.
- [ ] Researcher approval assigns exactly one unique permanent number and queues its email.
- [ ] Verified researcher can log in using email or number with the same password; another number with the wrong password fails.
- [ ] Inactive/unverified accounts and unlinked profiles cannot bypass account ownership checks.
- [ ] Researcher cannot change account email, role, active state, verification or researcher number through profile requests.
- [ ] Admin can manage dropdown choices; invalid/inactive choices and mismatched departments are rejected by direct API requests.
- [ ] Retiring a used choice preserves existing records.
- [ ] Researcher project submissions receive unique immutable numbers, remain non-public pending review, and cannot be edited by unrelated researchers.
- [ ] Double-clicks/retries do not duplicate projects; duplicate content produces a useful message.
- [ ] DOI URL/case variants resolve to a single unique value; malformed DOI is rejected and missing DOI remains supported.
- [ ] DOI lookup previews sourced metadata and handles not-found/network failures.
- [ ] ORCID checksum is checked; manually entered ORCID is never called authenticated.
- [ ] Real doctor records cite sources and have no fictional publications or fabricated identifiers.
- [ ] Complete filters and research-area navigation work; invalid query/date inputs produce helpful 4xx responses.
- [ ] Existing client exception is fixed; unit, integration, lint and build results are recorded accurately.
- [ ] Manual browser testing covers visitor, researcher and administrator workflows.

## Research sources

- OWASP email validation and verification: https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html
- OWASP email verification tests: https://wstg.owasp.org/latest/07-Identity_Management/05-Email_Address_Verification/
- Mailpit configuration and ports: https://mailpit.axllent.org/docs/configuration/
- Mailpit Docker setup: https://mailpit.axllent.org/docs/install/docker/
- RAiD project identifiers: https://documentation.raid.org/raid/raid-system-overview
- Crossref DOI construction, uniqueness and case: https://support.crossref.org/hc/en-us/articles/214669823-Constructing-your-identifiers
- Crossref bibliographic metadata quality: https://www.crossref.org/documentation/principles-practices/best-practices/bibliographic/
- ORCID identifier structure: https://support.orcid.org/hc/en-us/articles/360006897674-Structure-of-the-ORCID-Identifier
- Lebanese University official faculty council: https://www.ul.edu.lb/en/colleges-faculties-branches-council/324/326/
