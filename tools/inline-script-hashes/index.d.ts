export function listHtmlFiles(directory: string): string[];
export function hashesForHtml(html: string): string[];
export function collectHashes(exportDirectory: string): string[];
export function applyHashes(policy: string, hashes: string[]): string;
export const TEST_SERVER_LIMIT: number;
export const DEPLOYED_RESPONSE_HEADERS_LIMIT: number;
export function deployedContentSecurityPolicy(
  declaration: { documentContentSecurityPolicy: string; secureTransportDirectives: string },
  hashes: string[],
): string;
export function contentPolicyLengthFailure(
  values: { testServerPolicy?: string; deployedValue?: string },
  hashCount: number,
): string | undefined;
