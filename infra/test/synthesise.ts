import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { context } from '../cdk.json';
import { SiteCertificateStack, SiteEnvironment, SiteStack, siteBucketName, siteEnvironment } from '../index';

export const account = '123456789012';
export const inlineScriptHashes = ['sha256-AAAA', 'sha256-BBBB'];
export const credentials = { username: 'elemwave', password: 'let-me-in' };

export const staging = siteEnvironment('staging', {
    STAGING_BASIC_AUTH_USER: credentials.username,
    STAGING_BASIC_AUTH_PASSWORD: credentials.password,
});
export const production = siteEnvironment('production', {});

export interface SynthesisedStacks {
    readonly certificateStack: SiteCertificateStack;
    readonly siteStack: SiteStack;
}

// The deployment's `cdk synth` reads `cdk.json`'s context; an App built here
// carries the same, so the stacks under test are the ones that deploy.
export function synthesiseStacks(environment: SiteEnvironment = staging, hashes: readonly string[] = inlineScriptHashes): SynthesisedStacks {
    const app = new App({ context });
    const certificateStack = new SiteCertificateStack(app, `elemwave-website-${environment.name}-certificate`, {
        env: { account, region: 'us-east-1' },
        crossRegionReferences: true,
        domainName: environment.domainName,
    });
    const siteStack = new SiteStack(app, `elemwave-website-${environment.name}`, {
        env: { account, region: 'eu-west-1' },
        crossRegionReferences: true,
        environment,
        siteBucketName: siteBucketName(environment.name, account),
        certificate: certificateStack.certificate,
        inlineScriptHashes: hashes,
    });

    return { certificateStack, siteStack };
}

export function synthesise(environment: SiteEnvironment = staging, hashes: readonly string[] = inlineScriptHashes): Template {
    return Template.fromStack(synthesiseStacks(environment, hashes).siteStack);
}
