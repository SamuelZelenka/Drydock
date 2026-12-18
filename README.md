# Drydock

**Launch Studio.cmd** opens the main page and a separate live office window on Windows. The office uses Edge or Chrome app mode when available. Starting the server without `--open` leaves browser windows alone.

Ticket details and QA replies include a review guide. **Documents and files** finds references in the brief, report and QA feedback. Add a project file or web document with an optional label. File previews read the current employee checkout when available, otherwise the project folder. These links are live references and do not establish that a file was committed.

## Sprints

Open [Sprints](http://127.0.0.1:4867/#sprints) to see active work, future proposals and history. **Ask a manager** requests a new project review. Manager recommendations stay in separate plans. **Review plan** lets you select the scope and goal. **Approve for later** keeps those tickets in Backlog until you explicitly start them. Dismissing a proposal keeps its tickets. Changes to approved tickets are flagged for review.

Only one sprint runs at a time. **Finish sprint** saves a snapshot of outcomes, ticket states, reported tokens and retrospective notes. Unstarted Todo items return to Backlog. Ongoing work and QA continue independently. Global pickup is a separate control. Earlier completed work with no recorded sprint is listed separately.

## Management without a ticket

Use **Plan sprint → Manage planning** to select a project for automatic oversight or request a one-time review by an idle manager. In team chat, try “@Benny plan the next sprint” or “@Benny review project needs”. The manager uses the chat model and a bounded snapshot of project documentation, recent commits, test and documentation paths, team roles and the board. Planning does not assign an implementation ticket to the manager.

Automatic planning defaults to the Scrum Master and the default game project. It needs a Management lead, active coordination, pickup and an unpaused Management room. The studio checks eligibility every minute. It waits at least 30 minutes between automatic reviews of the same project and skips unchanged snapshots and outstanding proposals. A one-time review can run with pickup paused.

Open **Attention → Review sprint** for the suggested work. Up to three existing or new backlog tickets can be recommended. Implementation still requires approval. Run `node flow-test.mjs planning` to test coordination without spending provider tokens.

## QA commands

With sprint pickup and automatic QA enabled, relevant multiplayer, HUD and gameplay reviews of the default Salt & Cinder game launch a real host and guest from an isolated snapshot of the owner's checkout. **Run QA check** repeats this against the main project on demand. The game windows briefly appear. No desktop screenshot or system-wide key injection is used.

The runner waits for import, connection and map readiness. It reads visible Godot labels, sends Escape inside each game and checks two distinct peers through play, pause and resume. The latest result is on Commands. Review results also appear on ticket details. PNGs and logs live under `~/.drydock/Shoddyocracy/qa-frames`. GPT reviews receive the six frames and text. Grok receives extracted window text and the check results. Failed probes block automatic approval. A pass covers these interactions only.

Use `node visual-flow.mjs --live` for an isolated review of a fresh clone using the signed-in GPT provider. This opens two game windows and uses model tokens.

Open [Commands](http://127.0.0.1:4867/#commands) and choose **Request from QA**. Pick a QA author and project. The resulting Todo ticket goes through independent review. An approved command appears in the library with its source ticket. To test publication locally run `node flow-test.mjs command`.

The two-client preset launches the default Godot project from its project folder. Close both game windows before launching another pair. Drydock waits for the host to report its port, map and mode. Check the connection and game results in the windows. Set `DRYDOCK_GODOT` to an absolute Godot executable path before starting Drydock if detection fails. Custom PowerShell is displayed for inspection and copying. Only the supported local host and join format can launch directly.

Read the [studio vision and development roadmap](VISION-AND-ROADMAP.md) for milestones, reliability checks and the director’s workflow.

Read the [studio operating contract](STUDIO-CONTRACT.md) from Studio setup. The server loads it on startup. It supplies the common rules and matching department section to each model turn, plus recovery guidance on work and review. New directions at idle desks enter Todo first. Employees cannot approve their own submissions. The human studio lead retains manual board controls.

Run `node contract-flow.mjs --live` for an isolated acceptance test using the current roster and signed-in models. It consumes plan usage, creates a temporary Git repository, asks each desk a policy question and tests the team chat → Gameplay → QA path. Read the answers to assess comprehension. Add `--briefing-only` to skip implementation. The test leaves the sample in the printed temporary directory. `node flow-test.mjs straight` uses simulated model replies instead.

Drydock lists local Codex projects in the task editor and at idle desks. Existing tasks default to the sibling Shoddyocracy checkout. Set DRYDOCK_GAME_ROOT to use a different absolute path for that default. Change the project on a Backlog or Todo card before pickup. If a non-default project disappears from Codex, its queued cards wait for reassignment.

A local Windows studio for the Salt & Cinder repository. Run Launch Studio.cmd and keep its console open. If a server is already running the launcher opens the current office at http://127.0.0.1:4867. No database or hosted backend is required.

## Department workflow

Open [Attention](http://127.0.0.1:4867/#attention) to see all rooms. The navigation badge counts decisions, blockers and reviews awaiting action. The dashboard also tracks unread conversations, drafts, dependencies and queued messages. Marking a desk read updates this browser’s windows without clearing its history or resolving outstanding work. Use the department filters to narrow the list.

In Team chat, leave Everyone selected and type `@Benny`, `@QA`, `@Scrum Master` or multiple mentions such as `@June @Pip`. The preview shows who can reply. Only matching desks receive a turn, once each. Messages stay public. A leading address like “Benny, can you check with June?” directs the question to Benny. Explicit @mentions take precedence over names in the rest of the message. An unknown @mention stops the send.

You can describe a problem in Team chat before asking Benny to create and delegate a ticket. Managers file a detailed Todo card with a named owner. Reusable testing pipelines belong to QA, even when a programmer requests them. A paused sprint keeps the assigned card queued.

On completion, a report without an unresolved question moves the ticket to Review. Automatic review requires active pickup, Scrum coordination and independent QA capacity. Ticket details retain the verdict and earlier review comments across corrections. A missing human check stays open. Grok's read-only reviewer uses submitted test evidence and file inspection. Attach independent run output through Request QA review.

Click **Pop out** on the office view to open a resizable live window. Both windows follow the same studio jobs. Drag the scene to orbit, click the floor to enter a room, click a worker or their bubble to open the desk, or click an empty workstation to hire. Click a wall note for its ticket or the board frame for the department board. The wall shows up to three notes per column.

The pickup walk follows the server's 5.4-second reservation timer. Bubbles show public progress, questions and ticket status. Use **Bubbles** to reduce clutter. The office respects the browser's reduced-motion preference.

Use Office to select a room, drag to orbit, or zoom with the controls. Click a name in a room or in People to open a desk. All rooms gives a studio-wide view. Boards, Inbox and Activity use the same department filter. For the interactive office use a browser with WebGL 2. Room buttons remain available if 3D is unavailable.

Each employee has one department and one specialty. Use Department & role at an idle desk to change them. Automatic pickup requires a matching department, optional specialty, assignee or provider, an available project and an approved dependency. Pausing a room stops new automatic pickup there. Manual restarts are explicit work requests. Existing claimed tasks keep their owners during migration. Waiting cards without an owner use a named assignee or a title-based routing suggestion. Check their projects and departments before pickup.

Plan sprint saves a shared goal and queues selected backlog cards. Active departments can start those tasks immediately. Use Transfer to release a waiting or blocked ticket to a new department and pass along context. Follow-up creates a separate task that waits for the original's approval. An approved report and branch name are passed as context. Transferring work does not merge code between branches.

In Team chat, select **Assign work**, choose an employee, department, or Everyone and a Codex project, then describe one task. Drydock saves a Todo ticket before pickup. Everyone routes a single ticket by department. Paused pickup and busy desks leave it queued. Choose **Backlog** to file without scheduling. Chat shortcuts `/work Fix menu focus` and `/ticket [QA] Verify menu focus` use the filing employee’s project. A matching active title in the same project prevents duplicate tickets. Assign work can promote a compatible Backlog card.

Ordinary team questions queue a separate read-only chat turn per recipient. Explicit filing requests go to one employee. Every employee can use **+ Ticket** from direct chat or handle “Make a ticket for…” immediately. Use Draft from chat to review titles before filing. Employees can also file concrete follow-ups from completed work. Automatic technical consultations follow the coordination toggle. Department restrictions govern routing, not filesystem permissions.

## Setup

Use Windows x64, Node 22.13+ with node:sqlite and Git. From a fresh checkout run npm ci in drydock for Three.js and the standalone Codex CLI. The app also checks PATH for codex.exe and grok.exe and checks the standard Grok Build install location. Authenticate with the provider's own CLI. Detection means an executable was found. It does not verify account access, billing or tool permission.

- GPT uses codex exec --json. Chat, advice, review, and ordinary ticket work use composer-2.5 on Grok and gpt-6-luna at low effort on Codex. A ticket may name a stronger model in its description. Only the accountable owner uses that model, and only while that ticket is active. Simple greetings and status requests are answered locally. Use codex login if required.
- Grok repository tasks use automatic permission review and explicit rules for file tools, Git status, diff, log, add, commit and the studio self-test. Drydock remembers additional approved commands per desk. Provider restrictions still apply. Chat and written briefs use plan mode. Repository turns allow up to 48 steps.
- Each project needs a Git repository with a commit at its root. Shoddyocracy uses codex/multiplayer-polish as its base. Other projects use their checked-out HEAD when creating a desk branch. Each desk keeps a separate worktree per project under ~/.codex/worktrees. Pip uses codex/qa-playtest. Review and integrate each branch separately.
- The server binds to loopback. Keep the computer and repository trusted. CLI workers can run commands and change files with your local privileges according to their respective permissions. Separate branches do not provide security isolation. Only start tasks you trust. No account keys are requested by the web UI.

## Running the floor

Click Hire to choose a name, role, workflow, and an optional persona. Example from role drafts that persona from the specialty; edit it before hiring. Open Persona on a desk to change how that person acts. The saved text is added to their task and chat prompts, and the studio rules still win. Select a person to open a direct chat about a question or the status of their work. Chat asks for a reply and does not edit the branch. A message sent while they are busy waits until that turn finishes. The direction box still sends a task or queues the next turn. New and existing desks start with file-edit permission for repository tasks. Each turn starts a CLI invocation with the prior task, last report and branch state. Only jobs started here are visible. Public replies, tool categories and errors feed the speech bubbles. A final line beginning QUESTION: creates an Attention entry. Select it to answer. Stop ends the CLI process and can leave partial edits. A Grok turn that stops with cancelled retries on its own, up to three times. Directions sent during that retry wait on the desk and run when the turn finishes. After three cancels, the next queued direction starts.

Open Boards or use Open board on the floor. Drag Backlog cards into Todo or use Queue. Click a title or priority badge to edit a waiting ticket. Priority order is Urgent, High, Normal, Low, with oldest first for ties. Target an individual, a workflow or anyone in that department. Pause pickup before arranging multiple tickets. Resume enables automatic dispatch and remains enabled until paused. An idle eligible desk reserves a Todo card and starts work. This can consume plan usage. Pausing does not stop claimed work.

Working is reserved for active tickets. Blocked covers questions, pauses and failures. Review is for completed reports awaiting approval. Check the desk's Git report and actual diff, verify tests, then approve to move to Done. Requeue returns a ticket to Todo and can immediately start another run. Approval never merges or pushes. Direct messages outside a ticket are tracked at the desk. A clean direct report can yield to queued tickets. Acknowledge a report with changes to release the desk.

The QA board shows Review tickets from all departments. With coordination and pickup active, Automatic QA sends submitted work to an idle QA teammate. Pausing either department holds the handoff. An interrupted or inconclusive automatic review gets one fresh attempt. A QA employee awaiting their own sign-off can review another employee’s work. If no independent QA employee is available, the board shows that a reviewer is needed. An explicit approval closes the ticket and releases dependent Todo cards. QA can request one correction from the original owner and check the revision. A second rejection, missing evidence or an inconclusive review stays in Review. Open the card to read the decision. You can also request a read-only review manually or approve a ticket yourself. Done does not merge branches.

Run `node server.mjs --selftest` for the board and worker checks. Run `node flow-test.mjs`, `node flow-test.mjs reject` `node flow-test.mjs hold`, `node flow-test.mjs straight`, `node flow-test.mjs retry`, `node flow-test.mjs badQA`, `node flow-test.mjs timeout` and `node flow-test.mjs return` for isolated HTTP and Git tests with simulated provider replies.

Choose Starts after on a task to wait for an approved predecessor in the same project. Enable coordination to pass the predecessor report to the next repository worker. A worker can ask TEAM QUESTION: for technical help. The selected Scrum Master can give one read-only consultation per pickup. ADVICE: resumes work once. ESCALATE: leaves the decision with you. Pausing pickup prevents new consultations and automatic replies. The shared feed records recent assignments, requests, replies and review summaries. Coordination consumes provider usage and does not merge branches.

Written briefs ask for a text response. Reference files are snapshots from the selected project's base revision when the card is saved, up to four files. Use this for documentation, QA plans and review when CLI file tools cannot run. Copy reviewed text into the branch manually. Use Link committed doc on a Review card to attach a committed docs/name.md file from the assigned worktree. Repository tasks request focused commits and validation. A Git whitespace check cannot establish that the agent completed the brief or that untracked files are correct.

Token planning uses a configurable per-card estimate. Automatic estimates add roughly one token per 3.6 characters of brief and supplied files to 3,000 tokens for writing or 12,000 for repository work. Certain technical terms add 1,000 or 16,000 respectively. The recent mean reported usage for the same provider and work type (up to eight tickets) acts as a floor. Values round up to 500. Provider-reported totals, when available, are shown separately and can include cached input. These estimates are not enforced limits.

State, assignments, direct chats and recent messages are stored unencrypted in ~/.drydock/Shoddyocracy/team.json. Avoid sensitive prompts. Close jobs before exiting. Interrupted jobs require inspection before retry. Use node server.mjs --selftest to check the workflow without launching agents.
