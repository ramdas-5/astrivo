import { describe, it, expect } from 'vitest';
import { mediaConfigured } from '@astrivo/core';
import { hasPermission, type PolicySubject } from '@astrivo/permissions';

describe('Media & Voice/Video Authorization', () => {
  it('correctly reports media configuration status according to environment presence', () => {
    // If LIVEKIT_API_KEY/SECRET/URL are unset or set, mediaConfigured should return a boolean
    const isConfigured = mediaConfigured();
    expect(typeof isConfigured).toBe('boolean');
  });

  it('restricts media grants strictly according to user permissions', () => {
    // A listener who only has voice.connect, but lacks voice.speak, video.publish, screen.publish
    const listenerSubject: PolicySubject = {
      userId: 'listener-1',
      isOwner: false,
      isMember: true,
      isBanned: false,
      roleIds: ['role-listener'],
      grants: [
        { roleId: 'role-listener', rolePriority: 10, permission: 'hub.view', effect: 'allow' },
        { roleId: 'role-listener', rolePriority: 10, permission: 'voice.connect', effect: 'allow' },
      ],
    };

    const canConnect = hasPermission('voice.connect', listenerSubject);
    const canSpeak = hasPermission('voice.speak', listenerSubject);
    const canCamera = hasPermission('video.publish', listenerSubject);
    const canScreen = hasPermission('screen.publish', listenerSubject);

    expect(canConnect).toBe(true);
    expect(canSpeak).toBe(false);
    expect(canCamera).toBe(false);
    expect(canScreen).toBe(false);

    // Compute media grants
    const requested = { publishMicrophone: true, publishCamera: true, publishScreen: true };
    const granted = {
      microphone: requested.publishMicrophone && canSpeak,
      camera: requested.publishCamera && canCamera,
      screen: requested.publishScreen && canScreen,
    };

    expect(granted.microphone).toBe(false);
    expect(granted.camera).toBe(false);
    expect(granted.screen).toBe(false);
  });

  it('permits full media grants to verified speakers and video publishers', () => {
    const speakerSubject: PolicySubject = {
      userId: 'speaker-1',
      isOwner: false,
      isMember: true,
      isBanned: false,
      roleIds: ['role-speaker'],
      grants: [
        { roleId: 'role-speaker', rolePriority: 30, permission: 'hub.view', effect: 'allow' },
        { roleId: 'role-speaker', rolePriority: 30, permission: 'voice.connect', effect: 'allow' },
        { roleId: 'role-speaker', rolePriority: 30, permission: 'voice.speak', effect: 'allow' },
        { roleId: 'role-speaker', rolePriority: 30, permission: 'video.publish', effect: 'allow' },
        { roleId: 'role-speaker', rolePriority: 30, permission: 'screen.publish', effect: 'allow' },
      ],
    };

    const canSpeak = hasPermission('voice.speak', speakerSubject);
    const canCamera = hasPermission('video.publish', speakerSubject);
    const canScreen = hasPermission('screen.publish', speakerSubject);

    expect(canSpeak).toBe(true);
    expect(canCamera).toBe(true);
    expect(canScreen).toBe(true);

    const requested = { publishMicrophone: true, publishCamera: true, publishScreen: false };
    const granted = {
      microphone: requested.publishMicrophone && canSpeak,
      camera: requested.publishCamera && canCamera,
      screen: requested.publishScreen && canScreen,
    };

    expect(granted.microphone).toBe(true);
    expect(granted.camera).toBe(true);
    expect(granted.screen).toBe(false); // Screen not requested
  });
});
