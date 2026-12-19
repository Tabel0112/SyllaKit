---
title: How far is the walk?
goal: Turn a map measurement into metres, then work backwards without guessing.
minutes: 7
recap: "Match units first. Paper to ground multiplies by N. Ground to paper divides by N. A larger N shortens the paper line for the same road."
---
A path from a dock to a cabin measures **3 cm** on a map marked **1:2000**. Is that a short walk or a long hike?

## Read the legend

The [[ratio]] **1:N** compares lengths in the same units. Here the [[denominator|second number]] $N=2000$ means that one centimetre on paper covers 2,000 centimetres on the ground.

> [!example] Three centimetres cover three such lengths. Multiply to get $3\times 2000=6000$ cm. Each group of 100 centimetres makes a metre, so divide by 100.

Here $d_{\rm cm}$ is the paper length in centimetres and $d_{\rm m}$ is the ground distance in metres.

$$d_{\rm m}=\frac{d_{\rm cm}\,N}{100}=\frac{6000}{100}=60$$

The walk is **60 m**. This assumes a uniform scale and a measurement along the route.

> Predict what happens when the line stays 3 cm but N doubles. Then slide to 4000 and read the bar in metres.

::lab scale

## Reverse the trip

What if **the actual walk stays fixed** at 60 m? A new map at 1:4000 packs twice as much ground into each centimetre. The line should be shorter.

Convert the walk back to 6,000 cm, then divide by the ground length per paper centimetre.

$$d_{\rm cm}=\frac{100\,d_{\rm m}}{N}=\frac{6000}{4000}=1.5$$

The map line is now **1.5 cm**.

> [!error] Dividing 60 by 4000 directly would mix metres with centimetres.

::question
id: outward
feedback: One map centimetre covers 25 m. Count all four lengths before entering the distance.
kind: guided
title: Along the ridge
answer: 100
::prompt
On a 1:2500 map a trail measures 4 cm. Write the conversion, then enter the ground distance in metres.
::hint
Find the ground distance for one map centimetre first.
::solution
Each centimetre represents 2,500 cm. Four represent $4\times2500=10000$ cm. Divide by 100 cm per metre to get **100 m**. Counting four lengths of 25 m works too.

::question
id: return
feedback: Each centimetre covers 30 m. Count how many 30 m stretches fit into 150 m.
kind: independent
title: Mark the campsite
answer: 5
::prompt
A campsite is 150 m along a straight path. How many centimetres from the start should you mark it on a 1:3000 map?
::hint
The map distance is unknown. How far does one paper centimetre take you?
::solution
A map centimetre covers $3000/100=30$ m. The number of such lengths in 150 m is $150/30=5$. Mark the site **5 cm** along the line.

::question
id: compare
kind: exam
title: Two editions
review:
  - {label: "Convert to matching units", lesson: scale, heading: Read the legend}
  - {label: "Keep the trail length fixed", lesson: scale, heading: Reverse the trip}
marks: 3
::prompt
A straight trail is 90 m long. Find its paper length on a 1:3000 map and on a 1:6000 map. Justify the change.
::solution
The trail is $90\times100=9000$ cm. That takes $9000/3000=3$ cm on the first map. Each paper centimetre now covers twice as much ground, so the line halves to $9000/6000=1.5$ cm.

One point each for matching units, finding 3 cm and explaining 1.5 cm. Using metres per map centimetre is equivalent.

::question
id: route
feedback: The scale gives centimetres on the ground. Convert to metres and account for all five lengths.
kind: exam
title: Reading the trail
review:
  - {label: "Convert from map to ground", lesson: scale, heading: Read the legend}
options: ['20 m', '200 m', '2000 m']
answer: 1
::prompt
How far does a 5 cm line on a 1:4000 map represent?
::solution
Each map centimetre represents 40 m because $4000/100=40$. Five lengths give $5\times40=200$ m.
