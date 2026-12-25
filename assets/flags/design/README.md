# Flag designs

The exact design of each country's flag, one SVG a country (`<id>.svg`, the ids of `data/explore/`). `npm run flags` turns them into clay, `assets/flags/<id>.webp` (`tools/clay-flags.js`).

- From the npm package `svg-country-flags` 1.2.10 (the public-domain flags of Wikimedia Commons). Never draw a flag with AI.
- Colors set to the values on each flag's Wikipedia page: Pakistan `#00401A`, Qatar `#8A1538`, Saudi Arabia `#005430`.
- Every clay flag is 3 wide to 2 high, Qatar's too (its official shape is 28 to 11): Usman's choice, so all the cards match.
- A flag with writing or fine detail goes in `EXACT` in the tool, so its edges are not made uneven. Saudi Arabia's carries the kalima: compare every letter with the design after any change to the tool.
