# Drydock | Studio vision and development roadmap

16 December 2026 · Product direction

Drydock is a local development studio staffed by persistent AI employees. The director sets the creative goal, approves a short plan, tries the result and rewards good work. The team owns the coordination in between. The long-term test is simple. Give the studio a goal in the morning and return to a playable build, a list of verified changes and a short list of decisions only you can make.

## A day in the studio

Ask Benny in team chat to file sprint tickets for a multiplayer round clock. Management checks the project and existing backlog, then proposes a list like this one.

- June · Programming · End the round at zero. Verify countdown, ties and invalid inputs.
- Mira · QA · Add a repeatable two-client check. Capture host and client results and clean up both processes.
- Pip · QA · Compare winner displays on the same build after both changes land. Record any required human observations.

Each item has an estimate, dependencies and an accountable owner. The director can remove optional work and approve the rest. A prerequisite must be finished or included. Use **Plan sprint** to review backlog items. Direct single-ticket assignments can start immediately, so explicitly request a sprint or backlog when approval should come first.

Employees work within their specialties. Flynn can support tooling and Otto can supply art through linked tickets. The owner remains responsible through correction and recheck. An independent QA employee evaluates each submission, including test infrastructure written by another QA employee. A failed check goes back with reproduction steps. A missing human observation goes to **Attention** with the exact question. Answering supplies evidence for QA to evaluate.

The office, department boards, chat and Attention should show the same work. Walk over to a desk to inspect a result, watch handoffs from a floating office window, or run the studio entirely from the dashboard. Idle movement and social activity should cost no model calls. The office must stay responsive even when a provider fails.

## Roadmap in delivery order

| Priority | Work | Exit test |
| --- | --- | --- |
| 1 · Reliable delivery | Keep ownership and evidence across retries, pauses and restarts. Detect stalled jobs and distinguish recoverable failures from permission, account and human decisions. Surface each exception once. | Run ten consecutive mixed tickets across both providers with automatic QA enabled. Restart during implementation and review. Every ordinary ticket reaches Done without director action after approval. Each deliberate external block has a visible reason and a working recovery action. No duplicate work or stale approval. |
| 2 · Autonomous management | Turn a goal into a small proposal with owners, dependencies, estimates and acceptance checks. Detect duplicates and route follow-ups between departments. | Approve a subset of a cross-department sprint. Only approved tasks start, dependencies release in order, and a paused department resumes cleanly. |
| 3 · Repeatable QA | Give QA reusable project checks with revision, command, environment, exit code and artifacts. Separate machine checks from human playtests. | Reproduce a failing two-client test, fix it, rerun it and have independent QA assess the exact revision. Retain both reports. |
| 4 · Integration and builds | Track acceptance, integration and build availability separately. Recheck combined changes, preserve unrelated work and provide a launchable candidate. | Start from a clean checkout, build the accepted changes and run the smoke suite. Trace each change to its ticket and recover the previous working build. |
| 5 · Employee development and cost | Expand reviewed habits, cost attribution and project memory. Compare outcomes, rework and token use across similar tasks. | Explain each habit from recent ratings, reverse it when feedback changes, and distinguish missing usage from zero cost. |
| 6 · Multiple projects and the office | Keep project data separate, improve large-team navigation and show real activity at desks and department boards. | Run two projects concurrently. Switch between the office, boards and dashboard without losing a question or sending work to the wrong checkout. |

Keep the first milestone open until the unattended run passes. Small improvements to feedback and visibility can ship alongside it. Delay broader autonomy until the workflow is repeatable.

## Recognition and learning

Open **☆ Rate** on a Done ticket. Compare the delivered result and QA findings with the estimate, reported work and review tokens. A missing count means unknown. Historical and per-person data can be incomplete. Give each recorded contributor one editable score from 1 to 5. Consider 3 a solid delivery, 4 a particularly effective one and 5 an exceptional result for the cost. The director decides. No automatic award or penalty follows from token usage.

The desk shows cumulative stars. The standings provide context about how many tickets someone has been rated on. Employees see their score and the studio high score. Credit collaboration and honest defect reports. Stars never grant approval authority or modify permissions.

Two distinct ratings of 4 or 5 with the same strength among the latest twelve rated tickets can reinforce a habit. Strengths come from the director’s optional selection and signals such as staying within estimate or passing the first review. Up to three habits guide future work. Editing a score can retire a habit. The original persona, role and [operating contract](STUDIO-CONTRACT.md) remain intact.

## Reliability baseline

The December test used an isolated Git project. Benny filed a sprint ticket from Everyone chat. A test harness approved the selection. June implemented the clock. Seven tests and eleven additional checks passed. The harness submitted the evidence to Pip, who approved the ticket. The result reached Done with uncommitted files. This exercised real employees with scripted evidence submission. Automatic review routing is covered separately with simulated providers. Neither result certifies integration or a multiplayer build.

Repeat the local checks with `node server.mjs --selftest`, `node --test studio-policy.test.mjs` and the following PowerShell loop.

~~~powershell
foreach ($scenario in 'straight','approve','hold','reject','retry','timeout','badQA','return','evidence','question','missing','stale') {
    node flow-test.mjs $scenario
    if ($LASTEXITCODE) { throw "Failed $scenario" }
}
~~~

The optional `node contract-flow.mjs --live --workflow-only` uses signed-in providers and consumes tokens. Keep live tests in temporary projects. Never use a production ticket as a test fixture.
