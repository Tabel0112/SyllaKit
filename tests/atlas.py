"""Generate an original, repeatable long-reader fixture. Run from the repository root."""
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


def atlas(folder, output, stations=12):
    manifest = dict(schema=1, code='MAP101', id='survey', revision=1, title='The survey notebook',
                    subtitle='Field geometry and route cards · original reader trial', examMinutes=4,
                    glossary={'leg': 'A straight section of the route.', 'run': 'Horizontal distance.'},
                    sources={'survey': {'label': 'Original survey tasks', 'parts': []}},
                    coverage=[], lessons=[])

    def lesson(key, group, chapter, title, goal, minutes, recap, body, tasks):
        manifest['lessons'].append(key)
        data = dict(group=group, title=title, goal=goal, minutes=minutes, recap=recap)
        if chapter:
            data['chapter'] = chapter
        text = '---\n' + json.dumps(data) + '\n---\n' + body
        for task, prompt, hint, solution in tasks:
            part = task['id']
            manifest['sources']['survey']['parts'].append(part)
            manifest['coverage'].append(dict(source='survey', part=part, skill=task['title'],
                                              lesson=key, practice=part))
            text += '\n::question\n' + json.dumps(task) + '\n::prompt\n' + prompt
            if hint:
                text += '\n::hint\n' + hint
            text += '\n::solution\n' + solution + '\n'
        (folder / (key+'.md')).write_text(text)

    lesson('crossing', 'Getting oriented', 'Two distances', 'Which distance belongs on the sign?',
           'Choose between the marked path and the direct crossing.', 6,
           'Add consecutive legs for a walk. Use the right triangle for a straight crossing.', r"""
From camp the path goes 80 m east, then 60 m north. Each straight section is a [[leg]]. A sign for hikers following the path must include both, so print **140 m**.

::lab survey

## A different question

A radio signal travels directly. The legs meet at a right angle, so the square of the direct distance equals the sum of their squares. Take the positive square root because the distance is positive.

$$\begin{aligned}d^2 &=80^2+60^2\\ &=6400+3600=10000\\ d &=100\text{ m}\end{aligned}$$

| Wording | Quantity | Result |
| --- | --- | --- |
| Follow the path | Add both legs | 140 m |
| Straight across | Use the diagonal | 100 m |

## Why is the shortcut shorter?

Let $a$ and $b$ be positive perpendicular leg lengths. Compare the **squares** first to avoid the square root.

$$\begin{aligned}(a+b)^2-d^2 &=(a+b)^2-(a^2+b^2)\\ &=2ab>0\end{aligned}$$

Both lengths are positive, so the larger square belongs to the longer route. If one leg has length zero the routes tie.

### Check a route in Python

The function below expects nonnegative distances in the same unit. The double star raises a number to a power. The exponent 0.5 takes a square root.

~~~
def crossing(east, north):
    return (east**2 + north**2)**0.5
~~~

> [!caution] A bend alone does not establish a right angle. Check the bearings before using this formula.
""", [
        (dict(id='diagonal', title='Find the diagonal', kind='guided', answer=50),
         'Walk 30 m east and 40 m north. How far are you from camp in a straight line, in metres?',
         'Sketch the corner. Which segment skips it?',
         'East and north are perpendicular. The diagonal is $\\sqrt{30^2+40^2}=50$ m. The full walk is 70 m.'),
        (dict(id='justify', title='Check the sign', kind='independent', marks=2),
         'A walker goes 12 m north, then 5 m east. The trail sign says 13 m. Explain the discrepancy.',
         '', 'One mark for identifying the diagonal. North and east are perpendicular, so the direct distance is $\\sqrt{144+25}=13$ m.\n\nOne mark for the corrected sign. The path follows both legs, so it must say $12+5=17$ m.')])
    lesson('legend', 'Getting oriented', 'Two distances', 'How long is the line on paper?',
           'Translate a direct distance to map length.', 3, 'Convert to centimetres, then divide by the scale denominator.', """
A scale of 1:2000 means 1 cm represents 2000 cm, or 20 m. A 100 m crossing therefore takes 5 cm on the map.

## Hold the drawing fixed

Predict the ground distance if the line stays 3 cm and the denominator doubles. Each centimetre now covers twice as much.

::lab scale
""", [
        (dict(id='paper', title='Draw the path', kind='independent', answer=7),
         'At 1:2000 how many centimetres represent 140 m?', '', 'Divide 140 m by 20 metres per centimetre to get 7 cm.'),
        (dict(id='relay', title='Plan the radio link', kind='exam', marks=2),
         'The path runs 90 m north then 120 m east. Draw the direct radio link at 1:3000. State its paper length and show why.',
         '', 'One mark for the perpendicular shortcut, $\\sqrt{90^2+120^2}=150$ m. One for the conversion. Each centimetre represents 30 m, so draw a 5 cm line between the endpoints.')])
    lesson('climbing', 'Reading elevation', None, 'Does a steady average mean a steady climb?',
           'Compare the overall grade with a short steep section.', 4, 'Use the rise and run of the same section.', """
Grade is vertical gain divided by horizontal distance, expressed as a percent. A gain of 20 m over a [[run]] of 200 m gives 10%. The steeper part may be hidden in that average.

::lab trail

## Change one quantity at a time

Keep the gain fixed. Doubling the horizontal distance halves the grade because the denominator doubles.

::lab grade
""", [(dict(id='slope', title='Check a detour', kind='guided', answer=8),
       'Gain 12 m over a horizontal 150 m. What is the grade in percent?', 'How much rise per 100 metres?',
       'The ratio is 12/150. Multiply by 100 for 8%.')])
    for n in range(1, stations+1):
        a, b = 3*n, 4*n
        lesson('point-'+str(n), 'Station drills', None, f'Station {n} · radio distance',
               'Identify the direct line from the given offsets.', 1, f'The direct distance is {5*n} m.',
               f'The beacon is {a} m east and {b} m north of station {n}. Sketch the right angle before calculating.',
               [(dict(id=f'beacon-{n}', title=f'Beacon {n}', kind='independent', answer=math.hypot(a,b)),
                 'How long is the radio link in metres?', '', f'The offsets are perpendicular. Take the square root of {a*a} + {b*b} to get {5*n} m.')])
    (folder/'course.yml').write_text(json.dumps(manifest))
    subprocess.run(['npm','run','build','--',str(folder),str(output)],check=True)


if __name__ == '__main__':
    with TemporaryDirectory() as folder:
        atlas(Path(folder), 'dist/atlas.html')
