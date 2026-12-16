# Review checklist

Look at the rendered PNG, then check each line. Fix the spec and render again until every line passes.

**Reads at a glance**
- [ ] The main flow is clear in 5 seconds and runs one way (left to right, or top to bottom).
- [ ] The diagram answers the user's question, and shows nothing that does not help answer it.
- [ ] 5-15 nodes. More? Split into an overview and detail diagrams.

**Layout**
- [ ] No edge passes through a node. No label covers a node or another label.
- [ ] Few or no edge crossings.
- [ ] Width-to-height ratio between about 4.5:1 and 1:3. If not, change `direction`.
- [ ] Related nodes sit next to each other (reorder `nodes`, or group them).
- [ ] Every edge can be traced on its own: no two edges run on the same line, no edge crosses a group title.

**Text**
- [ ] Node labels are 1-3 words and fit on one line. Technology is in `sublabel`.
- [ ] Edge labels are short and only where they add meaning.
- [ ] Names match the user's or the code's names (service names, not invented ones).

**Meaning**
- [ ] Every node has the right icon (no monograms unless intended). No two different nodes share an icon.
- [ ] Guards and filters sit inside the path they check. Side concerns (evals, monitoring) sit outside the main flow.
- [ ] Same `kind` = same role everywhere. Legend is on when colours carry meaning.
- [ ] Groups show real boundaries (network, account, cluster, team, trust zone).
- [ ] Async flows are dashed. Sequences have `step` numbers.
- [ ] Arrow direction matches the direction of the call or data flow; say which in the subtitle if unclear.

**Delivery**
- [ ] The renderer printed "No warnings."
- [ ] SVG and PNG are where the user expects them. Editable exports exist if the user wants to edit.
