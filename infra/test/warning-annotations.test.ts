import { Annotations, Match } from 'aws-cdk-lib/assertions';
import { production, staging, synthesiseStacks } from './synthesise';

// A CDK warning annotation announces a deprecated property or a misconfiguration
// that a later aws-cdk-lib release turns into a broken synthesis or deployment.
// Fix it, or acknowledge it at the construct that raises it with
// Annotations.of(scope).acknowledgeWarning(id, message), the message giving the
// warning's text, why it is accepted and what would lift it.
describe.each([staging, production])('Synthesis for $name', (environment) => {
    const { certificateStack, siteStack } = synthesiseStacks(environment);

    it.each([
        ['certificate stack', certificateStack],
        ['site stack', siteStack],
    ])('the %s carries no unacknowledged warning annotation', (_name, stack) => {
        expect(() => Annotations.fromStack(stack).hasNoWarning('*', Match.anyValue())).not.toThrow();
    });
});
