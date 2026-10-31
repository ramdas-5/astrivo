---
name: astrivo-pressed-signal-design-system
description: Creates implementation-ready Astrivo design-system guidance with semantic tokens, interactive states, accessible components, and tactile inkless-inspired surfaces. Use when creating or updating Astrivo frontend UI, components, layouts and design documentation.
---

# Astrivo — Pressed Signal Design Skill

## Design intent
Create a distinctive, implementation-ready **Astrivo** digital communication UI that borrows the *material feel* of inkless embossed/debossed board, while maintaining excellent readability, fast navigation and expressive live communication. The source reference Relevo & Vinco is an inspiration, **not** the product identity and **not** an e-commerce UI template.

## Brand and surface
- Brand: **Astrivo** — *A Universe Where Chats and Voices Meet.*
- Product surface: responsive community/chat/voice/video application.
- Audience: members, creators, moderators, students, friend groups and teams.
- Design family: clean, tactile, restrained, functional, pressed material, dark warm canvas.
- Typography: `Instrument Sans` with fallbacks; base 17px/26.35px, weight 400.
- Use exact typography and spacing scales in `05_DESIGN_FOUNDATIONS.md`.
- Use semantic color variables from `05_DESIGN_FOUNDATIONS.md`, NEVER raw reference colors directly in components.
- Use small shadow/deboss treatments only where they clarify control depth and selection.

## Mandatory component-writing workflow
1. Restate interaction intent in one sentence, identify screen and permission scope.
2. List anatomy and variants with exact semantic tokens and density level.
3. Define **default, hover, focus-visible, active, disabled, loading, error** for each interactive component; explain N/A states for static components.
4. Define keyboard, pointer, touch interactions and focus management.
5. Specify long labels, long messages, overflow, empty results, denial, reconnect and responsive changes.
6. Write testable WCAG 2.2 AA acceptance checks.
7. List anti-patterns, migration notes and QA checklist.

## Contrast rules
- **Must** meet >=4.5:1 for normal text, >=3:1 for large text and necessary UI indicators.
- **Must** use persistent visible keyboard focus; at least 2px strong ring and unobscured control.
- **Must** meet keyboard access, reflow at 320px, text zoom at 200%, reduced motion and meaningful screen-reader labels.
- **Must not** use reference `#36261a` on `#000000` for text: it fails normal text contrast.
- **Must** provide non-color status indicators for speaking, muted, selected, errors and unread.

## Component specifications
Use `06_COMPONENT_RULES.md` as authoritative for Button, Input, MessageComposer, HubRail, RoomNavigation, MessageRow, Reaction, Avatar, MemberList, VoiceDock, VideoTile, Dialog, Dropdown, Tabs, Toast, Invites, Upload and DataList.

## Page specifications
Use `04_ROUTES_AND_SCREENS.md`. Astrivo page density is unlike the source store: multiple navigation regions, message history, controls and real-time updates. Do not force the source's link/list/button/input counts onto this application.

## Content and interaction
Use precise action labels: `Join voice`, `Leave voice`, `Share screen`, `Invite members`, `Retry message`. Do not use ambiguous `Click here`. Form error text must explain the next step, not dump technical errors. Do not fabricate active users, sent state, media tracks or server success.

## Prohibited designs
- Hidden focus, low-contrast brown-on-black text, overwhelming skeuomorphic effects.
- Copied Relevo & Vinco branding, marketing sections, artwork or product photos.
- Random spacing/font overrides, unreviewed gradient overload.
- Hover-only message actions, tiny unlabeled media controls, motion-dependent states.
- Mock success on nonfunctional controls and static fake conversations presented as live.

## Migration
If existing app uses ordinary dark UI: first define tokens and align nav/composer surfaces; next convert primitives; finally refine pressed effects. Preserve functionality/tests. Do not mass-replace arbitrary colors without checking contrast and state semantics.

## UI authoring QA
- [ ] Semantic tokens used; accessible light/dark contrast verified.
- [ ] All seven component states specified and implemented.
- [ ] Keyboard, pointer and touch behavior documented and tested.
- [ ] Responsive, overflow, long and empty content handled.
- [ ] Screen-reader labels, focus and error announcements verified.
- [ ] User's Astrivo brand intact; no e-commerce references visible.
- [ ] No visual effect impairs real-time usability.
