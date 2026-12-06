import type { App, Stack } from 'aws-cdk-lib';
import { production, staging, synthesiseStacks } from './synthesise';

function synthesisedTerminationProtection(stack: Stack): boolean {
    const assembly = (stack.node.root as App).synth();

    return assembly.getStackArtifact(stack.artifactId).terminationProtection === true;
}

// CloudFormation refuses to delete a stack carrying termination protection
// until someone turns it off on purpose, so a delete aimed at production fails
// instead of taking the public site's distribution and certificate down.
describe.each([
    { environment: production, protectedFromDeletion: true },
    { environment: staging, protectedFromDeletion: false },
])('Termination protection for $environment.name', ({ environment, protectedFromDeletion }) => {
    const { certificateStack, siteStack } = synthesiseStacks(environment);

    it.each([
        ['certificate stack', certificateStack],
        ['site stack', siteStack],
    ])(`the synthesised %s is ${protectedFromDeletion ? 'protected' : 'not protected'} from deletion`, (_name, stack) => {
        expect(synthesisedTerminationProtection(stack)).toBe(protectedFromDeletion);
    });
});
