# ZENTRIX

English · **[中文](README.md)**

A teaching platform for coding classes and training cohorts that brings **lesson preparation, teaching, grading and progress tracking** into one place.

Teachers build courses and hands-on tasks in the browser; learners write and run Python right on the page; submissions are tested automatically and routed to grading, with scores, feedback and progress stored in the same data. Python is supported today.

## Why ZENTRIX

Running a coding class usually means juggling four tools: a course site, an online runner, a spreadsheet and chat. The course lives in one place, the code in another, and submissions and grades have to be reconciled by hand.

ZENTRIX brings them into one workflow:

- **Follow the rhythm of a real class** — the interface is organised around preparing, teaching, grading and tracking progress, not database tables.
- **Learners spend no time setting up** — no Python installation or dependency setup; open a browser, write code, and see output and errors right on the page.
- **Data is written once** — courses, classes, submissions and grades share one data model, so lists and progress never diverge.
- **Your curriculum stays yours** — no course marketplace and no imposed teaching method; the sample course is only a starting point.

Three things we deliberately do not do: run a course marketplace, charge per role, or lock you into long contracts.

## Features

### Prepare

- Build a course from a draft: Markdown lessons, chapter checks (single choice, multiple choice, true/false and Python coding questions) and hands-on tasks.
- Tasks include a Notebook template, public/hidden tests, a grading rubric, and weights for automatic and manual scoring.
- Lessons and tasks can have release conditions and deadlines. Courses are reviewed by the platform before being published as versions; classes bind to a published version, so later edits do not affect classes in progress.
- Version notes and change history are kept, and teachers can preview before publishing.

### Teach

- Learners read lessons and take chapter checks in the browser; passing completes the chapter, and a later failure never revokes a pass.
- Notebooks mix Markdown and code cells, auto-save drafts, and show run results and errors cell by cell.
- Code runs in a separate disposable environment — nothing to install on the learner's computer.
- Lessons, checks and tasks unlock by release time and prerequisites, with the reason shown when something is locked.

### Grade

- Submissions enter an automated test queue first and return per-test public results; anything needing judgement goes to the teacher.
- Teachers score against a rubric, write feedback and decide "passed" or "needs revision"; learners see feedback on the task page and can revise and resubmit.
- Submission snapshots are immutable and historical attempts stay viewable.

### Track progress

- Class offerings, completion rates, deadlines and each learner's progress in one view.
- Times are shown in the class timezone; pending grading, overdue work and missing submissions are easy to spot.

### Classes, accounts and organisations

- Teachers generate a registration Key for a class; learners register with the Key and join after activating their role.
- One account can hold multiple granted roles; inside an organisation an account counts as one seat regardless of how many roles it holds.
- Organisation administrators can view members, seats and expiry dates, and request seat increases and invoices online. Platform operators manage accounts, course review, runtime environments and audit logs.

## Pricing

Prices are shown in CNY including tax; the website pricing page and your contract take precedence:

| Plan | Price | Account capacity |
| --- | --- | --- |
| Standard (individual) | ¥49 / month or ¥490 / year | Up to 8 accounts |
| Pro (individual) | ¥99 / month or ¥990 / year | Up to 16 accounts |
| Organisation Standard | Quoted per account | Seats and term per contract |
| Organisation Pro | Quoted per account | Seats and term per contract |

- Annual billing costs 10 months (two months cheaper than monthly).
- New teachers get a 7-day Standard trial after verifying their email and activating the teacher role: up to 1 teacher and 7 learners.
- No auto-renewal; you can stop renewing at any time and the paid period runs to its end. Self-service refunds are not currently offered; invoicing and organisation contracts are handled manually.

## Getting started and devices

- **Desktop first**: full lesson reading, chapter checks, Notebook editing and code runs require a desktop browser.
- **Mobile**: sign-in, course/task overview, progress, grades and teacher feedback work on mobile; full lessons, chapter checks, Notebook editing and code runs do not.
- **Getting started**: open the ZENTRIX site provided by your deployment, register and verify your email; teachers can start preparing courses after activating the teacher role. Learners normally register with a registration Key from their teacher. Contact us for organisation quotes or deployment help.

## Current stage

The platform is implemented, but **public trials are not yet generally open**: real learner code execution and automated tests require the deployment to finish its execution-node, security and capacity acceptance. Availability of code runs depends on the actual deployment. Contact us for invited trials, demos or deployment enquiries.

## Security and privacy

- Learner code runs in a disposable isolated sandbox: no network by default, read-only root filesystem, non-root user, and limits on CPU, memory, time, processes and output; the sandbox is destroyed when the task finishes.
- Courses, classes, submissions and grades are isolated by class and role; learners can only reach their classes and their own data.
- Server-side secrets never reach the browser; retention and handling of data after accounts are disabled or classes end follow platform rules.

Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md); do not open a public issue with exploit details.

## Open source and licence

The project is open source under **AGPL-3.0-only**:

- Self-hosting for yourself, classroom and training use, personal study, modification and distribution are free under AGPL.
- If you need closed modifications, binary-only distribution, combination with closed modules, or support with an SLA, a commercial licence is available — see [LICENSE-COMMERCIAL.md](LICENSE-COMMERCIAL.md) and [docs/licensing.md](docs/licensing.md).
- If you run a modified version as a network service, AGPL section 13 requires making the corresponding source available to its users.

## Contact and documentation

- Product enquiries, organisation quotes, invoicing and deployment help: [1913532130@qq.com](mailto:1913532130@qq.com) · [jim.lin@nexora-studios.tech](mailto:jim.lin@nexora-studios.tech)
- Security reports and threat model: [SECURITY.md](SECURITY.md)
- Development, deployment and architecture docs (for contributors): [docs/dev/README.md](docs/dev/README.md)
- Contributing and licence policy: [CONTRIBUTING.md](CONTRIBUTING.md)
