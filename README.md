# Statistical mechanics lab

Strata Lab is a browser-based collection of simulations and analysis tools for complex systems and statistical mechanics. [Open the student lab](https://jlaval-gh.github.io/Statistical-mechanical/).

| Subject | Experiments |
| --- | --- |
| [Growing interfaces](https://jlaval-gh.github.io/Statistical-mechanical/#studio/snow) | Compare snow, ballistic deposition, traffic, restricted growth and crystal terraces with surface relaxation and independent deposition. Measure growth, spatial roughness and finite-size scaling. |
| [Traffic flow](https://jlaval-gh.github.io/Statistical-mechanical/#studio/traffic) | Expand the road and height profile, follow one car across a detector and measure the corresponding height change. |
| [The viscoelastic city](https://jlaval-gh.github.io/Statistical-mechanical/#studio/city) | Drive a city and a material through the same rush hour. Compare two moments with equal accumulation, then measure the throughput loop and its Deborah-number loss peak. |
| [Branching networks](https://jlaval-gh.github.io/Statistical-mechanical/#studio/branching) | Play the pressure-loaded bead-removal game from Steve Mould’s *We Can See Forces Now*. Compare matched pulls under polarizing glasses and fit rearrangement sizes across packings. Squeeze a disc, apply a point load, form a funnel arch and measure dilation during shear. |
| [Self-organized criticality](https://jlaval-gh.github.io/Statistical-mechanical/#studio/soc) | Drive an open-boundary stochastic sandpile. Compare avalanche sizes, durations and areas across lattice sizes. |

Each subject has a field guide. The analysis tools run in the browser and export observations as CSV.

## Local development

Use Node.js 22 or later. Run `npm run dev` and open the local URL printed by the server. Run `npm test` for the model and measurement tests. The application is served directly from `dist/` and edits take effect on refresh.

GitHub Pages serves the contents of `dist/` after the tests pass on `main`.
