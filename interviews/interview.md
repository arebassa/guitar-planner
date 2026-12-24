# Interview log — guitar-planner

Each entry documents one iteration (branch / push). Fill in after completing a push.

---

## 2026-12-24 — feature/issue-544-actual-exercise-duration

**What went well**

- Comparing the new stopwatch with the existing countdown showed that the exercise's own pause never froze the countdown.

**What was painful or slow**

- `ng build` crashed inside lmdb while `ng serve` shared `.angular/cache`, hiding a real type error. `docker compose run --rm -v /app/.angular frontend npm run build` avoids it.

**What I'd do differently**

- Look for existing timers and fields before adding new ones.

**Workflow improvements to try next iteration**

- Build with an isolated `.angular` volume while the dev stack is up.

---

## Iteration template

### [YYYY-MM-DD] — <branch-name or short description>

**What went well**

-

**What was painful or slow**

-

**What I'd do differently**

-

**Workflow improvements to try next iteration**

-

---
