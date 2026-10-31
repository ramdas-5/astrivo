# 13 — Security, privacy, trust and moderation

## Threat model
Assets: accounts, private Hub data, message histories, permission grants, media rooms/tokens, attachments, invited member access, infrastructure credentials and moderation records. Attackers include unauthenticated users, malicious Hub members, stolen sessions, spambots and compromised integrations. Treat browser and client events as untrusted.

## Required controls
### Authentication
- Must use maintained auth solution with server-side sessions and secure cookies (`HttpOnly`, `Secure` in production, appropriate `SameSite`).
- Must store passwords using modern adaptive hashing if password login is implemented; never store plaintext or reversible passwords.
- Must use one-time, expiring password reset/email verification tokens stored hashed; prevent account enumeration.
- Should provide OAuth/passkeys/MFA using provider-supported flows; test account linking carefully.
- Must revoke sessions on explicit logout or security action; review token rotation/expiry.

### Authorization
- Must deny by default and check each HTTP endpoint, WebSocket subscription/event, media token issuance, signed attachment URL and job trigger.
- Must validate Hub/room relationships and resource membership in database queries.
- Must prevent privilege escalation in role editing, member role assignment and ownership transfer.
- Must invalidate socket and LiveKit access promptly after ban/kick/role/room changes.
- Must never grant platform operators unrestricted reading access to DMs by default.

### Web security
- Must use HTTPS/WSS, restrictive CORS/origin checks, CSRF defenses appropriate to auth strategy, secure headers and CSP where feasible.
- Must use parameterized SQL/ORM queries; never interpolate untrusted SQL.
- Must sanitize or safely render message formatting; no arbitrary HTML execution, URL javascript scheme, unsafe iframe or unvalidated embeds.
- Must validate all request/event payloads with bounded length, nesting and rate limits.
- Must restrict file types, sizes and storage paths; use signed upload/read links and scan/quarantine before availability.
- Must store secret credentials only in environment/secret manager, not frontend bundles.

### Abuse / moderation
- Must allow reporting content/users in relevant surfaces; apply rate limits and moderation workflow.
- Must record bans, kicks, timeouts, role changes, invite revocations in protected audit log.
- Should provide blocked-user filtering and limited unsolicited DM ability.
- Should use progressive anti-spam controls and invitation creation throttles; prevent enumeration of private Hub membership.
- Must restrict moderators to Hub-scoped content authorized by policy.

### Privacy / data lifecycle
- Must publish a truthful privacy policy before public deployment reflecting actual storage, processors and retention.
- Must minimize personal data, diagnostics and media metadata; do not log message bodies/token values by default.
- Must document access-control-aware export/deletion processes and retention schedule.
- Must not silently record, transcribe, train AI on or send messages/media to third parties without appropriate notice/consent and policy basis.
- Must respect Invisible/DND presence and user blocking consistently across surfaces.

## Encrypted transport vs end-to-end encryption
TLS/WSS, SRTP/WebRTC and encrypted databases are important but are **not the same** as end-to-end encrypted persistent chat. Do not market E2EE unless implemented with separately reviewed message/key-management design, support for device changes, recovery, authorized membership changes, compromised-device handling and meaningful security tests. Media E2EE is a distinct feature and may limit recording or server-side processing.

## Rate-limit categories
Registration/login/reset, invitation acceptance and creation, message sends, message edits/reactions, attachment presigns, room creation, account search, report submission, and media token issuance. Limits should be configurable, use Redis or equivalent multi-instance-aware storage, and respond with safe `429` and retry guidance.

## Monitoring and incident response
- Must log request ID, operation, status, redacted actor/resource IDs, timings and error code.
- Must alert on repeated forbidden access, failed auth waves, high error rate, media token anomalies and storage scan failures.
- Must document emergency key rotation, forced logout, permission incident containment and data recovery.
- Should conduct dependency audit, secret scanning and access control penetration checks before opening the product publicly.

## Security QA matrix
| Scenario | Expected result |
|---|---|
| Unknown room ID or user outside Hub | No message history, no socket subscription, no media grant |
| Role assignment above actor authority | Rejected and audit event recorded |
| Expired/revoked invite | Join rejected; usage not incremented incorrectly |
| Password reset token replay | Second attempt rejected |
| XSS payload in chat | Rendered inert, not executed |
| Forged client event | Schema/authorization denial |
| Private attachment URL access by outsider | Denied / scoped URL not issued |
| User banned during live voice | App access invalidated and media participation revoked |
| Missing auth cookie | No protected data rendered in server response |
| Cross-Hub ID guessing | No resource leak |
| Logs inspected | No credentials, raw private messages or tokens |
| Browser permission rejected | UI explains; no false published state |

## External standards
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP WebSocket Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- GDPR/India DPDP or other applicable laws depend on user base, operator location and deployment; seek current professional review before claiming legal compliance.
