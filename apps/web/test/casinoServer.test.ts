import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR, parseAvatar, resolveHumanLook } from '../src/pages/table3d/avatar.ts';
import { buildHostBriefing, createCasinoServer } from '../src/pages/table3d/casinoServer.ts';

describe('realistic human avatar customization', () => {
  it('preserves extended human character fields through parseAvatar round-trip', () => {
    const raw = JSON.stringify({
      ...DEFAULT_AVATAR,
      gender: 'female',
      skin: 'bronze',
      outfit: 'double',
      hair: 'ponytail',
      hairColor: '#5c3318',
      beard: 'none',
      glasses: 'shades',
      headwear: 'fedora',
    });
    const parsed = parseAvatar(raw);
    expect(parsed.gender).toBe('female');
    expect(parsed.skin).toBe('bronze');
    expect(parsed.outfit).toBe('double');
    expect(parsed.hair).toBe('ponytail');
    expect(parsed.hairColor).toBe('#5c3318');
    expect(parsed.glasses).toBe('shades');
    expect(parsed.headwear).toBe('fedora');
  });

  it('gives distinct deterministic casino personas to bots/legacy players', () => {
    const a = resolveHumanLook(DEFAULT_AVATAR, 101);
    const b = resolveHumanLook(DEFAULT_AVATAR, 102);
    const c = resolveHumanLook(DEFAULT_AVATAR, 101);
    expect(a).toEqual(c);
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(b));
  });
});

describe('Casino Server floor host briefing & patrol', () => {
  it('derives chip leader, last pot, biggest pot, hot streak and all-in alerts', () => {
    const briefing = buildHostBriefing({
      players: [
        { userId: 1, displayName: 'Pritam', seat: 0, stack: 4800 },
        { userId: 2, displayName: 'Maya', seat: 3, stack: 2600 },
        { userId: 3, displayName: 'Spectator', seat: null, stack: 9999 },
      ],
      tableSummary: {
        handsPlayed: 7,
        lastPot: {
          handId: 'h7',
          pot: 1450,
          winnerNames: ['Pritam'],
          winnerSeats: [0],
          handName: 'Full House',
          ts: 1700000000,
        },
        biggestPot: {
          handId: 'h4',
          pot: 3200,
          winnerNames: ['Maya'],
          winnerSeats: [3],
          handName: 'Flush',
          ts: 1699999000,
        },
        streak: { userId: 1, name: 'Pritam', seat: 0, count: 3 },
      },
      activePot: 920,
      allInNames: ['Maya'],
    });

    expect(briefing.chipLeader?.name).toBe('Pritam');
    expect(briefing.chipLeader?.margin).toBe(2200);
    expect(briefing.lastPot?.pot).toBe(1450);
    expect(briefing.biggestPot?.pot).toBe(3200);
    expect(briefing.streak?.count).toBe(3);

    const tags = briefing.announcements.map((a) => a.tag);
    expect(tags).toContain('LIVE POT');
    expect(tags).toContain('LAST POT');
    expect(tags).toContain('CHIP LEADER');
    expect(tags).toContain('HOT STREAK');
    expect(tags).toContain('BIGGEST POT');
  });

  it('patrols smoothly and responds to summonTo without NaN transforms', () => {
    const host = createCasinoServer();
    host.updateBriefing(
      buildHostBriefing({
        players: [{ userId: 1, displayName: 'Pritam', seat: 0, stack: 3000 }],
      }),
    );
    const startX = host.group.position.x;
    host.summonTo({ x: 0, z: 4.2 });
    for (let i = 0; i < 40; i++) {
      host.tick(0.05, i * 0.05, false);
    }
    expect(Number.isFinite(host.group.position.x)).toBe(true);
    expect(Number.isFinite(host.group.position.z)).toBe(true);
    expect(host.group.position.x).not.toBe(startX);
    expect(host.getCurrentAnnouncement()?.tag).toBe('CHIP LEADER');
    host.dispose();
  });
});
