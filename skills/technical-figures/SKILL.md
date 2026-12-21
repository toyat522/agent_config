---
name: technical-figures
description: Draw, build and review technical figures (architecture and workflow diagrams, mechanism explainers, data figures) that a reader can put directly on a slide or share on its own. Use when asked to draw, diagram, sketch or visualize a system, algorithm, workflow, design or result, to make a figure or slide graphic, or to review one.
---

# Technical Figures

Make a figure a reader can put directly on a slide or share on its own. It should be clear what the figure is about,
where to start, and what the reader can learn by looking. Assume an intelligent reader new to the specific example.
Give them the context they need at the point of use.

## Deliver a Figure, Not an App

- **Make one figure.** When asked for a diagram or a visual, deliver a self-contained SVG, or one HTML file with
  inline SVG and CSS. Add no scripts, build steps, tabs or panels unless interaction is the point. A dashboard of
  text, tables and controls is not a diagram.
- **Keep the page plain.** Spend the effort on the diagram, not on the page around it. Use a white background, a
  title, the SVG and its key, with no cards, shadows, panels or decorative styling.
- **Let the picture carry it.** Give each box a name and at most a short fragment. Leave long explanations to the
  source, and keep on the artwork only what the reader needs to follow it. If a region reads like a document, cut it.
- **Draw what the reader reasons about.** Show the components, what passes between them, the loops, and where checks and
  decisions happen. Show a repeated attribute (such as "uses the robot" or "checked independently") as a small icon
  explained once in a key.
- **Size panels by importance.** A supporting panel stays smaller than the main one, and only as large as its content
  needs.
- **Support the review when asked.** When the reader wants a design discussion, put a numbered marker at each
  decision point on the artwork and list the choices one line each, so readers can propose a change by number. Leave
  markers and step lists off an overview of how a system works, because the arrows already give the order.
- **Stay true to the source.** Names, counts, flows and terminal states come from the system or document the figure
  depicts. When the design changes, redraw the affected part and do not leave a state the design no longer has.
- **Use plain words.** Name things as the source does or in everyday words. Coin no terms, and define any term the
  reader must carry on the artwork where it first appears.

Start from [assets/example-system-architecture.html](assets/example-system-architecture.html), a plain page with a
headline, one diagram and a key.

## Establish the Subject and the Reader's Task

- Name the subject or operation in the main headline. For an explanation, name the idea that carries to another
  example. For a data report, lead with the specific finding when the data support it. Put a worked-example answer
  beside the evidence that produces it.
- Use Title Case for natural-language titles, subtitles, and nested headings. Preserve the spelling of symbols, units,
  acronyms, and identifiers. Prefer a single-line headline at a comfortable size. For a longer title, balance the line
  breaks and avoid a stranded word. Write the title as a plain phrase without a colon, such as "Alpamayo on Isaac ROS
  Deploy" rather than "Alpamayo on Isaac ROS Deploy: The Running Stack". Keep colons and semicolons out of labels and
  action lines too. Join clauses with "and" or "then" instead.
- Omit the subtitle by default. Use a short fragment when it adds context the title needs, such as the scope of the
  comparison or the shared setup. Place it close to the headline and give it enough visual weight to belong there.
- Make the main task visually prominent when the reader needs one. Use active, specific headings at real steps or
  decisions. Let position, alignment, and grouping establish the reading order.
- Put the defining qualifier of a central term in its heading or label, such as the dimension it spans or the
  condition it holds under, so a reader who skips the body still gets the idea. Cut clauses from a heading that
  restate what the elements below already show.
- Order cases from typical to exceptional. Show the common or favorable case first, then the adverse case labeled as
  such with a line on why it is adverse, then the aggregate evidence.

## Make the Picture Carry the Reasoning

- Choose the representation around the relationship that makes the idea click. Show the objects, states, or
  quantities the reader acts on. Put the decision and its consequence beside that evidence. For an algorithm, show the
  data structure at the decisive moment and make the operation visible on it.
- When something changes, carry the same objects, identifiers, colors, and spatial reference across views. Redraw the
  affected structure at representative moments when that makes the change easier to see. For direct comparisons,
  align the views, use comparable scales, and make the shared setup easy to find.
- Let form explain structure. Use a bracket to give a group visible extent, a continuous loop to show wraparound, or
  an exploded view when depth matters. Use an inset when it reveals a meaningful difference that the main view cannot
  show. Choose the form that fits the subject.
- Introduce terms, symbols, and units where they are needed. Tie parts of an equation to the marks they describe
  through matching labels, placement, or color. Group symbols by role or units when the reader must carry several at
  once. Typeset formulas and check their final appearance.
- Keep one worked example recognizable from input to outcome. Show enough of the setup to interpret the comparison.
  State the population, units, denominator, or reference value where a missing detail would change what the reader
  concludes.
- Define every term, index, and reference point on the artwork where it first appears, so a reader without a
  presenter never meets an unlabeled symbol later. Label the values along an axis of the example itself, and say what
  a group of items shares.
- When a word carries more than one meaning in the figure, build the concept in an explainer. Draw one instance, then the
  same construction repeated over the varying dimension, then the combined result. Name its anchor and its extent.
  Reuse the same drawing in later panels, and draw only the objects the construct involves.
- Make the drawing and the count agree. If a label counts a full set, do not draw a subset as if it were the whole.
  Remove marks that imply more or less than the label states.
- Show the state of each item at each step (done, pending, dropped) with distinct encodings, and say what the step
  does. A full set drawn under a step that touches only part of it reads as full work.
- Label the axes of any grid or matrix, and keep each label within the extent of what it labels. Emphasize the active
  member among similar labels. Explain a bracket with a leader line to a short label placed in free space.
- Choose an example generic enough to show the mechanism. Avoid degenerate or symmetric setups that hide it, and
  space steps far enough apart that the change shows.
- Give each step of a sequence the same measures in the same aligned columns, one row per step. A skipped step
  implies missing data. Check every number against its source. When a supplied value disagrees, show the measured one
  and say so.

## Draw a System Architecture

- **Draw the system as it runs.** Show the components on the path that runs, in one neutral style. Leave out what
  is new or changed, which branch or merge request a part comes from, and parts that exist but do not run. Give
  that its own list or figure when the reader asks for a change review.
- **Give each box its name and at most one short line on what it does.** Leave out versions, package names,
  launch files, configuration flags, file sizes and other provenance. Add a line only when the name alone leaves the
  reader unsure what the box does, and write it as an action with its trigger and units, such as "new observation
  every 0.25 m of walking or 15° turn" rather than "step every 0.25 m or 15°".
- **Keep the overview at one level.** Draw the arrows between components and leave interface names such as topics,
  ports and message types to a lower-level figure. Label an arrow only when its ends do not explain it, in plain
  words such as "velocity", "plan done" or "new prompt".
- **Nest boxes only where containment is the architecture.** A runner that holds a bundle that holds two models, or
  a node split into an input side, a runner and an output side, earns nesting. A group box or subtitle that only
  repeats a package name does not. Give distinct sources their own boxes, such as joint states and IMU, even when
  one component reads both.
- **Make the human input stand out.** Show who acts and how with a person icon, a real example of the input in quotes
  (such as the default prompt), the command they run, and a labelled arrow into the system.
- **Draw every real input of a drawn component.** Check each component's inputs in the source and draw each one,
  even when it adds a line, because a missing input misstates what the component depends on.
- **Route lines on a grid and give them room.** Use straight horizontal and vertical segments. Keep parallel
  channels about 20 px apart, give each arrow label clear space (move a row rather than squeeze a label between
  boxes), and draw splits as plain branches without junction dots. Give one recurring control signal, such as an
  episode start, its own colour and explain it once in the key.
- **Write labels a newcomer can read without asking.** Name the subject and what happens to it instead of using a
  pronoun or shorthand. Write "a new prompt starts a new episode" rather than "restarts it", and "repeats its last
  observation" rather than "re-sends the same one". When a reader asks what a label means, rewrite the label.
- **Simplify a lower-level graph by hand when it is small.** For a captured graph such as a ROS graph, draw a large
  subsystem (a simulator, a controller manager) as one box, drop orphans, clocks, tf and launch processes, mark
  parts that were not in the capture as dashed, and route the lines by hand rather than accept tangled auto-layout
  curves. Say in the caption what was left out and link the full capture.

## Use Visual Hierarchy and Restraint

- Use readable weights and strong contrast throughout. Give important labels a distinct treatment through weight,
  size, color, enclosure, or placement. Use matching styles and positions for comparable results. Distinguish an
  example outcome from a general result visually while giving both the emphasis they earn.
- Give related elements a clear home. Align labels, balance whitespace, and give each panel and figure edge breathing
  room. Reserve clear space for text around plots and geometry. Inspect the figure at its intended display size for
  clipping, collisions, and labels that appear attached to the wrong mark.
- Use the NVIDIA palette and fonts. Draw in black `#000000` ink and gray `#5E5E5E` secondary text on white, with
  `#F4F4F4` fills and `#8C8C8C` or `#CDCDCD` outlines for neutral groups. Use NVIDIA Green `#76B900` as the one
  accent, with a `#ECF6D9` wash for filled highlights and black text on green. For further categories use Emerald
  `#008564`, CPU Blue `#0071C5`, Amethyst `#5D1682`, Garnet `#890C58` and Fluorite `#FAC200` (fills only, too
  light for text or thin lines). Set text in `"NVIDIA Sans", Arial, Helvetica, sans-serif` and code in
  `"Roboto Mono", monospace`.
- Assign colors by meaning and carry those meanings through diagrams, formulas, keys, and captions. Show favorable
  outcomes in Emerald and adverse ones in Garnet, so NVIDIA Green stays the accent. Use shape, pattern, position, or
  wording to make important distinctions readable without color.
- Label central evidence close to its marks. Give unfamiliar symbols and abbreviations a compact key in a distinct
  place. Pair each actual symbol with a short meaning and keep each pair visually closer than neighboring entries. Use
  intuitive shorthand when it saves space.
- Use concise phrases and short sentences. Keep supporting text when it supplies a missing premise or explains a
  decisive relationship. Check each extra caption, bracket, inset, or badge by covering it and asking what becomes
  harder to understand. Preserve source credits with the figure's metadata by default. Place them on the artwork when
  required or requested. Keep the identifying context the reader needs on the figure.
- Reserve light gray for secondary text. A sentence that states the premise, the problem, or the result uses dark ink
  at a readable size. If a skimmer would skip it, restyle it. Give the headline result of a comparison a banner with
  large numbers rather than a sentence.
- Prefer table-like spacing to prose for statistics. Use aligned columns for the step, what is counted, and the values,
  so the reader can read across and down.
- Keep wrapped labels balanced. Never stack lines that grow longer, and use one line when it fits. In a numbered
  list, indent wrapped text under the first word after the number, and keep one indent across comparable labels.
- Keep every label clear of its neighbors. It must not cross another panel, outline, mark, or label. Wrap text to the
  width of its column, rotate a label only if it is shorter than what it labels, and use a leader line to free space
  instead of squeezing text beside a mark.

## Build and Check

1. **Decide the one relationship** the figure must make obvious, and where the reader starts.
2. **Lay it out on a grid.** Read left to right and top to bottom, align boxes of the same kind, and leave gutters for
   arrows and their labels.
3. **Write SVG with explicit coordinates** and a `viewBox`. Define arrowheads and repeated icons once in `<defs>`
   and reuse them with `<use>`. SVG text does not wrap, so budget about 0.55 em per character for regular sans text and
   0.6 em for bold, and keep labels at least 8 px from edges, lines and other labels.
4. **Render it and look.** Screenshot it in a headless browser at its display size (about 1440 px wide for a slide,
   and about 800 px), with a throwaway browser profile. Open the image and check every region for clipping,
   collisions, truncation and labels attached to the wrong mark. Fix and repeat until clean.
5. **Check it against the source.** Check every name, count, arrow, direction and state by reading the code,
   configuration and logs rather than memory or summaries. Then have an independent reviewer, such as another agent
   with read access to the same sources, check each box, arrow and label and cite its evidence. Confirm each finding
   in the source before fixing it, because a reviewer without access may have checked a stale copy.
6. **Keep each version.** Copy the file to a numbered backup before each revision, so a change the reader dislikes
   can be undone exactly.
7. **Deliver** the file path. If asked to host it, serve the file statically, for example
   `python3 -m http.server <port> --bind 127.0.0.1`, and confirm that it responds.

## Review a Figure

When reviewing a figure, read the artwork on its own first. Then zoom into each dense region and check for overlap,
clipping, and text that is too faint to be read. Follow the intended sequence and identify the visible evidence for
the main claim. Ground each flag in a location, a specific reading difficulty, and a visual change that could resolve
it.
