## ADDED Requirements

### Requirement: Opt-in through the registry
An organisation SHALL join only through a reviewed entry in `registry/orgs.json` naming its GitHub owner and the repositories it lists. Issues from repositories not in the registry SHALL never be offered.

#### Scenario: Repository not in the registry
- **WHEN** a donor asks to claim an issue in a repository that is not listed
- **THEN** the plugin refuses and offers nothing from it

### Requirement: Policy file
A listed repository MAY contain `.github/probonocode.yml` to change the defaults: at most 2 open Pro Bono Code PRs (`max_open_prs`), issue label `agent-ready`, review by any other donor. It MAY also name the people who merge and the organisation's AI contribution policy. Installing the GitHub App is the recommended opt-in. Readers SHALL validate the file each time they read the repository.

#### Scenario: No policy file
- **WHEN** a listed repository has no `probonocode.yml`
- **THEN** readers use the defaults and the repository is offered normally

#### Scenario: Invalid policy
- **WHEN** `probonocode.yml` exists but has an invalid value
- **THEN** the repository is paused, offers skip it and the website names the invalid field

### Requirement: Agent-ready issues
An issue SHALL be offered only if it carries the policy label and a size label (`size:S`, `size:M` or `size:L`). An "Acceptance criteria" section (or "Akzeptanzkriterien") is recommended. A `model:` label MAY name a minimum model class.

#### Scenario: Missing acceptance criteria
- **WHEN** an offered issue has no acceptance criteria section and no earlier checkpoint lists criteria
- **THEN** the donor's agent writes testable criteria from the issue and posts them in its first checkpoint before coding

### Requirement: Non-profit verification
An organisation SHALL be verified as a non-profit or public-good organisation before its registry entry is merged. The entry SHALL record how it was verified. Test repositories SHALL be marked as sandbox and shown as such.

#### Scenario: Sandbox entry
- **WHEN** the registry entry has `"sandbox": true`
- **THEN** the website labels its issues as test issues and offers show them only to donors who ask for sandbox work

### Requirement: Website and MCP read the same data
The website build and the MCP server SHALL compute organisations, open issues, leases, checkpoints, PRs and merges with the same library from the same GitHub data.

#### Scenario: Claim visible on the website
- **WHEN** a donor claims an issue through MCP
- **THEN** the website shows the lease after its next hourly build
