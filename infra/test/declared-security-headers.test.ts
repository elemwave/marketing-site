import * as declaredSecurityHeaders from '../../config/security-headers.json';
import { sniffingAndTransportFromDeclaration } from '../declared-security-headers';
import * as declaredReaders from '../declared-security-headers';

describe('sniffingAndTransportFromDeclaration', () => {
    it('maps the live declaration to today\'s sniffing and transport values', () => {
        expect(sniffingAndTransportFromDeclaration(declaredSecurityHeaders)).toEqual({
            accessControlMaxAgeSec: 31536000,
            includeSubdomains: true,
            preload: false,
        });
    });

    it('reads max-age as seconds', () => {
        expect(
            sniffingAndTransportFromDeclaration({
                contentTypeOptions: 'nosniff',
                strictTransportSecurity: 'max-age=1',
            }),
        ).toEqual({
            accessControlMaxAgeSec: 1,
            includeSubdomains: false,
            preload: false,
        });
    });

    it('treats a missing includeSubDomains directive as false', () => {
        expect(
            sniffingAndTransportFromDeclaration({
                contentTypeOptions: 'nosniff',
                strictTransportSecurity: 'max-age=31536000',
            }).includeSubdomains,
        ).toBe(false);
    });

    it('treats a preload directive as true', () => {
        expect(
            sniffingAndTransportFromDeclaration({
                contentTypeOptions: 'nosniff',
                strictTransportSecurity: 'max-age=31536000; includeSubDomains; preload',
            }).preload,
        ).toBe(true);
    });

    it('rejects a sniffing value that is not exactly nosniff', () => {
        expect(() =>
            sniffingAndTransportFromDeclaration({
                contentTypeOptions: 'x-nosniff',
                strictTransportSecurity: 'max-age=31536000; includeSubDomains',
            }),
        ).toThrow();
    });

    it('rejects a transport string with no max-age', () => {
        expect(() =>
            sniffingAndTransportFromDeclaration({
                contentTypeOptions: 'nosniff',
                strictTransportSecurity: 'includeSubDomains',
            }),
        ).toThrow();
    });
});

// Read through the module record, so a reader that is not exported fails an
// assertion below rather than the suite's compilation.
const readers = declaredReaders as Record<string, unknown>;
const framingAndReferrerFromDeclaration = readers.framingAndReferrerFromDeclaration as (declaration: unknown) => unknown;

function expectRejected(key: string, value: unknown): void {
    const changed: Record<string, unknown> = { ...declaredSecurityHeaders, [key]: value };
    if (value === undefined) {
        delete changed[key];
    }
    expect(() => framingAndReferrerFromDeclaration(changed)).toThrow(key);
}

describe('framingAndReferrerFromDeclaration', () => {
    it('maps the live declaration to DENY and strict-origin-when-cross-origin', () => {
        expect(typeof readers.framingAndReferrerFromDeclaration).toBe('function');
        expect(framingAndReferrerFromDeclaration(declaredSecurityHeaders)).toEqual({
            frameOption: 'DENY',
            referrerPolicy: 'strict-origin-when-cross-origin',
        });
    });

    it('rejects a missing frameOptions', () => {
        expectRejected('frameOptions', undefined);
    });

    it('rejects a frameOptions that is neither DENY nor SAMEORIGIN', () => {
        expectRejected('frameOptions', 'ALLOW-FROM https://example.test');
    });

    it('rejects a missing referrerPolicy', () => {
        expectRejected('referrerPolicy', undefined);
    });

    it('rejects a referrerPolicy that is not a referrer-policy token', () => {
        expectRejected('referrerPolicy', 'strict-origin-when-cross-site');
    });
});
