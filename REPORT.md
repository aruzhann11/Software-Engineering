# Report: Smart Campus Room Availability Checker

Writing standard: ASD-STE100 (Simplified Technical English).
Report date: 2026-12-02.
Repository: `aruzhann11/Software-Engineering`, branch `main`, commit `71eb9bc`.

---

## 1. Purpose of This Report

This report gives the status of the Smart Campus room availability checker.
It describes the system, the last change (Pull Request #3), and the test results.
It also gives a list of open items for the team.

---

## 2. System Description

### 2.1 Function

The application shows if one campus room is available for a time slot.
The user enters a start time and an end time.
The application then shows a verdict: "available", "unavailable", or "pending".
A separate card shows a short AI-style explanation of the verdict.

The application uses only fictional local data.
It has no backend, no authentication, and no real booking storage.

### 2.2 Technology

| Item | Value |
|---|---|
| User interface | React 18, TypeScript, Tailwind CSS |
| Build tool | Vite 5 |
| Test tool | Vitest 2 |
| Lint tool | ESLint 9 |

### 2.3 Main Components

| File | Function |
|---|---|
| `src/App.tsx` | Contains the user interface, the time inputs, and the explanation card. |
| `src/lib/availability.ts` | Contains the booking rules. The functions are pure. |
| `src/lib/explainer.ts` | Makes the explanation text. The text has a maximum of 250 characters and 2 sentences. |
| `src/lib/*.test.ts` | Contains the unit tests and the regression tests. |

### 2.4 Booking Rules

The checker applies the rules in the sequence that follows.
The first rule that fails gives the verdict.
The checker does not apply the subsequent rules.

| Sequence | Rule | Condition for rejection |
|---|---|---|
| 0 | Pending | The start time or the end time is missing, not finite, or negative. |
| 1 | AC1 | The end time is not after the start time. |
| 2 | AC2 | The start time is not after the current time. |
| 3 | AC3 | The duration is more than 120 minutes. |
| 4 | AC4 | The facilities office blocked the room. |
| 5 | AC5 | The slot overlaps an existing booking. |
| 6 | AC6 | (Not a rejection.) A slot that only touches a booking boundary is available. |

The rules use the Strategy pattern.
Each rule is an object with an `id` and a `validate` function.
The list `AVAILABILITY_RULES` sets the sequence.

---

## 3. Last Change: Pull Request #3

### 3.1 Identification

| Item | Value |
|---|---|
| Pull request | #3 "Update availability.ts" |
| Branch | `fix/duration-feedback` |
| Status | Merged into `main` on 2026-12-02 |
| Approvals | 2 reviewers |
| Closed issues | #1, #2 |

### 3.2 Problem

Issue #1 gives the problem.
For a booking of more than 120 minutes, the old message was not clear.
The old message gave only the requested duration and the maximum duration.
It did not tell the user the quantity of minutes over the limit.
It did not tell the user the latest correct end time.

### 3.3 Changes

**File `src/lib/availability.ts` (rule AC3):**

- The message now gives the requested duration.
- The message now gives the quantity of minutes over the limit.
- The message now tells the user to make the booking shorter.
- The message now gives the latest correct end time.
- A new detail line gives the permitted range: 1 to 120 minutes.

Example of the new message for a 121-minute request that starts at 11:40 AM:

> Requested duration is 121 min (1 min over the 120-minute limit). Please shorten the booking to 120 min or less (e.g., end by 01:40 PM).

**File `src/lib/availability.test.ts` (issue #2):**

- The 121-minute test now examines the full new message.
- The test now examines the new "Allowed range" detail line.
- The test now makes sure that the checker does not change the booking data.

### 3.4 Effect on the System

The rejection limit did not change.
The condition is still `duration <= MAX_BOOKING_DURATION`.
A request of 120 minutes is still available.
A request of 121 minutes is still unavailable.
The booking data did not change.
Thus, the risk of this change is low.

---

## 4. Verification

### 4.1 Procedure

To do the verification again, do the steps that follow:

1. Clone the repository.
2. Go to the root directory of the repository.
3. Install the dependencies with `npm ci`.
4. Run the tests with `npm test`.
5. Run the lint tool with `npm run lint`.
6. Make the production build with `npm run build`.
7. Do the type check with `npm run typecheck`.

### 4.2 Results

| Command | Result |
|---|---|
| `npm test` | PASS. 3 test files, 80 tests, 0 failures. |
| `npm run lint` | PASS. 0 errors, 0 warnings. |
| `npm run build` | PASS. JavaScript bundle is 163.42 kB (51.94 kB gzip). |
| `npm run typecheck` | PASS. 0 errors. |

### 4.3 Test Coverage by File

| Test file | Number of tests | Scope |
|---|---|---|
| `availability.test.ts` | 39 | Rules AC1 to AC6, time format, input conversion, data immutability |
| `availability.regression.test.ts` | 19 | Boundary values, rule sequence, many bookings |
| `explainer.test.ts` | 22 | Input validation, text limits, error results, fallback text |

---

## 5. Findings and Recommendations

| No. | Finding | Recommendation |
|---|---|---|
| 1 | `README.md` has two spelling errors: "npm intall" and "explaine.ts". | Correct the two errors. |
| 2 | Issue #1 refers to the duration rule as "AC2 & AC6". The code refers to it as "AC3". | Use the same rule numbers in the issues and in the code. |
| 3 | `package.json` includes `@supabase/supabase-js`. The source code does not use it. | Remove the dependency after a team review. `AGENTS.md` requires a review for all dependency changes. |
| 4 | The package name is still `vite-react-typescript-starter`. | Change the name to a name that identifies this project. |
| 5 | The browser data (`caniuse-lite`) is old. The build shows a warning. | Update the browser data after a team review. |

None of these findings causes an incorrect verdict.

---

## 6. Conclusion

Pull Request #3 closes issues #1 and #2.
The duration message now gives clear instructions to the user.
The booking rules and the booking data did not change.
All tests, the lint tool, the build, and the type check pass.
The `main` branch is in a correct and stable condition.
