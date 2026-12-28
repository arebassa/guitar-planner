# Session time, rest and recovery

From the functional audit of 2026-12-27 (#552, #614, #615, #616, #625).

**Time split.** `session-time.service` is the only place that splits a session into practice, rest and pause, always recalculated from `PracticeTimeEvent` (ADR-0005).

- Overlapping intervals are discounted once; time both paused and resting is pause.
- A rest counts for what was actually rested, skipped or not.
- Completing a Practice closes what was left open. Events still open on Practices completed before that are read as ending with the Practice; no data is rewritten.
- A rest left open never lasts longer than planned (`plannedSeconds`, 30 for older events) plus the pauses during it.
- The running counter is the time since the start minus pauses.

**Rest.** The server decides it: `restBetweenExercises`, `restDurationSeconds`, and every `longRestEveryNExercises` performed exercises `longRestDurationSeconds` (without a duration there is no long rest). Read from the Template at execution time, as before. The screen only runs what `activeRest` says, so a reload resumes it.

**Paused means still.** While the Practice is paused the execution content is inert and shortcuts are ignored, from the moment "Pausar" is pressed and without waiting for the server. The exercise's own pause also stops advancing by hand (button and shortcut), not only its timers; rest and pre-start countdowns do not move. Resuming the session leaves an exercise paused if it had been paused with its own button. During a Rest the shortcuts do nothing, since the next exercise is not on screen.

**Reload.** The running exercise's active time is kept in the browser's `localStorage`. Time with the page closed is not counted. The exercise's inner state (questions, counters) is not restored, and the screen says so and offers to start over. Another browser or device cannot recover it. Nothing is measured until "Empezar", even if the session is resumed; starting over discards the saved time; a reload on the rating form comes back to the rating form.

**Only a running session.** The execution screen offers the exercises only when the Practice is in progress or paused. Opened by URL for a pending one it offers to start it (or points to the other active one), and for a finished one it points to the history. Opening a URL never starts a session.
