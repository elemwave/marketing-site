import { describe, expect, it } from 'vitest';
import inlineScriptHashes from '../index.js';

const { contentPolicyLengthFailure, TEST_SERVER_LIMIT, DEPLOYED_RESPONSE_HEADERS_LIMIT } = inlineScriptHashes;

describe('contentPolicyLengthFailure', () => {
  it('accepts a value within or exactly at its limit and refuses one a character over', () => {
    expect(contentPolicyLengthFailure).toBeTypeOf('function');

    const within = {
      testServerPolicy: 'a'.repeat(TEST_SERVER_LIMIT - 1),
      deployedValue: 'a'.repeat(DEPLOYED_RESPONSE_HEADERS_LIMIT - 1),
    };
    const atLimit = {
      testServerPolicy: 'a'.repeat(TEST_SERVER_LIMIT),
      deployedValue: 'a'.repeat(DEPLOYED_RESPONSE_HEADERS_LIMIT),
    };

    expect(contentPolicyLengthFailure(within, 0)).toBeUndefined();
    expect(contentPolicyLengthFailure(atLimit, 0)).toBeUndefined();
    expect(contentPolicyLengthFailure({ testServerPolicy: 'a'.repeat(TEST_SERVER_LIMIT + 1) }, 0)).toBeTypeOf('string');
    expect(contentPolicyLengthFailure({ deployedValue: 'a'.repeat(DEPLOYED_RESPONSE_HEADERS_LIMIT + 1) }, 0)).toBeTypeOf(
      'string',
    );
  });

  it("names the limit, the value's length, the overshoot and the number of hashes", () => {
    expect(contentPolicyLengthFailure).toBeTypeOf('function');

    const testServer = contentPolicyLengthFailure({ testServerPolicy: 'a'.repeat(2049) }, 3);
    expect(testServer).toContain('3 inline-script hashes');
    expect(testServer).toContain('at most 2048 characters');
    expect(testServer).toContain('2049 characters, 1 over');
    expect(testServer).not.toContain('raised on request');

    const deployed = contentPolicyLengthFailure({ deployedValue: 'a'.repeat(1790) }, 30);
    expect(deployed).toContain('30 inline-script hashes');
    expect(deployed).toContain('at most 1783 characters');
    expect(deployed).toContain('1790 characters, 7 over');
    expect(deployed).toContain('raised on request');
  });

  it('reports both limits in one message when a value exceeds both', () => {
    expect(contentPolicyLengthFailure).toBeTypeOf('function');

    const message = contentPolicyLengthFailure(
      { testServerPolicy: 'a'.repeat(2100), deployedValue: 'a'.repeat(2127) },
      40,
    );

    expect(message).toContain('2100 characters, 52 over');
    expect(message).toContain('2127 characters, 344 over');
    expect(message.indexOf('2048')).toBeLessThan(message.indexOf('1783'));
  });
});
