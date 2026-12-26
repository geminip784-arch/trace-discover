# Flag designs

The exact design of each country's flag, one SVG a country (`<id>.svg`, the ids of `data/explore/`). `npm run flags` turns them into clay, `assets/flags/<id>.webp` (`tools/clay-flags.js`).

- From the npm package `svg-country-flags` 1.2.10 (the public-domain flags of Wikimedia Commons). Never draw a flag with AI.
- Colors set to the values on each flag's Wikipedia page: Pakistan `#00401A`, Qatar `#8A1538`, Saudi Arabia `#005430`, China `#EE1C25` and `#FFFF00`, Egypt's red `#C8102E`, France `#000091` and `#E1000F`, India `#FF671F`, `#046A38` and `#06038D`, Italy `#008C45`, `#F4F5F0` and `#CD212A`, the USA `#B31942` and `#0A3161`. The others keep the package's own colors.
- Peru's is the flag with its coat of arms (the state flag); people also fly it plain, without the shield.
- Every clay flag is 3 wide to 2 high, Qatar's too (its official shape is 28 to 11): Usman's choice, so all the cards match.
- A flag with writing or fine detail goes in `EXACT` in the tool, so its edges are not made uneven. Saudi Arabia's carries the kalima: compare every letter with the design after any change to the tool.
