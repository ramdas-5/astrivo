# 12 — Voice, video and screen sharing specification

## Media architecture
Use the supported LiveKit client SDK and server SDK. LiveKit is the SFU/media service; Astrivo's server is the identity/permission authority; PostgreSQL holds persistent community records; WebSocket events can annotate live room activity but are not substitutes for WebRTC tracks.

## Room lifecycle
1. User selects voice room and enters optional device preflight.
2. Client requests `POST /api/v1/media/token` with `roomId` and desired publish rights.
3. Server confirms active account, Hub membership, room visibility, `voice.connect`, lack of ban/timeout, and applicable `voice.speak`, `video.publish`, `screen.publish` permissions.
4. Server creates short-lived LiveKit grant scoped to one media room; returns server URL, token and expiration information safely over HTTPS.
5. Browser connects using LiveKit SDK; tracks publish only when user requests them and browser grants device/screen permission.
6. UI reflects actual track/publication/device state; leaving disconnects SDK client and clears local tracks.

## Session to media room mapping
Media room naming must not be guessable authority. Suggested `h:<hubId>:voice:<roomId>` with production authorization required even if a name is known. Store only minimal session metadata; participant presence is derived from current media state plus app permissions.

## Feature contract
### P0 voice
- Join/leave from room sidebar and room page.
- Mute/unmute; actual microphone track state shown.
- Choose input/output devices when browser capabilities allow; graceful fallback otherwise.
- Participant count, names and who is currently speaking.
- Reliable reconnect and clear network degradation states.
- Leave-room action persists across page navigation; user must not be dropped by unrelated route transitions.

### P0 camera/video
- Start/stop camera and preview before joining if desired.
- Participant grid adapts between 1 and multiple cameras; inactive camera shows identity tile.
- Pin/unpin video, active speaker labels, device error guidance.
- Audio and camera controls must remain separately accessible.

### P0 screen share
- Ask for screen/window/tab using browser-supported screen capture.
- Display prominent `Stop sharing` control and current share status; respond to browser's native sharing-stop event.
- Permission denied/cancelled must not falsely show active sharing.
- Correctly end all published tracks on disconnect or revoke.

### P1 media
Push-to-talk, audio diagnostics, speaker permissions, multiple shares, bandwidth quality interface, stage-mode, breakout rooms, optional captioning via external service.

## Authorization and moderation
- `voice.connect`, `voice.speak`, `video.publish`, `screen.publish` are distinct rights.
- Media room tokens must be short-lived, bound to verified identity and least-privilege grants.
- Banned/kicked users must be actively removed from LiveKit session where the service API supports it; server must also invalidate app authorization immediately.
- Room deletion or role revocation must remove inappropriate live participants, not just hide UI.
- Never trust client-reported moderator/host privileges.

## UI states
- **Not joined:** join button and room participant preview (privacy-aware).
- **Requesting permission:** browser consent explanation and loading state.
- **Connecting:** spinner + cancel/leave option.
- **Connected:** microphone/camera/screen/quality/leave controls.
- **Muted:** clear label and indicator; don't equate mute with track failure.
- **No device:** explanation with chooser/retry; provide listen-only mode where policy permits.
- **Disconnected:** signal loss and reconnect action.
- **Denied access:** clear permission text, no retry loop without access change.
- **Quality degraded:** advisory, never incorrectly claim disconnected.

## Browser/platform constraints
- `getUserMedia` and screen capture require appropriate secure contexts and user permission.
- Browser support varies for screen capture and audio output selection; feature-detect rather than assume.
- Avoid requesting camera/microphone permissions merely when loading a page.
- Never start recording or transcribing without appropriate participant disclosure and permission.
- No guaranteed audio/video continuity when browser tabs are backgrounded or mobile OS suspends browser activity; explain limitations.

## Scalability and quality
- Set sane track publish defaults and use adaptive stream/dynacast when supported and beneficial.
- Choose geographically suitable media region; measure packet loss, RTT, reconnect attempts and session establishment latency.
- Do not publish video at maximum resolution unconditionally.
- Prepare capacity plans for concurrent publishers/subscribers and media egress separately from message load.

## Verification scenarios
- [ ] Two separate browsers join same voice room and hear each other.
- [ ] Microphone toggle changes actual published track.
- [ ] Camera starts/stops with permission and tile state changes.
- [ ] Screen share starts/stops, including native browser Stop Sharing.
- [ ] A denied camera/mic does not crash session or pretend success.
- [ ] A user in a different Hub cannot mint token for inaccessible room.
- [ ] A banned user cannot remain in the session via stale grant without enforced removal.
- [ ] Navigating text rooms does not hang up active voice unintentionally.
- [ ] Focus order, labels, touch targets, keyboard operation pass media controls QA.

## References
https://docs.livekit.io/intro/basics/connect/ and https://docs.livekit.io/home/server/generating-tokens/ (check current redirects and SDK versions before implementation).
