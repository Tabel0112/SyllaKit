---
title: Which trail is steeper?
goal: Use map scale and two elevations to compare climbs of different lengths.
minutes: 6
recap: "Grade is 100 × rise ÷ horizontal run, with lengths in matching units. A larger climb may have a smaller grade."
---
A trail climbs **20 m**. Your friend says it must be steep. Would you agree if the trail crossed an entire valley? You need to know how far the climb spreads **horizontally**.

## Two distances, two jobs

A map looks down from above. On a uniform 1:5000 map, a straight route drawn 4 cm long has a horizontal [[run]] of $4\times5000/100=200$ m. That is the distance across the ground plane, not along the sloping surface.

Start at an elevation of 90 m and finish at 110 m. The vertical [[rise]] is $110-90=20$ m. Average grade tells us the rise **per 100 horizontal metres**.

$$\text{grade}=100\,\frac{\text{rise}}{\text{run}}\%=100\frac{20}{200}\%=10\%$$

A grade of 10% means 10 metres up per 100 metres across.

> [!caution] A grade of 10% does not mean 10 degrees. The run must be positive, and both distances must use the same units.

> Predict the effect of doubling the horizontal run with the rise fixed. Change the slider to 400 m, then try a flat trail.

::lab grade

## What can the map hide?

A trail rising steadily and a trail ending in a short, steep pitch can have the same endpoints. Their **average** grades agree. To compare stretches you need intermediate measurements.

Halfway across, the solid trail reaches only **95 m**. It starts at 90 m and ends at 110 m. Which half climbs faster? Compare the two halves below.

::lab trail

> [!key] The first 100 m gain 5 m, the last 100 m gain 15 m. The final stretch has a **15%** grade even though the whole climb averages **10%**.

::question
id: climb
feedback: Use the change in elevation over the horizontal distance. Multiply the ratio by 100 for a percentage.
kind: guided
title: Between two huts
answer: 8
::prompt
A straight path measures 5 cm on a 1:4000 map. Its elevations are 70 m and 86 m in that order. Find the average grade as a percentage. Enter just the number.
::hint
First turn the paper measurement into horizontal metres. What must you subtract to get the vertical distance?
::solution
One paper centimetre represents 40 m. The run is $5\times40=200$ m and the rise is $86-70=16$ m. The grade is $100(16/200)\%=8\%$.

::question
id: steeper
kind: independent
title: A bigger climb
marks: 2
::prompt
Trail A rises 30 m in 500 horizontal metres. Trail B rises 18 m in 200 horizontal metres. Which has the greater average grade? Show the comparison and explain why total rise alone can mislead.
::hint
Compare both climbs per 100 metres.
::solution
Trail A gains $100(30/500)=6$ m per 100 m. Trail B gains $100(18/200)=9$ m per 100 m. **B** has the greater grade, 9% versus 6%. The greater total rise on A is spread over a much longer distance.

Award one mark for a valid common-distance comparison, one for the conclusion and explanation. Comparing 30/500 and 18/200 directly also works.
