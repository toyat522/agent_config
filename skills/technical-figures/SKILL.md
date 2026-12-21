---
name: technical-figures
description: Draw, build and review technical figures (architecture and workflow diagrams, mechanism explainers, data figures) that a reader can put directly on a slide or share on its own. Use when asked to draw, diagram, sketch or visualize a system, algorithm, workflow, design or result, to make a figure or slide graphic, or to review one.
---

# Technical Figures

Make one figure a reader can put on a slide or share on its own. A reader new to the example should see what it is
about, where to start, and what to learn. Start from
[assets/example-system-architecture.html](assets/example-system-architecture.html).

## Deliver

- Deliver one HTML file with inline SVG, or a standalone SVG. Add no scripts, tabs, panels or dashboards unless
  interaction is the point.
- Keep the page plain, a white background with a title, the SVG and its key. Spend the effort on the diagram, not on
  cards, shadows or decoration. Omit subtitles.
- For a slide, also export the diagram alone as an SVG with the key drawn inside it and a PNG at 2x scale, and leave
  the title to the slide.

## Content

- Name the subject in the title as a plain phrase without a colon. For a data figure, lead with the finding the data
  support. Use Title Case for titles and headings.
- Draw what the reader reasons about, the components, what passes between them, the loops, and where decisions
  happen. Choose the representation that makes the key relationship click. For an algorithm, show the data
  structure at the decisive moment with the operation visible on it.
- Give each box a plain name and at most one short line on what it does, written as an action with its trigger and
  units ("new observation every 0.25 m of walking or 15° turn"). Prefer everyday names to code identifiers, and keep
  an identifier only as the small second line when the reader needs it.
- Stay true to the source. Every name, count, arrow and state comes from the code, configuration, logs or document,
  not memory. Coin no terms, and define each term, symbol and unit where it first appears.
- Write labels a newcomer can read without asking. Name the subject and what happens to it ("a new prompt starts a
  new episode", not "restarts it"). Use no colons, semicolons or dashes.
- Make the drawing and the numbers agree. Don't draw a subset as if it were the whole set, show each item's state
  at each step, and give steps of a sequence the same measures in aligned columns.
- Keep one worked example recognizable from input to outcome, generic enough to show the mechanism. Carry the same
  objects, positions and colors across views, and align views that are compared.

## System Architecture

- Draw the system as it runs, in one neutral style. Leave out what is new or changed and parts that do not run.
- Keep the overview at one level. Leave versions, package names, topics, message types, tensor shapes, flags and
  clocks to a lower-level figure. Name the data inside the boxes where it enters and leaves, such as "prompt",
  "observation" and "waypoints", and label an arrow only when its ends don't explain it.
- Nest boxes only where containment is the architecture, such as a runner holding a bundle holding two models. Give
  distinct sources their own boxes, and draw every real input of each component.
- Make the human input stand out with a person icon, a real example input in quotes and the command they run.
- Route lines in straight horizontal and vertical segments, about 20 px apart, with clear space for each label and no
  junction dots. Give one recurring control signal its own color and explain it in the key.
- For a captured graph such as a ROS graph, draw large subsystems as one box, drop orphans, clocks, tf and launch
  processes, route by hand, and say in one line under the figure what was left out.

## Style

- Use the NVIDIA palette. Black `#000000` text, gray `#5E5E5E` secondary text, `#F4F4F4` fills and `#8C8C8C`
  outlines for neutral groups. NVIDIA Green `#76B900` is the one accent, with a `#ECF6D9` wash for highlighted fills.
  For more categories use CPU Blue `#0071C5`, Amethyst `#5D1682` and Fluorite `#FAC200` (fills only). Show good
  outcomes in Emerald `#008564` and bad ones in Garnet `#890C58`. Don't rely on color alone.
- Set text in `"NVIDIA Sans", Arial, Helvetica, sans-serif` and code in `"Roboto Mono", monospace`.
- Size text for a projected slide. At a viewBox about 1300 px wide, use at least 14 px for any text, 16 px bold for
  box names and about 19 px for zone titles. Widen boxes rather than shrink text.
- Keep every label clear of other labels, lines and outlines by at least 8 px. Budget about 0.55 em per character
  for regular text and 0.6 em for bold, because SVG text does not wrap.
- Label evidence next to its marks, and explain unfamiliar symbols once in a compact key.

## Build and Check

1. Decide the one relationship the figure must make obvious and where the reader starts.
2. Lay it out on a grid, left to right and top to bottom, with gutters for arrows and labels.
3. Write SVG with explicit coordinates and a `viewBox`, defining arrowheads once in `<defs>`.
4. Render it in a headless browser at about 1440 px and 800 px wide, open the image, and fix clipping, overlaps and
   misplaced labels until clean.
5. Check every box, arrow and label against the source. Then have an independent reviewer with access to the same
   sources check each one and cite its evidence, and confirm each finding in the source before fixing it.
6. Copy the file to a numbered backup before each revision.
7. Deliver the file paths.

## Review a Figure

Read the artwork on its own first, then check each dense region for overlap, clipping and faint text. Follow the
reading order and find the evidence for the main claim. Give each flag a location, the reading problem and a fix.
