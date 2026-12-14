# WattWise — PSU Watt Calculator

A dependency-free PC power estimator built with vanilla HTML, CSS and JavaScript.

**Live repository:** https://github.com/quehole/psu-watt-calculator

## Features

- Live searchable catalogue currently indexing 6,437 CPUs and 2,864 GPUs through GetTechAPI, with per-model power specifications loaded on selection.
- Built-in fallback CPU/GPU entries when the live catalogue is unavailable.
- Manual CPU and GPU power overrides for missing or unusual specifications.
- Motherboard, RAM, storage, cooling, fan, lighting and peripheral estimates.
- Quantity controls for drives, fans, USB devices and other accessories.
- Custom components with editable wattage and quantity.
- Optional overclocking / elevated power-limit allowance.
- Configurable system margin and PSU utilization target.
- PSU capacity recommendation rounded to a common capacity.
- Live power breakdown and copyable build summary.
- Transparent component-load versus added-margin figures.
- Side-by-side PSU capacity scenarios at 70%, 75% and 80% target utilization.
- Responsive interface; no framework, build step, backend or API key.

## Run locally

Open `index.html` in a browser, or serve the directory with any static file server:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Calculation model

1. Add the selected CPU, GPU and motherboard reference values.
2. Add memory, storage, cooling, fans, lighting and accessories based on quantities.
3. Add custom component wattage and optional tuning allowance.
4. Apply the configurable system margin.
5. Apply the selected system margin to show a planning load separately from the component subtotal.
6. Divide the planning load by the selected target utilization.
7. Round up to the next supported PSU capacity. Alternative 70%, 75% and 80% scenarios are shown for comparison.

The calculator uses **DC output load** for PSU sizing. CPU power uses maximum rated power when the selected record provides it, otherwise its published TDP; GPU power uses the selected record's published TDP / board-power field. PSU efficiency is informational and does not increase the required DC output capacity. Efficiency affects AC input draw from the wall.

## Data quality and limitations

The live catalogue is supplied by GetTechAPI's static JSON dataset. At the time this integration was added, its index listed 6,437 CPU records and 2,864 GPU records. It spans desktop, laptop, workstation and server products, but its maintainers describe it as curated and growing rather than a guaranteed list of every chip ever released. It is therefore much broader than the original starter list, but it must not be advertised as literally every CPU/GPU ever made. The catalogue index is loaded when the page opens; detailed power data is fetched only for the selected models. A small built-in list remains available if the remote catalogue cannot be reached.

- CPU TDP / processor base power is not the same as maximum package power. Some CPUs can draw substantially more under motherboard-enforced turbo limits.
- GPU total board power varies by exact model, factory overclock, power limit and board partner. Transient excursions are not fully represented by a steady-state wattage estimate.
- Motherboard, memory, storage, cooling and accessory values are approximate. Actual USB power depends on the device and port.
- Integrated graphics, multiple GPUs, PCIe cards and unusual custom loops should be represented with custom entries if not explicitly listed.
- The efficiency selector is intentionally not part of the PSU sizing formula.

Always verify the exact CPU and GPU specifications, PSU 12V capacity, connector count (including 12V-2x6 / 12VHPWR where applicable), PSU dimensions, protections and independent reviews before buying. A wattage recommendation cannot certify PSU quality or compatibility.

## Data source and attribution

CPU and GPU catalogue data is provided by [GetTechAPI](https://github.com/GetTechAPI/TechAPI), licensed under **CC BY-SA 4.0**. This project attributes that dataset and its use is subject to the same share-alike terms. The app fetches its public static JSON indexes and selected model records from [GetTechAPI's hosted dataset](https://gettechapi.github.io/TechAPI/). The original local fallback list and motherboard, RAM, storage, cooling and accessory estimates are maintained in `data.js`.

To extend the local fallback, CPU entries use `[name, brand, watts]`; GPU entries use `[name, watts]`; motherboard entries use `[name, watts]`. Storage, cooling and accessory entries use `[name, wattsEach]`. For every manual correction, record the exact SKU and source.

## License

No license has been specified yet.