/**
 * SolarArrayMatrix — Generates 256 unique off-grid solar engineering pages across 4 datasets:
 *  - arrays.json    (84 solar panel array sizing & series/parallel string configs)
 *  - mppt.json      (60 cold-weather Voc spike & MPPT charge controller voltage safety checks)
 *  - batteries.json (60 LiFePO4 battery bank & cloudy-day autonomy guides)
 *  - kits.json      (52 real-world off-grid cabin, RV, vanlife & home backup solar kits)
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Temp correction factor per NEC 690.7 (crystalline silicon ~ -0.30%/°C from 25°C / 77°F)
function calcColdVoc(stcVoc, minTempF) {
  const tempC = (minTempF - 32) * (5 / 9);
  const deltaC = 25 - tempC;
  const factor = 1 + Math.max(0, deltaC) * 0.0033;
  return +(stcVoc * factor).toFixed(1);
}

// 1. 84 Solar Array Sizing Pages (14 array wattages × 3 system voltages × 2 wiring topologies)
const arrayWattages = [400, 600, 800, 1000, 1200, 1600, 2000, 2400, 3200, 4000, 4800, 6400, 8000, 10000];
const sysVolts = [12, 24, 48];
const topologies = [
  { key: 'series', label: 'Series String (High-Voltage MPPT)', seriesBias: true },
  { key: 'series-parallel', label: 'Series-Parallel String (Balanced Voc)', seriesBias: false }
];

const arrays = [];
for (const watts of arrayWattages) {
  const panelW = watts >= 1600 ? 400 : 200;
  const panelVoc = panelW === 400 ? 37.2 : 24.3;
  const panelIsc = panelW === 400 ? 13.7 : 10.4;
  const panelCount = Math.max(2, Math.round(watts / panelW));

  for (const vSys of sysVolts) {
    for (const topo of topologies) {
      let inSeries, inParallel;
      if (topo.seriesBias) {
        inSeries = Math.min(panelCount, vSys === 12 ? 3 : vSys === 24 ? 5 : 10);
        while (panelCount % inSeries !== 0 && inSeries > 1) inSeries--;
        inParallel = Math.max(1, Math.round(panelCount / inSeries));
      } else {
        inParallel = Math.min(panelCount, panelCount >= 4 ? 2 : 1);
        inSeries = Math.max(1, Math.round(panelCount / inParallel));
      }

      const stringVoc77 = +(panelVoc * inSeries).toFixed(1);
      const stringVoc0F = calcColdVoc(stringVoc77, 0);
      const stringVocNeg20 = calcColdVoc(stringVoc77, -20);
      const arrayIsc = +(panelIsc * inParallel).toFixed(1);
      const necMinAmpacity = Math.ceil(arrayIsc * 1.56); // NEC 690.8 1.25 × 1.25
      const mpptAmps = Math.ceil((watts / vSys) * 1.05);
      const mpptVoltageClass = stringVoc0F <= 95 ? 100 : stringVoc0F <= 145 ? 150 : stringVoc0F <= 240 ? 250 : 450;
      const summerKwh = +((watts * 5.2 * 0.80) / 1000).toFixed(2);
      const winterKwh = +((watts * 2.5 * 0.80) / 1000).toFixed(2);
      const pvWireAwg = necMinAmpacity <= 25 ? '10 AWG PV' : necMinAmpacity <= 40 ? '8 AWG PV' : necMinAmpacity <= 65 ? '6 AWG PV' : '4 AWG PV';
      const recBatteryKwh = +((winterKwh * 2.2) / 0.85).toFixed(1);
      const slug = `${watts}w-${vSys}v-${topo.key}-solar-array-calculator`;

      arrays.push({
        slug,
        watts,
        vSys,
        topoKey: topo.key,
        topoLabel: topo.label,
        panelW,
        panelCount,
        inSeries,
        inParallel,
        stringConfig: `${inSeries}S${inParallel}P`,
        stringVoc77,
        stringVoc0F,
        stringVocNeg20,
        arrayIsc,
        necMinAmpacity,
        mpptAmps,
        mpptVoltageClass,
        summerKwh,
        winterKwh,
        pvWireAwg,
        recBatteryKwh,
        shortLabel: `${watts.toLocaleString()}W ${vSys}V Solar Array (${inSeries}S${inParallel}P ${topo.key === 'series' ? 'Series' : 'S-P'})`,
        title: `${watts.toLocaleString()}W Solar Array on ${vSys}V (${inSeries}S${inParallel}P ${topo.key === 'series' ? 'Series' : 'Series-Parallel'}): MPPT, Cold Voc & Wire Size`
      });
    }
  }
}

// 2. 60 Cold-Weather Voc & MPPT Voltage Limit Pages (10 controllers × 6 panel string scenarios)
const mpptControllers = [
  { name: 'Victron SmartSolar 100/50', maxV: 100, maxA: 50, vSys: '12V/24V' },
  { name: 'Victron SmartSolar 150/60', maxV: 150, maxA: 60, vSys: '12V/24V/48V' },
  { name: 'Victron SmartSolar 250/100', maxV: 250, maxA: 100, vSys: '12V/24V/48V' },
  { name: 'EcoFlow DELTA 2 (60V PV Input)', maxV: 60, maxA: 15, vSys: 'Power Station' },
  { name: 'EcoFlow DELTA Pro (150V PV Input)', maxV: 150, maxA: 15, vSys: 'Power Station' },
  { name: 'Anker SOLIX F2000 (60V PV Input)', maxV: 60, maxA: 20, vSys: 'Power Station' },
  { name: 'BLUETTI AC200L (145V PV Input)', maxV: 145, maxA: 15, vSys: 'Power Station' },
  { name: 'Renogy Rover 40A (100V MPPT)', maxV: 100, maxA: 40, vSys: '12V/24V' },
  { name: 'EG4 6000XP Hybrid (480V MPPT)', maxV: 480, maxA: 17, vSys: '48V Hybrid' },
  { name: 'EG4 18kPV All-in-One (600V MPPT)', maxV: 600, maxA: 25, vSys: '48V Hybrid' }
];
const stringScenarios = [
  { label: '2× 200W Panels (2S)', count: 2, pW: 200, voc: 24.3, isc: 10.4 },
  { label: '3× 200W Panels (3S)', count: 3, pW: 200, voc: 24.3, isc: 10.4 },
  { label: '3× 400W Panels (3S)', count: 3, pW: 400, voc: 37.2, isc: 13.7 },
  { label: '4× 400W Panels (4S)', count: 4, pW: 400, voc: 37.2, isc: 13.7 },
  { label: '6× 400W Panels (6S)', count: 6, pW: 400, voc: 37.2, isc: 13.7 },
  { label: '10× 400W Panels (10S)', count: 10, pW: 400, voc: 37.2, isc: 13.7 }
];

const mppt = [];
for (const ctrl of mpptControllers) {
  for (const sc of stringScenarios) {
    const stcVoc = +(sc.count * sc.voc).toFixed(1);
    const voc32F = calcColdVoc(stcVoc, 32);
    const voc0F = calcColdVoc(stcVoc, 0);
    const vocNeg20 = calcColdVoc(stcVoc, -20);
    const safeAt77 = stcVoc <= ctrl.maxV;
    const safeAt0F = voc0F <= ctrl.maxV;
    const maxSafePanels0F = Math.max(1, Math.floor(ctrl.maxV / calcColdVoc(sc.voc, 0)));
    const slug = slugify(`${ctrl.name}-${sc.label}-cold-voc-check`);

    mppt.push({
      slug,
      controllerName: ctrl.name,
      maxV: ctrl.maxV,
      maxA: ctrl.maxA,
      vSys: ctrl.vSys,
      scenarioLabel: sc.label,
      panelCount: sc.count,
      panelW: sc.pW,
      totalW: sc.count * sc.pW,
      stcVoc,
      voc32F,
      voc0F,
      vocNeg20,
      isc: sc.isc,
      safeAt77,
      safeAt0F,
      maxSafePanels0F,
      shortLabel: `${ctrl.name.split(' (')[0]} + ${sc.label}`,
      title: `Can ${ctrl.name} Handle ${sc.label} in Winter? (Cold Voc Safety Check)`
    });
  }
}

// 3. 60 LiFePO4 Battery Bank & Cloudy Autonomy Pages (12 battery bank sizes × 5 daily load tiers)
const bankSizes = [
  { kwh: 1.28, desc: '12V 100Ah LiFePO4 (1.28 kWh)', v: 12, ah: 100 },
  { kwh: 2.56, desc: '12V 200Ah / 24V 100Ah LiFePO4 (2.56 kWh)', v: 24, ah: 100 },
  { kwh: 5.12, desc: '48V 100Ah Server-Rack LiFePO4 (5.12 kWh)', v: 48, ah: 100 },
  { kwh: 7.68, desc: '24V 300Ah LiFePO4 Bank (7.68 kWh)', v: 24, ah: 300 },
  { kwh: 10.24, desc: '48V 200Ah Dual Server-Rack Bank (10.24 kWh)', v: 48, ah: 200 },
  { kwh: 15.36, desc: '48V 300Ah 3-Rack LiFePO4 Bank (15.36 kWh)', v: 48, ah: 300 },
  { kwh: 20.48, desc: '48V 400Ah 4-Rack Off-Grid Bank (20.48 kWh)', v: 48, ah: 400 },
  { kwh: 25.6, desc: '48V 500Ah 5-Rack Cabin Bank (25.6 kWh)', v: 48, ah: 500 },
  { kwh: 30.72, desc: '48V 600Ah Whole-Home LiFePO4 Bank (30.72 kWh)', v: 48, ah: 600 },
  { kwh: 40.96, desc: '48V 800Ah Homestead LiFePO4 Bank (40.96 kWh)', v: 48, ah: 800 },
  { kwh: 51.2, desc: '48V 1000Ah 10-Rack Ranch Bank (51.2 kWh)', v: 48, ah: 1000 },
  { kwh: 3.84, desc: '12V 300Ah RV Lithium Bank (3.84 kWh)', v: 12, ah: 300 }
];
const dailyLoads = [1.5, 3.0, 5.0, 8.0, 12.0];

const batteries = [];
for (const b of bankSizes) {
  const usableKwh = +(b.kwh * 0.90 * 0.88).toFixed(2); // 90% DoD * 88% inverter eff
  for (const loadKwh of dailyLoads) {
    const autonomyDays = +(usableKwh / loadKwh).toFixed(2);
    const autonomyHours = Math.round(autonomyDays * 24);
    const solarNeededSummerW = Math.ceil((loadKwh * 1000) / (5.0 * 0.80));
    const solarNeededWinterW = Math.ceil((loadKwh * 1000) / (2.5 * 0.80));
    const slug = slugify(`${b.kwh}kwh-${b.v}v-lifepo4-battery-${loadKwh}kwh-daily-load`);

    batteries.push({
      slug,
      bankKwh: b.kwh,
      bankDesc: b.desc,
      vSys: b.v,
      ah: b.ah,
      usableKwh,
      dailyLoadKwh: loadKwh,
      autonomyDays,
      autonomyHours,
      solarNeededSummerW,
      solarNeededWinterW,
      shortLabel: `${b.kwh} kWh (${b.v}V) Bank @ ${loadKwh} kWh/Day`,
      title: `How Long Will a ${b.kwh} kWh ${b.v}V LiFePO4 Battery Last on ${loadKwh} kWh/Day?`
    });
  }
}

// 4. 52 Real-World Off-Grid Solar Application Kits
const kitDefs = [
  ['Off-Grid Tiny House (400 sq ft)', 'Cabin & Tiny Home', 3200, 10.24, 48, 3000, 'Fridge, Starlink, lights, water pump, mini-split daytime'],
  ['Weekend Off-Grid Hunting Cabin (800 sq ft)', 'Cabin & Tiny Home', 2400, 10.24, 48, 3000, 'Full fridge, lights, well pump, TV, occasional microwave'],
  ['Full-Time Off-Grid Homestead Cabin (1,200 sq ft)', 'Cabin & Tiny Home', 6400, 20.48, 48, 6000, 'Fridge, chest freezer, 12K mini-split, well pump, Starlink, laundry'],
  ['2,000 Sq Ft Off-Grid Family Home', 'Whole-Home Solar', 10000, 30.72, 48, 12000, 'Dual heat pumps, induction range, well pump, full appliances'],
  ['1,500 Sq Ft Hybrid Grid-Tie + Battery Backup Home', 'Whole-Home Solar', 8000, 20.48, 48, 10000, 'Critical loads subpanel + net metering + storm blackout UPS'],
  ['Whole-Home Emergency Blackout Solar Subpanel', 'Whole-Home Solar', 4800, 15.36, 48, 6000, 'Fridge, freezer, furnace blower, sump pump, Starlink, lights'],
  ['Sprinter / Transit Camper Vanlife (No AC)', 'RV & Vanlife', 600, 3.84, 12, 2000, '12V fridge, MaxxAir fan, Starlink Mini, induction single-burner, laptops'],
  ['Sprinter / ProMaster Vanlife (With 12V/24V AC)', 'RV & Vanlife', 1200, 7.68, 24, 3000, '24V DC RV air conditioner, 12V fridge, Starlink, induction cooktop'],
  ['30-Amp Travel Trailer Boondocking Solar Kit', 'RV & Vanlife', 1200, 5.12, 24, 3000, '13.5K BTU RV AC w/ soft-start, fridge, microwave, Starlink'],
  ['50-Amp Fifth-Wheel Full-Time Boondocking Array', 'RV & Vanlife', 2400, 10.24, 48, 5000, 'Dual RV ACs (staggered), residential fridge, washer, work-from-RV'],
  ['Class A Diesel Pusher Roof Solar Upgrade', 'RV & Vanlife', 2000, 10.24, 48, 5000, 'Residential fridge, Starlink, convection microwave, bedroom AC'],
  ['Truck Bed Camper Lightweight Solar Setup', 'RV & Vanlife', 400, 2.56, 12, 1500, '12V compressor cooler, diesel heater, LED lighting, phones'],
  ['Teardrop Trailer Ultra-Portable Solar Kit', 'RV & Vanlife', 200, 1.28, 12, 1000, '12V cooler, roof fan, CPAP, phone/camera charging'],
  ['Detached 2-Car Garage Workshop Solar Kit', 'Workshop & Farm', 2400, 5.12, 48, 4000, 'Table saw, miter saw, air compressor, LED shop bays, battery chargers'],
  ['30x40 Pole Barn Off-Grid Shop & Mini-Split Solar', 'Workshop & Farm', 4800, 15.36, 48, 6000, '24,000 BTU garage mini-split, shop tools, 240V air compressor'],
  ['12x16 Backyard She-Shed / Home Office Solar', 'Workshop & Farm', 1600, 5.12, 24, 3000, '9,000 BTU mini-split, dual monitors, Starlink, coffee maker'],
  ['10x12 Tool Shed Lighting & Charger Solar Kit', 'Workshop & Farm', 400, 1.28, 12, 1000, 'LED shop lights, cordless tool battery chargers, small fan'],
  ['Off-Grid 1/2 HP Submersible Well Pump Solar', 'Workshop & Farm', 1600, 5.12, 48, 3000, '2,400W starting surge 1/2 HP well pump filling cistern'],
  ['Off-Grid 1.5 HP Deep Well Pump (240V) Solar', 'Workshop & Farm', 3200, 10.24, 48, 6000, '240V split-phase inverter for 6,000W LRA deep well startup'],
  ['Heated Chicken Coop Winter Solar Kit', 'Workshop & Farm', 600, 2.56, 12, 1500, 'Automatic coop door, heated waterer, radiant brooder plate, cameras'],
  ['Horse Barn & Pasture Water Trough De-Icer Solar', 'Workshop & Farm', 1200, 5.12, 24, 2000, 'Barn LED aisles, fence energizer, 1,000W tank de-icer'],
  ['Greenhouse Ventilation & Grow-Light Solar Array', 'Workshop & Farm', 1600, 5.12, 24, 3000, 'Exhaust fans, circulation blowers, misting pump, winter heat mat'],
  ['Off-Grid Starlink Standard + Remote Office Solar', 'Emergency & Comms', 600, 2.56, 12, 1000, 'Starlink Gen 3 (65W 24/7), laptop, monitor, router (2-day cloudy reserve)'],
  ['24/7 Remote Security Camera & Gate Opener Solar', 'Emergency & Comms', 200, 1.28, 12, 500, '4G/LTE NVR cameras, PoE switch, automatic driveway gate motor'],
  ['Off-Grid CPAP + Medical Oxygen Concentrator Backup', 'Emergency & Comms', 1200, 5.12, 24, 2000, '5L O2 concentrator (350W continuous) + ResMed CPAP overnight'],
  ['240V Level 2 Off-Grid EV Charging Solar Carport', 'EV & High-Power', 8000, 25.6, 48, 12000, '32A–40A daytime EV solar charging + home backup storage'],
  ['120V Level 1 Slow EV Solar Shed Charger', 'EV & High-Power', 2400, 10.24, 48, 3000, '12A (1.44 kW) daytime EV top-off (~40 miles/day added)'],
  ['Solar Pergola Patio Shade & Entertainment Array', 'Cabin & Tiny Home', 3200, 10.24, 48, 5000, 'Bifacial glass roof panels powering outdoor fridge, TV, lights & grid offset'],
  ['Off-Grid Shipping Container Home (20 ft) Solar', 'Cabin & Tiny Home', 2400, 10.24, 48, 3000, '9,000 BTU mini-split, fridge, induction burner, Starlink'],
  ['Off-Grid Shipping Container Home (40 ft) Solar', 'Cabin & Tiny Home', 4800, 15.36, 48, 6000, '18,000 BTU mini-split, full kitchen, water heater, laundry'],
  ['48V Golf Cart / Utility UTV Solar Shed Charger', 'EV & High-Power', 800, 2.56, 48, 2000, 'Daily recharge for 48V LiFePO4 golf cart or electric UTV'],
  ['Off-Grid Dock & Boat Lift Solar Power System', 'Workshop & Farm', 800, 2.56, 24, 2500, 'Boat lift motor, dock floodlights, fish-cleaning station pump'],
  ['Sailboat & Catamaran 48V Cruising Solar Arch', 'RV & Vanlife', 1600, 10.24, 48, 5000, 'Watermaker, marine fridge/freezer, Starlink Marine, induction galley'],
  ['Skoolie (School Bus Conversion) Full Roof Solar', 'RV & Vanlife', 3200, 15.36, 48, 5000, '12K–18K BTU mini-split, residential fridge, full remote office'],
  ['Off-Grid Food Truck Quiet Solar + LiFePO4 Kit', 'EV & High-Power', 2400, 15.36, 48, 6000, 'Commercial prep fridges, POS, hood fan, espresso (replaces loud gas gen)'],
  ['Mobile Detailing Trailer Solar & Battery Rig', 'EV & High-Power', 1200, 5.12, 24, 3000, 'Pressure washer, shop vac, steamer, polisher without gas fumes'],
  ['Solar Pool Pump Variable-Speed Direct Array', 'Workshop & Farm', 1600, 5.12, 48, 3000, 'Runs 1.5 HP variable-speed pool filter pump 8 hrs/day off sun'],
  ['Off-Grid A-Frame Mountain Cabin (Snow Load Voc)', 'Cabin & Tiny Home', 4800, 20.48, 48, 6000, 'Steep 60° snow-shedding panels + -20°F cold Voc MPPT headroom'],
  ['Desert Homestead Air-Conditioned Off-Grid Array', 'Cabin & Tiny Home', 6400, 20.48, 48, 8000, 'High-heat 105°F derated panels running 24K BTU mini-split all afternoon'],
  ['Off-Grid Garage Chest Freezer + Fridge Storm Kit', 'Emergency & Comms', 800, 2.56, 24, 2000, 'Keeps 18cf fridge + 7cf chest freezer running indefinitely in summer outages'],
  ['Gas Furnace Blower + Sump Pump Winter Outage Kit', 'Emergency & Comms', 1600, 5.12, 48, 3000, 'Runs 1/2 HP sump pump surge + gas furnace ignition/blower 24/7'],
  ['Barndominium 40x60 Complete Off-Grid Solar Array', 'Whole-Home Solar', 12000, 40.96, 48, 12000, 'Dual-zone heat pump, shop welder, well pump, full family living'],
  ['Yurt & Glamping Dome Off-Grid Solar Package', 'Cabin & Tiny Home', 1600, 5.12, 24, 3000, 'Mini-fridge, Starlink, fans, ambient lighting, coffee station'],
  ['Backyard Sauna & Cold Plunge Off-Grid Solar', 'Workshop & Farm', 1200, 5.12, 24, 2500, '1/2 HP cold plunge chiller + circulation pump + sauna LED lighting'],
  ['Amateur Ham Radio & Emergency Repeater Solar', 'Emergency & Comms', 400, 2.56, 12, 500, 'Zero-RF-noise linear/MPPT charging for 13.8V HF/VHF emergency comms'],
  ['Off-Grid Irrigation Booster Pump Solar Kit', 'Workshop & Farm', 1600, 5.12, 48, 3000, '1 HP surface booster pump for orchard & market garden drip lines'],
  ['Remote Construction Jobsite Trailer Solar Office', 'EV & High-Power', 2400, 10.24, 48, 5000, 'Runs miter saw, tool chargers, AC unit, printer & Starlink on raw land'],
  ['Woodworking Dust Collector + Shop Solar Kit', 'Workshop & Farm', 3200, 10.24, 48, 6000, '240V split-phase inverter for 2 HP dust collector + cabinet saw'],
  ['Off-Grid Cabin Propane-Free All-Electric Solar', 'Whole-Home Solar', 10000, 30.72, 48, 12000, 'Induction stove, heat-pump water heater, mini-split, full electric'],
  ['Portable Folding Suitcase 400W Solar Camping Kit', 'RV & Vanlife', 400, 1.28, 12, 1500, 'Pairs with 1,000Wh–2,000Wh power stations for weekend dry camping'],
  ['48V Dual-Inverter Split-Phase 240V Cabin Solar', 'Whole-Home Solar', 8000, 25.6, 48, 12000, 'True 120/240V split-phase for dryer, well pump, and 2-ton mini-split'],
  ['Bifacial Ground-Mount 5kW Homestead Solar Array', 'Whole-Home Solar', 5000, 15.36, 48, 6000, '+15% rear albedo snow/gravel reflection boost on adjustable tilt rack']
];

const kits = kitDefs.map(([name, category, solarW, bankKwh, vSys, inverterW, loads]) => {
  const panelCount = Math.max(1, Math.round(solarW / (solarW >= 1200 ? 400 : 200)));
  const panelW = solarW >= 1200 ? 400 : 200;
  const winterKwh = +((solarW * 2.5 * 0.80) / 1000).toFixed(1);
  const summerKwh = +((solarW * 5.2 * 0.80) / 1000).toFixed(1);
  const estHardwareCost = Math.round(solarW * 0.55 + bankKwh * 230 + inverterW * 0.28 + 350);
  const slug = slugify(`${name}-solar-sizing`);
  return {
    slug,
    name,
    category,
    solarW,
    panelCount,
    panelW,
    bankKwh,
    vSys,
    inverterW,
    loads,
    winterKwh,
    summerKwh,
    estHardwareCost,
    shortLabel: `${name} (${(solarW / 1000).toFixed(1)}kW / ${bankKwh}kWh)`,
    title: `${name}: Solar Array (${solarW.toLocaleString()}W), Battery & Inverter Sizing`
  };
});

fs.writeFileSync(path.join(DATA_DIR, 'arrays.json'), JSON.stringify(arrays, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'mppt.json'), JSON.stringify(mppt, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'batteries.json'), JSON.stringify(batteries, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'kits.json'), JSON.stringify(kits, null, 2));

console.log(`[SolarArrayMatrix Data] Generated ${arrays.length} arrays + ${mppt.length} MPPT Voc checks + ${batteries.length} battery banks + ${kits.length} kits = ${arrays.length + mppt.length + batteries.length + kits.length} core pages.`);
