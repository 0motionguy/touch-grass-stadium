# Measurements

The timings in the README come from here. All runs are from December 30, 2026.

"First build" is the first stadium after a fresh page load, which is the one a player waits for. It was timed on a test page that contains the game's stadiums and nothing else. The variants took turns, so a busy machine slows all of them down equally. Every time is the median of at least five first builds, with the fastest and the slowest in brackets.

| Name | What it is |
|---|---|
| before | the game's old builder in JavaScript |
| JavaScript | the new algorithm in JavaScript, step for step as in `main.blood` |
| Blood | the new algorithm in Blood, `stadium.wasm` |

## Phone: Galaxy S22 Ultra, Chrome

| Stadium | before | Blood | saved |
|---|--:|--:|--:|
| Hong Kong | 2,276 ms (927 to 2,334) | 1,489 ms (1,365 to 1,527) | 35% |
| Clover Hill | 2,375 ms (2,274 to 2,498) | 1,645 ms (626 to 1,750) | 31% |

Clover Hill's lawn wasn't in Blood yet in these runs. The two very fast ones, 927 ms and 626 ms, are single runs in which the phone switched to its full clock speed. An earlier build of the same day, with the same algorithm, had no such outliers:

| Stadium | before | Blood | saved |
|---|--:|--:|--:|
| Hong Kong | 2,346 ms (2,225 to 2,406) | 1,413 ms (1,366 to 1,519) | 40% |
| Clover Hill | 2,460 ms (2,305 to 2,568) | 1,731 ms (1,696 to 1,795) | 30% |

In the game itself, the home screen of a returning player has a stadium in it. On this phone it was ready after 6.2 s with Blood and after 6.8 s without (median of three loads each, by turns).

## Laptop: Core i9-14900HX, Windows 11

This machine changes its speed from one minute to the next. So "saved" compares every run with the "before" run of the same round. The number is the median of all rounds, with the smallest and the largest saving in brackets.

**Chrome 158.0.8127.88**, CPU time of the page's main thread. Hong Kong had five rounds. Clover Hill was timed again in six rounds after its lawn had moved to Blood, and the JavaScript version computes the lawn in the new way as well. Blood was faster than JavaScript in every round:

| Stadium | before | JavaScript | saved | Blood | saved |
|---|--:|--:|--:|--:|--:|
| Hong Kong | 1,271 ms (1,018 to 1,463) | 1,180 ms (982 to 1,290) | 7% (4 to 13) | 896 ms (715 to 940) | 30% (28 to 36) |
| Clover Hill | 1,570 ms (1,193 to 1,639) | 1,288 ms (1,055 to 1,333) | 16% (9 to 21) | 908 ms (772 to 1,055) | 35% (33 to 53) |

The same runs by the clock:

| Stadium | before | JavaScript | saved | Blood | saved |
|---|--:|--:|--:|--:|--:|
| Hong Kong | 1,203 ms (969 to 1,401) | 1,109 ms (925 to 1,245) | 8% (5 to 13) | 817 ms (657 to 850) | 32% (32 to 39) |
| Clover Hill | 1,514 ms (1,149 to 1,607) | 1,240 ms (1,036 to 1,302) | 16% (7 to 23) | 871 ms (730 to 1,001) | 35% (34 to 55) |

God Candle, the stadium in the film, by the clock: 891 ms before (676 to 1,061), 504 ms with Blood (458 to 692).

The lawn by itself: with Blood painting it, the first build of Clover Hill took 146 ms (13%) less CPU time than with Blood everywhere except the lawn. That is the median of 16 rounds in two runs, and it was faster in 15 of them.

Other programs were running during the Clover Hill runs, so their times are higher than on an idle machine. The savings compare runs that were only seconds apart.

The runs in Firefox and WebKit are older than the new lawn, so its saving isn't in the next two tables.

**Firefox 162.0.2**, by the clock:

| Stadium | before | JavaScript | saved | Blood | saved |
|---|--:|--:|--:|--:|--:|
| Hong Kong | 771 ms (564 to 981) | 640 ms (544 to 828) | 9% (−8 to 35) | 706 ms (432 to 745) | 23% (6 to 26) |
| Clover Hill | 836 ms (585 to 866) | 616 ms (569 to 914) | 9% (−9 to 34) | 604 ms (574 to 644) | 23% (−3 to 31) |

Firefox varies a lot from run to run. Blood was faster than JavaScript in seven of the ten rounds.

Our first test ran in the year-old Firefox 146.0.1 that comes with Playwright. There Blood was slower: 940 ms instead of 818 ms in Hong Kong.

**WebKit 26.0**, Safari's engine, in the Windows build that comes with Playwright, by the clock:

| Stadium | before | JavaScript | saved | Blood | saved |
|---|--:|--:|--:|--:|--:|
| Hong Kong | 1,704 ms (1,282 to 2,089) | 1,537 ms (1,278 to 1,845) | 10% (0 to 16) | 1,095 ms (845 to 1,256) | 36% (28 to 42) |
| Clover Hill | 1,629 ms (1,459 to 2,290) | 1,417 ms (1,279 to 1,577) | 5% (2 to 38) | 1,186 ms (1,112 to 1,306) | 27% (24 to 43) |

Here Blood was faster than JavaScript in all ten rounds. We have not measured a real iPhone yet.

## The wet asphalt

An image of 1,728 by 1,152 pixels in Chrome on the same laptop, first call in a fresh browser, median of seven:

| Version | first call |
|---|--:|
| first version, one long loop | 207 ms (185 to 234) |
| first version, one call per row | 169 ms (124 to 187) |
| today's loop, as one long loop | 34 ms (25 to 53) |
| today's loop, one call per row | 22 ms (18 to 32) |

Today's loop handles two pixels at a time, looks up the noise once per cell instead of once per pixel, and rounds without branches.

## The small stadium

`node example.js`, Node 24.5.0. Here "first build" is the median of nine fresh processes:

```
113,104 triangles    first build   later ones
JavaScript              149.3 ms       75.7 ms
Blood                   107.0 ms       50.9 ms
the same to the last bit: yes
```

## The eight stadiums

How much of each stadium Blood builds, the most work a single call needs (the limit is 400 million units), and the memory at the end (the limit is 128 MB). Triangles are rounded to thousands.

| Stadium | Triangles | From Blood | Most work in one call | Memory |
|---|--:|--:|--:|--:|
| Hong Kong | 517,000 | 431,000 | 21 million | 28 MB |
| Clover Hill | 645,000 | 407,000 | 20 million | 31 MB |
| Sunset Pier | 540,000 | 419,000 | 22 million | 30 MB |
| Extra Time | 359,000 | 299,000 | 22 million | 26 MB |
| The Moon | 298,000 | 205,000 | 24 million | 36 MB |
| God Candle | 434,000 | 348,000 | 51 million | 28 MB |
| Pizza Day | 317,000 | 218,000 | 22 million | 25 MB |
| Full Tilt | 322,000 | 230,000 | 22 million | 26 MB |

## Same result?

All eight stadiums were built with the old and the new code and compared, every array and every painted texture: in Chrome with Blood, in Chrome without WebAssembly, in Chrome with Blood stopped on purpose in the middle, in Firefox 162 with Blood, and in WebKit with and without Blood. They were identical every time, with one exception that we added on purpose: the lawn of Clover Hill. The old code let each browser scale its images in its own way. Blood does that itself, so now Chrome, Firefox and WebKit paint exactly the same lawn. In Chrome, no color value differs from the old one by more than 1 of 255. Firefox and WebKit used to scale the grass texture differently, so there 93% are within 3 of 255, and single pixels differ by up to 42. If Blood stops, the game still puts the lawn together on a canvas, and then a value can differ by 1 of 255 from Blood's, in all three browsers. The version in `by-hand.js` matches Blood exactly. Chrome draws the lettering of a few signs in one of two ways from start to start, with the old code too, so a stadium that differed only there was built once more.

`CASES=1000 node --test` passes. The tests also pass with three different builds of `main.blood`: with `--opt 2`, with `--opt 3`, and without SIMD.
