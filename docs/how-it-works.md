# How it works

## 1. The land

Satellites measured the height of the land every 30 metres. The pipeline averages this to cells of 180 metres, in a rectangle around the district.

**Towns were the hard part.** Radar sees roofs. In the first version, every town was a small hill, and stayed dry in every flood. That is the most dangerous mistake that such a map can make. Now the pipeline finds dense places from population data, takes the lowest quarter of each cell, which is often a street, and cuts off everything that stands out over a short distance. Slopes and wide hills stay.

## 2. The river

Many lines on a map are canals. The pipeline follows the named river, takes all water near it, and leaves out small pieces that do not belong to it.

## 3. The flood

Each cell has a height and a depth of water. Between two cells, the water gets faster when one surface is higher than the other, and slower through friction. This is repeated in small steps, for 48 hours of flood. A step is as long as the wave speed allows: deep water needs shorter steps.

When you raise the gauge, all river cells stand higher by that much, and stay there.

## 4. Embankments

A line that you draw becomes higher edges between cells, 4 metres above the land. Water can only cross when it stands higher. The simulation then runs again. Both results are compared cell by cell: who is dry now, and who is wet now?

## 5. The check

The flood maps come from UNOSAT. In 2025 they also say which places the satellites looked at, so only those count. The maps of 2022 do not say it, so there all cells count. Rain also left ponds in the fields, so only water that hangs together with the river counts as its flood.

## Questions that people ask

**Why is 0.42 good enough?** It is good enough to learn how floods move, not to plan with. Simple methods reach 0.10 to 0.24 on the same data. The site shows the result of each district in plain words, also when it is bad.

**Is the check fair, if you choose the best height?** No measured river levels are used. The check says: with the right height, does the water go to the right places? It cannot say which height will come.

**How do you know that the engine is right?** One test compares it with an exact solution for a wave on flat land. Others check that water spreads the same way in every direction, that it comes to rest at the height of the river, that it never goes through a wall, and that a river that does not rise floods nothing.

**Why no server?** There is nothing secret or shared. The data files are small, and the visitor's device does the work. The "back end" is the pipeline: it runs once, is tested, and writes plain files.

**What would you do next?** Add the known embankments and barrages, which would help most in Chiniot and Multan. Then real river levels over time instead of one height.
