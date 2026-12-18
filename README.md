# RF Matching & Stability

**Small-signal analysis.** At 1.90 GHz the wider BFU520 match traded 2.37 dB of gain for a larger sampled band. Its minimum stability factor µ fell below unity in 250 of 250 tolerance trials.

[Visual case study](https://soramax.xyz/hardware/rf/) · [Reproduce](#reproduce) · [Results](#results) · [All hardware projects](https://soramax.xyz/hardware/)

[![Two BFU520 gain curves across 400 to 2000 MHz with target frequency and low-frequency risk indicated.](docs/images/gain.svg)](docs/images/gain.svg)

*At 1.90 GHz the focused network gives 13.14 dB and the wider one 10.77 dB. Both bands reach the data limit.*

## How much gain does a wider band cost?

Using public BFU520 two-port data from the scikit-rf example archive, the comparison varies the reactive matching elements and series damping. The focused network uses 4 Ω of damping on each side. The wider design uses 12 Ω and meets the joint criteria over more sampled frequencies.

Compare the [component values](data/matching.csv) and [two-port calculation](src/small.py). The wider match looks attractive near the target, yet the 400–500 MHz samples expose a stability risk. A value below unity calls for a termination study. It does not demonstrate oscillation.

Each frequency had to meet input and output return-loss limits, a gain floor and stability criteria. The contiguous span around the target grew from 300 to 950 MHz. The source file stops at 2 GHz, so the upper edge is unknown.

## Results

BFU520 at 5 V, nominal 10 mA, 50 Ω ports. Both return losses must reach 10 dB, gain must stay within 3 dB below its target value or higher, K > 1 and |Δ| < 1. Each network had 250 uniform ±5% component trials, seed 189.

| BFU520 | Focus | Wide |
| --- | --- | --- |
| Gain at 1.90 GHz | 13.14 dB | 10.77 dB |
| Observed band | 1700–2000 MHz | 1050–2000 MHz |
| Minimum nominal µ | 1.026 | 0.865 |
| Trials with µ < 1 | 19 / 250 | 250 / 250 |

[Focus](data/focus.csv) · [Wide](data/wide.csv) · [Trials](data/tolerance.csv) · [Power sweep](data/power.csv) · [Compression](data/compression.csv)

A separate 1 MHz ngspice study used an adapted Diotec BC337-25 example model from KiCad. Across 102 operating points, changing bias from 0.80 to 1.05 V moved the interpolated output compression point from 12.40 to 14.78 dBm. This experiment gives no power rating for the BFU520.

[![Scatter plot of minimum stability factor µ across 250 tolerance trials per network.](docs/images/stability.svg)](docs/images/stability.svg)

*The minimum µ fell below 1 in 19 focused trials and all 250 wide trials. Both designs need an out-of-band review.*

[![Separate 1 MHz BC337-25 gain compression curves at two bias voltages.](docs/images/compression.svg)](docs/images/compression.svg)

*The markers show 1 dB compression. The output powers belong only to the BC337-25 model.*

## Reproduce

Expect 37 points per match, 19 and 250 trials below unity, and 102 main sweep points. This checks derived tables without vendor files. For independent small-signal analysis use scikit-rf 2.3.0, NumPy 2.3.5, pandas 3.1.2 and SciPy 1.16.3 with the [archived Touchstone input](https://raw.githubusercontent.com/scikit-rf/scikit-rf/0b055ecdb295c29336c2132745bbe12c83911765/doc/source/tutorials/BFU520_05V0_010mA_NF_SP.s2p) as models/bfu.s2p. The separate nonlinear source was bc337-25_spice.lib in the Royer demo of KiCad 10.0.5, adapted for ngspice 46. Neither model is included.

From the repository root, use an activated Python 3.11.9 environment and Node.js 24.22.0.

~~~sh
python verify.py
node figures.mjs
~~~

[Verification](verify.py) prints results to the terminal. The [plot script](figures.mjs) rebuilds the SVG figures in [docs/images](docs/images).

## What remains open

Calculated BFU520 small-signal response and a separate BC337-25 nonlinear simulation. No RF bench measurements.

Add frequency-selective damping, bias circuitry and board parasitics, then repeat the stability analysis before building either network.
