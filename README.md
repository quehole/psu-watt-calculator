# WattWise — PSU Watt Calculator

A dependency-free PC power estimator built with vanilla HTML, CSS and JavaScript.

**Live repository:** https://github.com/quehole/psu-watt-calculator

## Features

- CPU and GPU reference database covering Intel, AMD and NVIDIA / Intel Arc graphics.
- Motherboard, RAM, storage, cooling, fan, lighting and peripheral estimates.
- Quantity controls for drives, fans, USB devices and other accessories.
- Custom components with editable wattage and quantity.
- Optional overclocking / elevated power-limit allowance.
- Configurable system margin and PSU utilization target.
- PSU capacity recommendation rounded to a common capacity.
- Live power breakdown and copyable build summary.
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
5. Divide the resulting estimated load by the selected target utilization.
6. Round up to the next supported PSU capacity.

The calculator uses **DC output load** for PSU sizing. PSU efficiency is informational and does not increase the required DC output capacity. Efficiency affects AC input draw from the wall.

## Data quality and limitations

The built-in database is a practical starter catalogue, not an exhaustive list of every CPU and GPU ever released. Values are reference estimates, not live telemetry or guarantees for every board-partner SKU.

- CPU TDP / processor base power is not the same as maximum package power. Some CPUs can draw substantially more under motherboard-enforced turbo limits.
- GPU total board power varies by exact model, factory overclock, power limit and board partner. Transient excursions are not fully represented by a steady-state wattage estimate.
- Motherboard, memory, storage, cooling and accessory values are approximate. Actual USB power depends on the device and port.
- Integrated graphics, multiple GPUs, PCIe cards and unusual custom loops should be represented with custom entries if not explicitly listed.
- The efficiency selector is intentionally not part of the PSU sizing formula.

Always verify the exact CPU and GPU specifications, PSU 12V capacity, connector count (including 12V-2x6 / 12VHPWR where applicable), PSU dimensions, protections and independent reviews before buying. A wattage recommendation cannot certify PSU quality or compatibility.

## Extending the database

Edit `data.js`. CPU entries use `[name, brand, watts]`; GPU entries use `[name, watts]`; motherboard entries use `[name, watts]`. Storage, cooling and accessory entries use `[name, wattsEach]`.

Please record the source and exact SKU when adding or correcting component values.

## License

No license has been specified yet.