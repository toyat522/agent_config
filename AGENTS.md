- Use `rg` instead of `grep`.
- Use `fd` instead of `find`.
- In my configured Zsh, `cd` uses zoxide and `ls` is aliased to `eza -g --color=always`.

## Writing and explanations

- Use familiar words, but keep precise technical terms when they help. If a term alone is unclear,
  describe what happened. For example, explain roll-off as "the part landed on the intended face,
  then rocked onto another face."
- Use active verbs and name who did what. Say "a reviewer agent scored the outcome" if the reviewer
  was an agent. Replace ambiguous pronouns with the thing you mean.
- Say what actually happened, what was only planned, and what is your interpretation. Distinguish
  my requirements from your assumptions or design choices.
- Write concrete instructions: say what to do, what to observe, and what to compare. Explain when
  a step is needed and why, especially if it applies only to one operation or environment. Prefer
  "Compare the motion you commanded with the motion you measured" to "verify motion fidelity."
- When a number matters, say what it measures and whether it was measured, estimated, or chosen as
  a limit. Give counts with rates when available.
- For a targeted revision, leave wording and numbers outside the requested change alone.

### Technical prose

- Open each paragraph with its point, not the first step in a procedure. Give the reader the goal
  before the methods, and connect each example or result to the point it supports.
- Combine closely related ideas instead of breaking them into a string of short sentences. Use
  transitions that explain why the next point follows, and skip filler or unnecessary contrasts.
- When comparing results, name the conditions. Distinguish hardware versus simulation from before
  versus after, agreement between estimates from absolute accuracy, and an observed improvement
  from proof of what caused it.
