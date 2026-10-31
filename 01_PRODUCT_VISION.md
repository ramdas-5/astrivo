# 01 — Product vision and context

## One-sentence intent
**Astrivo is a reliable, secure digital universe where communities connect naturally through text, voice, video and shared presence.**

## Product identity
- Name: **Astrivo**.
- Tagline: **A Universe Where Chats and Voices Meet.**
- Type: web-first real-time communication and community platform.
- Core object: **Hub**, a customizable community containing categorized rooms.
- Audience: students, friend groups, gaming communities, developers, creators, interest-based communities and small teams.
- Differentiation: tactile inkless-inspired workspace UI + trusted presence + fast movement between chat and voice + future connected communities.

## Problems solved
- Communities scatter between separate chat, voice, meetings and file tools.
- Voice participation is cumbersome when people simply want to drop into a room.
- Poor room organization and permission controls undermine growing communities.
- Unreliable message delivery, reconnect behavior and device handling weaken trust.
- Busy messaging apps are inaccessible, confusing, or visually overwhelming.

## Core jobs to be done
1. As a newcomer, I can register, join a Hub and understand where to start.
2. As a member, I can talk in text, reply to people and find past messages.
3. As a member, I can join a voice room, enable video and share my screen with permission.
4. As a community owner, I can organize rooms and safely delegate moderation.
5. As a privacy-conscious user, I can control discoverability, sessions and messages.
6. As a user with intermittent connectivity, I can understand pending states and recover.

## Product principles
- **Trust before novelty.** No fabricated delivery, artificial active users or invisible recordings.
- **Conversation first.** Persistent chat and excellent voice UX are the main product.
- **Permission by design.** Access must be enforced at every ingress path.
- **Progressive complexity.** Simple first use, granular controls for advanced users.
- **Familiar, not cloned.** Build own naming, icons, layout proportions, copy and identity.
- **Accessible by default.** Keyboard-first, contrast-safe, reduced-motion, screen-reader support.
- **Operational realism.** Reconnect, retries, failures, quotas, observability and data recovery.

## Initial audience scenarios
- **Study Circle:** exam-prep Hub; `#questions`, `#resources`, voice study room, scheduled event.
- **Code Forge:** developer Hub; `#general`, `#help`, voice debugging room, screen share.
- **Night Shift:** gaming/friends Hub; `#lounge`, casual voice and video meetups.

## Key vocabulary
- **Universe:** overall Astrivo platform and account-level context.
- **Hub:** community with its own membership and permissions.
- **Category:** navigational grouping of rooms.
- **Text room:** persistent channel for permitted messages.
- **Voice room:** joinable live session; supports video/screen share when allowed.
- **Orbit:** future opt-in cross-Hub network, not MVP.
- **Pulse:** future curated live-activity discovery.
- **Nova:** future permission-scoped AI assistant.
- **Spaces:** future shared collaboration features.

## Success measurement
Launch: multi-user Hub chat persists and deduplicates; authorized voice/video and screen share work in supported browsers; unauthorized resources remain blocked; errors/reconnects have understandable behavior. Later: retention, active Hubs, quality of voice sessions, time-to-first-conversation, moderation response, cost per active user.

## Non-goals for first launch
Native desktop/mobile apps, platform-wide public livestreams, full end-to-end encrypted chat, payment processing, voice AI bots, semantic AI search, marketplace, unrestricted Hub federation and a custom SFU. Do not mistake future proposals for committed first-release work.
