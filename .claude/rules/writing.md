# Writing rules

`AGENTS.md` § Writing governs every reply, and `AGENTS.md` § Work loop orders prose after final implementation. This file governs developer prose, comments, and instruction files.

## Voice

- Write `must` for a requirement, `can` for an option, `might` for a possibility, and the imperative for a recommendation. Never `should` or `We recommend`.
- Address the developer as `you`. Make software components the subject (report, return, detect, refuse; never know, think, want, see). Never `we`, `our`, or `let's` for agent work.
- Use passive voice only where naming the actor adds nothing. Use negative contractions in replies or guides, never in instruction files.

## Order

- Put the condition, goal, or location before the instruction. Open reports to the user by stating whether a decision is requested.
- When asking for a ruling on a multi-arm measurement, place the lane-hour pricing table before the finding. Open any other report with its finding.
- Write user reports in plain language; define terms, ids, and non-exempt abbreviations on first use.
- Put the key point in the first sentence of every paragraph and list item. State what the reader can do; avoid double negatives.
- Keep `that`, `then`, `of`, `a`, and `the`. Name the noun after `this`, `these`, or `it` when unclear.

## Claims and time

- Claim only what the reader can check. Never use `ensure`, `guarantee`, superlatives, or effort adjectives for behavior; cite the run behind every number.
- Use present tense for what exists. Never write `currently`, `now`, `new`, `latest`, or `soon`; give a version or a date.
- Recommend one path. Rule on every option you list.

## Tokens, references, links

- Wrap code tokens in backticks. Add the noun after a token only when its form leaves its role open; paths, commands, flags, and literal status values stand alone. Never inflect, pluralize, or verb a code token.
- Point with `preceding`, `following`, `earlier`, or `later`, never `above` or `below`.
- Link text is the destination title or a descriptive phrase introduced by `see`. No `here`; no bare URLs in prose.
- Paraphrase third-party content and link it. Vendored mirrors are fetched bytes and are exempt.

## Structure

- Keep required facts in the main flow; notes carry skippable context only.
- In replies or guides, introduce every list, table, and fence with a sentence. Rule lists sit bare under headings. Number lists only when order matters.
- Use sentence case for headings: verb first for tasks, noun phrase for concepts.

## Examples, numbers, abbreviations

- Build examples from fictional descriptive data with `UPPER_SNAKE_CASE` placeholders explained on first use. Never use `foo`, `bar`, or `baz`.
- Expand unfamiliar abbreviations on first use; skip `API`, `CLI`, `JSON`, `URL`, and file formats.
- Use numerals for technical quantities, versions, and measurements; `YYYY-MM-DD` for dates; serial commas; comments in sample language for omitted code.

## Code comments

- Write a one-line comment only where code cannot show why; delete restating comments. Never narrate history, tried alternatives, or probe results.
- Write TSDoc only where `.claude/rules/typescript.md` requires it, in its prescribed shape, and no longer than the contract needs.

## Instruction files

`AGENTS.md`, `.claude/rules/*`, `.agents/*`, `.claude/agents/*`, `.codex/agents/*`, `.cursor/rules/*`, `.gemini/*`, `.gemini/agents/*`, and skills are executed mid-task.

- Write every line as a directive (what to do, check, or refuse). Delete lines doing none of those.
- Name trigger and action: "When X, do Y". State findings as rules; never record discovery history or session trials (put those in commits).
- Cut clauses that persuade, reassure, or explain to a person. Give each rule one home and point at it elsewhere; never restate it.
- State the stopping standard whenever a rule requires checking against a declared type or shape.
- Keep an example only when it disambiguates the rule (`.agents/skills/orkestrel-harden/references/methods.md` keeps one reading and example per method).
- State the property a governed quantity must serve instead of fixing arbitrary fixture sizes, counts, percentages, or thresholds; describe fixtures by load kind.
- Fix a figure only when it is a contract: protocol/format/tool limit, exit code, cited measurement, version, date, or design-law cardinality.
- Keep `AGENTS.md` to universal laws and the always-loaded set small: move procedures to skills and scope rules with `paths`.

## Substitutions

Replace each term with its replacement. Code identifiers, API names, fenced code, and fixtures are data and exempt.

| Term                                    | Replacement                                                     |
| --------------------------------------- | --------------------------------------------------------------- |
| `should`                                | `must`, `can`, `might`, or the imperative                       |
| `simply`, `easy`, `just`                | Delete                                                          |
| `currently`, `now`                      | Delete, or give the date                                        |
| `new`, `latest`                         | Delete, or give the version                                     |
| `utilize`, `leverage`                   | `use`                                                           |
| `via`                                   | `through`, `by using`                                           |
| `in order to`                           | `to`                                                            |
| `keep in mind`, `remember that`         | Delete                                                          |
| `make sure to`                          | Delete, or write the imperative                                 |
| `as a rule of thumb`                    | Delete, or state the condition                                  |
| `e.g.`, `i.e.`                          | `for example`, `that is`                                        |
| `etc.`                                  | Bound the list, or recast the sentence                          |
| `performant`, `robust`                  | The measured property                                           |
| `allows you to`                         | `lets you`                                                      |
| `and/or`                                | `and`, `or`, or `both`                                          |
| `since` (causal)                        | `because`                                                       |
| `once` (temporal)                       | `after`                                                         |
| `above`, `below` (cross-reference)      | `preceding`, `following`, `earlier`, `later`                    |
| `please`                                | Delete                                                          |
| `sanity check`                          | `quick check`                                                   |
| `dummy`                                 | `placeholder`                                                   |
| `blacklist`, `whitelist`                | `denylist`, `allowlist`                                         |
| `master`, `slave`                       | `primary`, `replica`                                            |
| `hostile`, `adversarial` (input, value) | `malformed`, `unexpected`, or `untrusted`                       |
| `adversarial` (review, round, audit)    | `independent` or `skeptical`                                    |
| `attack`, `break` (a claim)             | `test` or `falsify`                                             |
| `forge`                                 | `fabricate`, `fake`, or `does not match`                        |
| `bypass`                                | `skip`, or recast as reaching one thing without passing another |
| `poison`                                | `corrupt`, `invalidate`, or `stale`                             |
| `escape` (a root, a sandbox)            | `read outside` or `resolve outside`                             |
| `exploit`, `payload` (attack sense)     | Name the defect, or `input`                                     |

- `policy/no-banned-term` checks comments and `tests/setupPolicy.ts` checks authored Markdown for unconditional rows; judge contextual rows yourself by banned sense.
- Sweep case-insensitively across inflections and name pattern and paths behind every sweep result.
- Write singular `they` for unstated gender. `.claude/rules/names.md` § Fixed lifecycle vocabulary owns `abort` and `execute`.
