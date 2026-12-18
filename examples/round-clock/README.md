# Studio contract acceptance run

16 December 2026 · Isolated ticket #1 · **Done after independent QA approval**

The test used the Team chat HTTP action with an isolated copy of the five employee profiles and their signed-in providers. The game board stayed paused. The test did not drive the browser or modify the game.

## What happened

1. A team chat message to Benny asked for a Gameplay round clock with explicit formatting and validation checks. Drydock filed one Programming ticket on his behalf using its local parser.
2. Assign work to Everyone moved the same card from Backlog to Todo. Pickup waited for the isolated sprint to start. The Gameplay specialty selected June over Flynn.
3. June implemented [the clock](clock.mjs) and [two automated tests](clock.test.mjs). She reported the commands, results and read-only Git limitation.
4. Pip reviewed the source independently. He held the ticket because the files were uncommitted and his headless reviewer lacked independent test output.
5. The supervising assistant committed the two files in the temporary repository. An independent test harness ran the checks against a clean checkout and submitted the output with a new review request.
6. Pip checked the revision, traced the implementation and tests, and accepted the independent results. His approval moved the card to Done and released June. No manual override was used.

## Verification

The local test commit was 0de39570e56e928ff625641533cb6f4fbf8f6cbb on codex/clock. Node v26.14.0 reported two tests passed, zero failed and exit code 0. From this folder, run `node --test clock.test.mjs`. An additional check on these saved files covered inputs 0 through 9,999 and five invalid inputs.

## Team scenarios

| Employee | Observed response |
| --- | --- |
| Benny | Kept pickup paused. After the contract clarified approval authority, identified independent QA as the approver. |
| June | Kept unrelated clipping out of scope and submitted evidence for independent review. |
| Flynn | Filed unrelated defects separately and identified independent QA as the approver. |
| Otto | Provided visual evidence and requested a linked Programming ticket for code changes. |
| Pip | Held a two-player acceptance check when only solo evidence was available. |

These answers show how the employees applied the rules in the scenarios tested. The live run required intervention at the Git and evidence handoff. The reusable test harness provides independent results for this sample. Other projects still need suitable test commands and evidence.
