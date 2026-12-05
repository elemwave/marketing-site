# Marketing App Packaging

The leftover starter files the marketing app must not publish.

### Requirement: Leftover starter graphics are not published

The five leftover starter graphics SHALL NOT be present under the
marketing app's published-assets folder and SHALL NOT be returned at
their public addresses.

#### Scenario: The published-assets folder is listed
- **WHEN** the marketing app's published-assets folder is inspected
- **THEN** it does not contain `file.svg`, `globe.svg`, `next.svg`,
  `vercel.svg`, or `window.svg`

#### Scenario: A visitor requests a leftover starter graphic
- **WHEN** a visitor requests `/file.svg`, `/globe.svg`, `/next.svg`,
  `/vercel.svg`, or `/window.svg`
- **THEN** the response is not the leftover starter graphic
