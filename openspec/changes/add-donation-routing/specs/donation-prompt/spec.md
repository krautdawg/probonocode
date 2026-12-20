## ADDED Requirements

### Requirement: Quota cycle detection
In Claude Code the plugin SHALL read the weekly usage percentage and reset time (`rate_limits.seven_day.used_percentage` and `rate_limits.seven_day.resets_at`) from the status line input and store them in a local cache file. In Codex it SHALL read the newest `rate_limits` record with `window_minutes` 10080 from the local session logs. It SHALL send none of this data anywhere.

#### Scenario: Status line receives rate limits
- **WHEN** the status line script receives input containing `rate_limits.seven_day`
- **THEN** the plugin writes the used percentage, reset time and capture time to its local cache file

#### Scenario: Codex session
- **WHEN** a Codex session starts and the newest session log holds a weekly window at 64% used
- **THEN** the plugin uses 36% remaining and that window's reset time

#### Scenario: Rate limits absent
- **WHEN** the status line input has no `rate_limits` field (API-key user, or before the first reply of a session)
- **THEN** the plugin leaves the cache unchanged and never prompts on missing data

### Requirement: Donation window
The plugin SHALL consider a donation window open when the cached reset time is less than a configurable lead time away (default 24 hours) and the remaining quota is above a configurable floor (default 10%), and the cache is younger than 6 hours.

#### Scenario: Window open
- **WHEN** a session starts, the cached reset is 20 hours away, 35% is unused and the cache is 1 hour old
- **THEN** the donation window is open

#### Scenario: Stale cache
- **WHEN** the cache is older than 6 hours
- **THEN** the window is treated as closed until the status line refreshes it

### Requirement: One consent per cycle
The plugin SHALL ask the donor at most once per quota cycle, inside a session, whether to donate leftover quota. The answer SHALL be stored against the cycle's reset time. Declining SHALL suppress further prompts until the next cycle.

#### Scenario: First session in the window
- **WHEN** the window is open and no answer exists for this cycle
- **THEN** the SessionStart hook asks once, showing the remaining percentage and the reset time

#### Scenario: Donor declined
- **WHEN** the donor declined in this cycle
- **THEN** no further prompt appears until the reset time passes

### Requirement: One consent per project
The donor SHALL confirm each project (issue or chain of issues) once. Further sessions or steps on an already confirmed project within the same cycle SHALL NOT ask again. A new project SHALL require a new confirmation.

#### Scenario: Second session on the same project
- **WHEN** the donor confirmed issue X and a later session in the same cycle continues X
- **THEN** the plugin continues without asking

#### Scenario: Different project
- **WHEN** the donor's agent finishes X and the donor wants to start issue Y
- **THEN** the plugin asks for confirmation of Y

### Requirement: Donor sets the budget split
The donor SHALL choose how much of the remaining quota to give and whether it goes to one issue or several. The plugin SHALL keep a reserve the donor sets (default 5%) and never spend into it.

#### Scenario: Budget chosen
- **WHEN** the donor gives 20% of a 35% remainder and chooses "several small issues"
- **THEN** offers are limited to that budget and may include several issues whose sizes fit together

### Requirement: No credential handling
The plugin and server SHALL never read, store or transmit the donor's AI provider credentials or session tokens. All work SHALL run in the donor's own agent on the donor's own plan.

#### Scenario: Work starts
- **WHEN** the donor confirms a project
- **THEN** the work starts in the donor's own local or cloud agent session, signed in through the provider's own flow
