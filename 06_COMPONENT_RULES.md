# 06 — Component specifications and state contracts

## Design intent
Make every Astrivo component usable, predictable, accessible and consistent with the **Pressed Signal** token set.

## Universal requirements (all components)
- **Must** use semantic colors and typography from `05_DESIGN_FOUNDATIONS.md`; no raw hex or ad hoc spacing.
- **Must** document and implement seven states: **default, hover, focus-visible, active, disabled, loading, error**. For noninteractive components, mark a state *not applicable* with rationale; provide error/loading wrappers if data-bound.
- **Must** support keyboard, pointer and touch operations appropriate to control function; hover-only access is forbidden.
- **Must** manage focus on dialogs, menus and dynamic updates, announce important errors, and expose correct names/roles/values.
- **Must** support long content (wrapping, truncation with access to full text), overflow (scroll containment) and empty-state presentation.
- **Should** maximize reuse of accessible primitive components and shared style variants.

## Shared seven-state visual behavior
| State | Required contract |
|---|---|
| Default | Semantic border/surface/text, clear role and label. |
| Hover | Pointer feedback that does not hide meaning; no essential hover-only content. |
| Focus-visible | Visible high-contrast 2px ring, not clipped by parent or sticky layers. |
| Active | Distinguishable pressed surface / selection indicator; do not confuse pressed with selected. |
| Disabled | Cannot activate; explain unavailable state when practical; disabled contrast exceptions do not justify hidden meaning. |
| Loading | Shows in-progress feedback, prevents duplicate destructive submission, retains layout/focus. |
| Error | Exposes text explanation plus corrective action; form fields use `aria-describedby`/`aria-invalid`. |

## Component inventory and anatomy

### 1. Button / IconButton
- Anatomy: `<button>`, optional leading icon, descriptive label, optional spinner, focus ring.
- Variants: primary (`accent`/`on-accent`), secondary (`surface`), quiet, destructive.
- Keyboard: Enter/Space activate. Pointer: click. Touch: >=40px preferred. Icon-only must have accessible name.
- Default/hover/active: use pressed/raised token treatments. Focus-visible: visible ring. Disabled: native disabled where appropriate. Loading: spinner + disabled duplicate action. Error: inline/adjacent error message.
- Edge: wrap long labels without cutting off; no ambiguous `Go`, `Click`, `Here`.

### 2. TextField / SearchField / PasswordField
- Anatomy: visible label, hint, input, optional reveal/clear control, error text.
- Variants: text, search, password, email, numeric if appropriate.
- Keyboard: standard input, Esc clears only when advertised. Pointer/touch: focus and selection work.
- Default/hover: clear boundary. Focus-visible: full control focus indication. Active: text cursor. Disabled: explain. Loading: validation indicator only if asynchronous. Error: linked text and `aria-invalid`.
- Edge: paste, IME composition, autofill, 200% zoom, lengthy values, mobile keyboards.

### 3. TextArea / MessageComposer
- Anatomy: editable composer, attachment action, emoji control, send button, length feedback.
- Default/hover/focus/active: semantic background, readable cursor, explicit focus state; disabled when no permission, loading/pending acknowledgment visible, error shows retry without losing draft.
- Keyboard: Enter sends by default; Shift+Enter newline; respect IME composition; allow configurable preference. Touch: send button and multiline input.
- Must not replace unsent draft on reconnect or silently claim sent when offline.

### 4. HubRailItem
- Anatomy: icon/avatar, unread indicator, accessible Hub name, selected marker, tooltip.
- States: default, hover tooltip, focus ring, active selected marker, disabled permission-restricted, loading skeleton, error avatar fallback.
- Keyboard: Tab/arrow navigation if implementing a roving-focus list; Enter opens. Touch: tap opens, tooltip not required for essential names.
- Edge: many Hubs scroll within rail; keyboard access and visible selected Hub remain intact.

### 5. RoomNavItem and CategoryDisclosure
- Anatomy: icon, name, optional unread count, voice users, action menu.
- States: default, hover, focus, active/current, disabled/hidden when unauthorized, loading skeleton, error retry.
- Keyboard: disclosure Space/Enter; arrow-key navigation only if implemented consistently. Touch: expandable hit area.
- Edge: very long room names truncate with accessible full label; keep unread status accessible.

### 6. MessageRow / ReplyPreview
- Anatomy: author avatar/name, timestamp, content, edited marker, reactions, actions, thread/reply context.
- Default: readable content; hover: actions appear *also on keyboard focus*; focus-visible: message action toolbar focus; active: target highlight; disabled: actions hidden/disabled with reason; loading: pending message visibly marked; error: failed message + retry/remove.
- Keyboard: reachable actions, menus with Escape/arrow navigation per primitive. Pointer/touch: contextual action menu must be tappable.
- Edge: long URLs and code wrap/scroll safely; no executable HTML; screen reader reading order author, time, content, status.

### 7. ReactionChip / Mention / Badge
- Anatomy: emoji/text, count, selected state/accessible meaning.
- States: all seven via shared contract; disabled when cannot react; loading optimistic reconciliation; error rollback and notification.
- Keyboard: Space/Enter toggle; touch target padded despite small visual chip.
- Edge: counts overflow safely; mention does not reveal hidden users.

### 8. Avatar / PresenceIndicator
- Anatomy: image or initials, accessible name, availability with text alternative.
- States: default fallback, hover profile reveal if available, focus only if interactive, active selection, disabled blocked/deleted, loading placeholder, error image fallback.
- Never use presence color alone; respect Invisible privacy. Avoid broadcasting actual activity when invisible.

### 9. MemberList / ParticipantCard
- Anatomy: avatar, name, role/status, optional voice/camera indicators, authorized actions.
- States: normal, hover/focus toolbar, active selected, disabled restricted action, loading skeleton, error reconnect notice.
- Keyboard: lists navigable without pointer; contextual menu and moderation actions reachable. Touch: long-press may enhance but never be sole access.
- Edge: virtualization must preserve screen-reader discoverability and focus management.

### 10. VoiceControlBar
- Anatomy: connection state, microphone, camera, screen-share, device menu, leave.
- States: default, hover label, focus ring, active published/muted status, disabled permission/device denied, loading connecting, error retry/toast + details.
- Keyboard: controls reachable in stable order; optional shortcuts must be documented, avoid overriding browser/editor shortcuts. Touch: large distinct targets.
- Critical: controls reflect actual SDK track status, not merely UI toggles. Leave action must explicitly end participation.

### 11. VideoTile / ScreenShareTile
- Anatomy: video content, participant name, speaking/mute indicator, overflow actions.
- States: default identity placeholder when no track; hover actions, focus ring for controls, active speaker border, disabled video-off state, loading connecting placeholder, error track unavailable.
- Keyboard/pointer/touch: pin/unpin and layout actions accessible by button. Alt alternatives for static avatars; video accessibility labels for participant identity.
- Edge: portrait, landscape, off-screen tiles, bandwidth fallback, changing participant count.

### 12. Modal / Dialog / ConfirmDialog
- Anatomy: heading, description, content, explicit cancel/confirm, close control.
- States: default, hover button states, focus trapped & visible, active submit, disabled invalid, loading prevents duplicate action, error remains open with recovery.
- Keyboard: Escape closes if safe, Tab trapped, focus restored on close. Pointer/touch: no backdrop-only closure for destructive dialogs.
- Edge: small mobile viewport scrolls dialog content, primary action stays reachable.

### 13. ContextMenu / Dropdown / Select
- Anatomy: trigger with label, popup items, checked/selected state and separators.
- States: default, hover, focus-visible, active selected/open, disabled item, loading list, error empty/retry.
- Keyboard: Enter/Space open, arrows navigate where pattern requires, Escape closes, return focus. Touch: tap triggers; no hover dependency.
- Edge: popup collision, viewport and clipped containers handled with portal/positioning primitive.

### 14. Tabs / SegmentedControl
- Anatomy: tablist, tab, tabpanel with stable labels.
- States: default, hover, focus, active/selected, disabled, loading panel, error panel.
- Keyboard: conventional arrow navigation, Home/End if supported, correct `aria-selected`/`aria-controls`.
- Edge: overflow with scroll not text clipping; panel change does not unexpectedly lose draft.

### 15. Toast / Banner / InlineAlert
- Anatomy: status icon, concise text, optional remedy, dismiss action.
- States: default, hover pauses timeout if relevant, focusable actions, active, disabled action, loading progress, error explicit recovery.
- Announce via appropriate `role=status` or `role=alert`; do not auto-dismiss critical errors before they can be read.
- Edge: stacking/collision with voice dock, reduced motion, no message body leak in OS notifications.

### 16. InviteCard / InviteForm
- Anatomy: link/code, expiry, remaining uses, copy/create/revoke actions.
- All states per shared contract; loading during creation, error clear explanation, disabled if no permission.
- Keyboard copy button, touch copy, expiry text; never expose live secrets in public logs.

### 17. FileUpload / AttachmentCard
- Anatomy: file picker, type/size hints, progress, name, remove/retry actions.
- All states per shared contract: drag hover indicator, keyboard picker, uploading, scanning, complete, failed; scan error must block sharing.
- Touch: use ordinary file picker. Handle duplicate filenames, oversized files, cancellation and object URL cleanup.

### 18. Table / PaginatedList / Skeleton / EmptyState
- Anatomy: accessible heading, data rows, action column, sort/pagination, informative empty state.
- States: default, hover row, focus-visible row actions, active selection, disabled unavailable actions, loading skeleton, error retry.
- Empty list is not an error; skeleton must preserve layout, and pagination must use accessible status.
- Edge: tables turn into lists/cards on narrow widths where needed; not a horizontal-scrolling whole page.

## Layout and responsive behavior
- Desktop >= 1100px: optional context panel; 720–1099px: collapse context panel; <=719px: one primary content area, drawers for Hub/room navigation; avoid fixed elements covering composer.
- These are design breakpoints subject to real device testing; use CSS container queries where possible for individual components.
- Chat must keep composer reachable when on-screen keyboard appears; voice dock must not cover send/leave controls.

## Accessible measurable acceptance checks
- [ ] All actionable controls operable with keyboard only, in logical order.
- [ ] Focus ring visible on every interactive component, including overflow menus and media controls.
- [ ] Each button/input has accessible name and correct role/state.
- [ ] User-facing form errors are announced and connected to fields.
- [ ] Dialog traps focus, closes appropriately and restores prior focus.
- [ ] All normal text >= 4.5:1, large text and necessary UI indicators >= 3:1.
- [ ] At 320px width and 200% zoom, essential interactions work with no inaccessible overlay.
- [ ] Pointer and touch workflows do not rely solely on hover or long-press.
- [ ] Long messages/filenames and empty lists behave without clipping critical actions.
- [ ] Loading/error/disabled states are tested for every reusable component family.

## Anti-patterns and migration notes
- **Prohibited:** icon-only buttons without accessible labels; pure-neumorphism low contrast; hover-only message actions; `outline: none` without replacement; dead-end demo clicks; giant scroll-trapping sidebars; color-only unread states; toasts replacing persistent form errors; fake video tiles claimed as connected.
- When converting older components, replace literal colors, padding and radii with semantic tokens, centralize state handling and add interaction tests before visual refinements.
