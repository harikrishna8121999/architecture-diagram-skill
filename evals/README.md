# Evaluations

`evals.json` holds scenarios in the format suggested by Anthropic's skill authoring guide:
a `query`, optional input `files`, and `expected_behavior` statements to grade against.

There is no built-in runner. To evaluate a change:

1. Open a fresh agent session in a scratch copy of this repo with the skill installed.
2. Paste each `query` (copy the listed files into place first).
3. Grade each `expected_behavior` line pass or fail. Look at the PNG the agent produced.
4. Run the same queries without the skill once, to see the baseline the skill must beat.
5. Test with the models you plan to support (small models may need more explicit steps).

Add a scenario for every bug report: the query that failed and the behaviour you expected.
