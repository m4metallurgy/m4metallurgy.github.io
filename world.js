/* World metal production: the panel that opens from the globe on the desk.
   Numbers are 2025 (estimates where the source says so), from the source named in each metal's "src".
   A row is [label, 2025 value, 2024 value]; the 2024 value is optional and draws the ▲▼ change.
   Groups marked geo: true are country lists: their names open a country profile and shade the map.
   Rows whose label starts with "Rest", "Others" or "World average" are drawn in grey.
   Link straight to a view with index.html#world/copper/casting, or a country with index.html#world/profile/India */
(function () {
  var USGS = 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-';
  function usgs(file) { return '<a href="' + USGS + file + '.pdf" target="_blank" rel="noopener noreferrer">USGS Mineral Commodity Summaries 2026</a>'; }
  var D = {
    steel: {
      name: 'Steel',
      src: '<a href="https://worldsteel.org/data/world-steel-in-figures/world-steel-in-figures-2026/" target="_blank" rel="noopener noreferrer">worldsteel, World Steel in Figures 2026</a> (2025 data; China, Russia, Iran and the US are estimates). CO₂: <a href="https://worldsteel.org/wp-content/uploads/Sustainability-Indicators-2026.pdf" target="_blank" rel="noopener noreferrer">Sustainability Indicators 2026</a>.',
      country: {
        lead: 'China made more crude steel in 2025 than the rest of the world put together: 960.8 of 1,848.9 Mt.',
        groups: [
          { title: 'Crude steel, 2025', unit: 'Mt', total: 1848.9, geo: true, rows: [
            ['China', 960.8, 1005.1], ['India', 164.9, 149.4], ['United States', 81.9, 79.5], ['Japan', 80.7, 84.0],
            ['Russia', 67.9, 71.0], ['South Korea', 62.2, 63.6], ['Türkiye', 38.1, 36.9], ['Germany', 34.1, 37.3],
            ['Brazil', 33.4, 33.9], ['Iran', 32.0, 31.4], ['Rest of world', 292.9, 294.7]] },
          { title: 'Worth knowing', facts: [
            'World output fell 2%, to 1,848.9 Mt. <strong>India grew 10%</strong>, the fastest of the big producers.',
            'Just outside the top 10: Viet Nam, 24.7 Mt, up 12%.'] }
        ]
      },
      method: {
        lead: '7 in 10 tonnes still come from the blast furnace and oxygen converter, the route with the highest CO₂. Electric furnaces make 30%.',
        link: ['process/index.html', 'The three routes to steel: BF–BOF, Scrap–EAF and DRI–EAF'],
        groups: [
          { title: 'World crude steel by route, 2025', unit: '%', rows: [
            ['Blast furnace + oxygen converter (BOF)', 69.4], ['Electric furnace (EAF)', 30.3], ['Open hearth and other', 0.3]] },
          { title: 'CO₂ per tonne of crude steel, by route, 2025', unit: 't CO₂', rows: [
            ['Blast furnace + oxygen converter', 2.38], ['Direct reduced iron + electric furnace', 1.47],
            ['Scrap + electric furnace', 0.73], ['World average', 1.95]] },
          { title: 'Electric furnace share in the big producers, 2025', unit: '%', geo: true, rows: [
            ['Iran', 91.9], ['Italy', 90.1], ['Türkiye', 72.2], ['United States', 71.3], ['India (incl. induction)', 57.7],
            ['European Union', 45.8], ['Russia', 33.0], ['Germany', 30.6], ['South Korea', 27.0], ['Japan', 25.8],
            ['Brazil', 22.9], ['China', 10.6]] },
          { title: 'Direct reduced iron (DRI), the gas- or coal-reduced iron that feeds electric furnaces, 2025', unit: 'Mt', total: 153.0, geo: true, rows: [
            ['India', 58.9, 54.8], ['Iran', 37.2, 34.3], ['Russia', 8.2, 8.0], ['Egypt', 6.6, 7.1], ['Saudi Arabia', 6.6, 6.9],
            ['United States', 5.3, 5.2], ['Mexico', 5.2, 4.7], ['Rest of world', 25.0, 24.8]] },
          { title: 'Odd one out', facts: [
            'Ukraine still made <strong>43%</strong> of its steel in other routes, mainly 19th-century open-hearth furnaces.'] }
        ]
      },
      casting: {
        lead: '97.4% of the world’s crude steel is continuously cast. Ingots survive for very big forgings and some special grades.',
        link: ['continuous-casting.html', 'Continuous casting, step by step'],
        groups: [
          { title: 'World crude steel by casting route, 2025', unit: '%', rows: [
            ['Continuous casting', 97.4], ['Ingot casting and other', 2.6]] },
          { title: 'Continuously-cast share, 2025', unit: '%', geo: true, rows: [
            ['Türkiye', 100], ['Iran', 100], ['United States', 99.7], ['Brazil', 99.6], ['Japan', 99.1],
            ['China', 98.3], ['South Korea', 98.2], ['Germany', 98.0], ['India', 94.1], ['Canada', 88.4],
            ['Russia', 83.8], ['Ukraine', 55.5]] },
          { title: 'What the casters make', facts: [
            '<strong>Slab casters</strong> (about 200–300 mm thick) feed plate and strip mills.',
            '<strong>Bloom and billet casters</strong> feed bars, rails, sections and wire rod.',
            '<strong>Thin-slab casting</strong> (about 50–90 mm) goes straight into a rolling mill: the heart of the electric-furnace mini-mill.',
            '<strong>Ingots</strong> are still poured for turbine rotors, pressure-vessel shells and other heavy forgings.',
            'No worldwide split by strand shape is published.'] }
        ]
      }
    },

    aluminium: {
      name: 'Aluminium',
      src: usgs('aluminum') + ' (2025 estimates); Gulf figure from the International Aluminium Institute.',
      country: {
        lead: 'China smelted 61% of the world’s 74 Mt of primary aluminium in 2025, right up against its 45 Mt production cap.',
        groups: [
          { title: 'Primary aluminium, 2025 estimate', unit: 'Mt', total: 74.0, geo: true, rows: [
            ['China', 45.0, 44.0], ['India', 4.2, 4.2], ['Russia', 3.9, 3.88], ['Canada', 3.3, 3.32], ['United Arab Emirates', 2.7, 2.69],
            ['Bahrain', 1.6, 1.62], ['Australia', 1.5, 1.57], ['Norway', 1.3, 1.3], ['Brazil', 1.2, 1.1], ['Malaysia', 1.1, 1.05],
            ['Rest of world', 8.4, 8.1]] },
          { title: 'Worth knowing', facts: [
            'The Gulf states together made 6.2 Mt, 2.9% less than in 2024.',
            'Canada, Norway and Iceland (0.75 Mt) smelt on hydro or geothermal power.',
            'The United States made only 0.66 Mt from six smelters.'] }
        ]
      },
      method: {
        lead: 'Every tonne of primary aluminium is made the same way: Hall–Héroult electrolysis, using about 13–15 MWh of electricity.',
        link: ['aluminium/index.html', 'From bauxite to billet: every step explained, with sources'],
        groups: [
          { title: 'From bauxite to metal', facts: [
            '<strong>Bayer process:</strong> bauxite is digested in hot caustic soda to make alumina; about 2 t of alumina per tonne of aluminium.',
            '<strong>Hall–Héroult cell:</strong> alumina dissolved in molten cryolite at about 960 °C is split by direct current; carbon anodes burn to CO₂.',
            '<strong>Recycling:</strong> remelting scrap takes about 5% of the energy of primary metal, and gives roughly a third of all aluminium supply.',
            '<strong>Inert anodes</strong> under development would give off oxygen instead of CO₂.'] }
        ]
      },
      casting: {
        lead: 'Most wrought aluminium starts life as a direct-chill cast slab or billet; car and engine parts are shape-cast.',
        link: ['aluminium/dc-casting.html', 'Direct-chill casting, cut open and explained'],
        groups: [
          { title: 'Casting routes', facts: [
            '<strong>Direct-chill (DC) casting:</strong> semi-continuous, water-sprayed moulds make rolling slabs (sheet, can stock, plate) and extrusion billets (profiles, window frames).',
            '<strong>Continuous strip casting:</strong> twin-roll and belt casters freeze thin strip straight from the melt, much used for foil stock.',
            '<strong>Continuous rod casting:</strong> wheel casters make wire rod for power cables.',
            '<strong>Shape casting:</strong> high-pressure die, low-pressure, gravity and sand casting give engine blocks, wheels and the big one-piece car body castings.',
            'No worldwide split by casting route is published.'] }
        ]
      }
    },

    copper: {
      name: 'Copper',
      src: usgs('copper') + ' (2025 estimates); growth rates from the International Copper Study Group, preliminary.',
      country: {
        lead: 'Chile mines the most copper, but China refines it: 14.0 of the world’s 29.0 Mt of refined copper in 2025.',
        groups: [
          { title: 'Refined copper, 2025 estimate', unit: 'Mt', total: 29.0, geo: true, rows: [
            ['China', 14.0, 12.4], ['DR Congo', 2.8, 2.56], ['Chile', 1.7, 1.94], ['Japan', 1.4, 1.57], ['Russia', 0.95, 0.896],
            ['United States', 0.85, 0.921], ['India', 0.62, 0.545], ['Germany', 0.61, 0.597], ['South Korea', 0.61, 0.604],
            ['Poland', 0.56, 0.589], ['Rest of world', 4.9, 4.98]] },
          { title: 'Mined copper, 2025 estimate', unit: 'Mt', total: 23.0, geo: true, rows: [
            ['Chile', 5.3, 5.51], ['DR Congo', 3.2, 2.99], ['Peru', 2.7, 2.74], ['China', 1.8, 1.84], ['Russia', 1.3, 1.02],
            ['United States', 1.0, 1.05], ['Rest of world', 7.7, 7.85]] }
        ]
      },
      method: {
        lead: 'Sulphide ores are smelted and electrorefined, oxide ores are leached and electrowon, and scrap is remelted and refined.',
        link: ['copper/index.html', 'From ore to wire: every step explained, with sources'],
        groups: [
          { title: 'Three routes to cathode', facts: [
            '<strong>Pyrometallurgy:</strong> concentrate is flash-smelted to matte, converted to blister, fire-refined into anodes, then electrorefined to 99.99% copper.',
            '<strong>Hydrometallurgy (SX-EW):</strong> oxide ore is leached with sulphuric acid, solvent-extracted and electrowon straight to cathode. Big in Chile and DR Congo.',
            '<strong>Secondary:</strong> scrap is smelted and refined. In 2025 scrap-based refined output grew 5.8%, faster than primary at 3.9%, mostly in China.'] },
          { title: '2025 moves', facts: [
            'India’s refined output rose 19% as a new refinery ramped up; Chile’s fell about 10%.',
            'China and DR Congo together made about 57% of the world’s refined copper.'] }
        ]
      },
      casting: {
        lead: 'Most refined copper is melted again and cast continuously into 8 mm wire rod for cables.',
        link: ['copper/casting.html', 'Casting copper rod, cut open and explained'],
        groups: [
          { title: 'Casting routes', facts: [
            '<strong>Continuous rod casting:</strong> wheel-and-band or twin-belt casters feed a rolling mill that makes wire rod.',
            '<strong>Upcasting:</strong> oxygen-free rod and tube drawn upward through a cooled die.',
            '<strong>Semi-continuous casting</strong> of cakes and billets feeds brass mills for sheet, tube and extrusions.',
            '<strong>Shape casting</strong> (sand, die, centrifugal) makes bronze and brass valves, bushings and ship propellers.',
            'Cathodes are not cast at all: they grow on stainless steel blanks in the refinery tankhouse.'] }
        ]
      }
    },

    nickel: {
      name: 'Nickel',
      src: usgs('nickel') + ' (2025 estimates, mined nickel content).',
      country: {
        lead: 'Indonesia mined two-thirds of the world’s nickel in 2025: 2.6 of 3.9 million tonnes, 13% more than in 2024.',
        groups: [
          { title: 'Mined nickel, 2025 estimate', unit: 'kt', total: 3900, geo: true, rows: [
            ['Indonesia', 2600, 2310], ['Philippines', 270, 354], ['Russia', 200, 205], ['Canada', 140, 125],
            ['New Caledonia', 140, 116], ['China', 120, 115], ['Brazil', 70, 67.5], ['Australia', 45, 98],
            ['United States', 10, 7.49], ['Rest of world', 290, 308]] },
          { title: 'Worth knowing', facts: [
            'Australia’s output fell 54% as low prices pushed mines into care and maintenance.',
            'The Philippines fell 24%; its Palawan province announced a 50-year ban on new mining permits.'] }
        ]
      },
      method: {
        lead: 'Two very different ores: tropical laterites (Indonesia, Philippines) and sulphide ores (Russia, Canada).',
        link: ['battery-metals/nickel-ore.html', 'From red earth to nickel: every step explained, with sources'],
        groups: [
          { title: 'Routes to metal', facts: [
            '<strong>RKEF</strong> (rotary kiln + electric furnace) smelts laterite into nickel pig iron and ferronickel for stainless steel.',
            '<strong>HPAL</strong> (high-pressure acid leach) dissolves laterite in autoclaves at about 250 °C to make mixed hydroxide for battery chemicals.',
            '<strong>Sulphide route:</strong> flotation, flash smelting to matte, then refining to Class 1 nickel (at least 99.8% Ni).',
            'Most nickel ends up in stainless steel, and most recycled nickel comes back as stainless-steel scrap.'] }
        ]
      },
      casting: {
        lead: 'Nickel itself is rarely cast into shapes, but its superalloys make some of the hardest castings there are.',
        link: ['continuous-casting.html', 'Continuous casting, where most nickel (as stainless steel) is cast'],
        groups: [
          { title: 'Product forms and casting', facts: [
            'Nickel pig iron and ferronickel are cast into pigs or granulated in water; Class 1 nickel is sold as cathodes, briquettes or pellets.',
            '<strong>Superalloys:</strong> vacuum induction melting, then vacuum arc or electroslag remelting for forgings such as turbine discs.',
            '<strong>Turbine blades</strong> are investment-cast and directionally solidified, often as a single crystal with no grain boundaries.',
            'Stainless steel, where most nickel goes, is continuously cast like other steel.'] }
        ]
      }
    },

    titanium: {
      name: 'Titanium',
      src: usgs('titanium') + ' (2025 estimates).',
      country: {
        lead: 'China made 70% of the world’s 370,000 t of titanium sponge in 2025. The United States made none.',
        groups: [
          { title: 'Titanium sponge, 2025 estimate', unit: 'kt', total: 370, geo: true, rows: [
            ['China', 260, 256], ['Japan', 53, 57], ['Russia', 25, 33], ['Kazakhstan', 16, 19], ['Saudi Arabia', 12, 14], ['Others', 4]] },
          { title: 'Worth knowing', facts: [
            'The last US sponge plant, in Utah, closed in 2024. The US imported about 44,000 t of sponge in 2025, mostly from Japan.',
            'Most titanium metal goes into aircraft.'] }
        ]
      },
      method: {
        lead: 'Almost all titanium is still made by the Kroll process, a slow batch reaction from the 1940s.',
        link: ['titanium/index.html', 'From black sand to jet engines: every step explained, with sources'],
        groups: [
          { title: 'From ore to sponge', facts: [
            '<strong>Chlorination:</strong> rutile or titanium slag with chlorine and coke gives titanium tetrachloride (TiCl₄), purified by distillation.',
            '<strong>Kroll reduction:</strong> TiCl₄ reacts with molten magnesium at about 850 °C in a sealed steel retort for days, leaving porous sponge.',
            'The magnesium chloride is electrolysed back into magnesium and chlorine and used again.',
            'The older sodium (Hunter) process and electrochemical routes such as FFC Cambridge stay small.'] }
        ]
      },
      casting: {
        lead: 'Molten titanium attacks air and almost every crucible, so it is melted in vacuum or inert gas, in water-cooled copper.',
        link: ['titanium/var.html', 'Vacuum arc remelting, cut open and explained'],
        groups: [
          { title: 'Melting and casting routes', facts: [
            '<strong>Vacuum arc remelting (VAR):</strong> sponge pressed into an electrode is arc-melted into a copper crucible, two or three times for aircraft parts.',
            '<strong>Cold hearth melting</strong> (electron beam or plasma): dense inclusions sink out in the hearth, and it takes a lot of scrap.',
            '<strong>Investment casting</strong> with vacuum skull melting makes near-net-shape aerospace and medical parts.',
            '<strong>Powder:</strong> 3D printing and powder made from scrap are growing.'] }
        ]
      }
    },

    magnesium: {
      name: 'Magnesium',
      src: usgs('magnesium-metal') + ' (2025 estimates, primary metal).',
      country: {
        lead: 'China made 86% of the world’s primary magnesium in 2025: 950 of 1,100 thousand tonnes. The United States has made none since 2022.',
        groups: [
          { title: 'Primary magnesium, 2025 estimate', unit: 'kt', total: 1100, geo: true, rows: [
            ['China', 950, 953], ['Russia', 60, 59], ['Israel', 20, 17], ['Brazil', 20, 20], ['Türkiye', 15, 15],
            ['Kazakhstan', 13, 15], ['Iran', 5, 5]] },
          { title: 'Worth knowing', facts: [
            'World smelter capacity is about 1.8 million tonnes, so smelters ran at about 60%.',
            'The US recovered 108,000 t of magnesium from scrap in 2025, three-quarters of it from new (factory) scrap.'] }
        ]
      },
      method: {
        lead: 'Most magnesium is made by the Pidgeon process, a coal-fired batch process; a few plants still use electrolysis.',
        groups: [
          { title: 'Routes to metal', facts: [
            '<strong>Pidgeon (silicothermic):</strong> calcined dolomite and ferrosilicon are heated to about 1,200 °C under vacuum in steel retorts; magnesium vapour condenses at the cool end.',
            '<strong>Electrolytic:</strong> molten magnesium chloride from brine is split by electricity. The Utah plant on Great Salt Lake brine stopped in 2022.',
            'A California company made pilot-scale magnesium from brine in 2025 and plans a plant in Arkansas.',
            'Big uses: alloying aluminium, die castings, desulphurising iron for steelmaking, and reducing titanium in the Kroll process.'] }
        ]
      },
      casting: {
        lead: 'Magnesium is the lightest structural metal, and high-pressure die casting is how most magnesium parts are made.',
        groups: [
          { title: 'Casting routes', facts: [
            '<strong>High-pressure die casting</strong> (hot- and cold-chamber) makes seat frames, steering-wheel cores, gearbox housings and laptop cases.',
            'Molten magnesium burns in air, so the melt is kept under a protective cover gas.',
            '<strong>Ingots</strong> go to aluminium plants, where magnesium is an alloying element in can stock and 5xxx and 6xxx alloys.',
            '<strong>Twin-roll strip casting</strong> of magnesium sheet is being developed.'] }
        ]
      }
    },

    lithium: {
      name: 'Lithium',
      src: usgs('lithium') + ' (2025 estimates, lithium content; the US figure is withheld).',
      country: {
        lead: 'Australia mines the most lithium, but world output jumped 31% in 2025 as China, Argentina and Zimbabwe expanded.',
        groups: [
          { title: 'Mined lithium (lithium content), 2025 estimate', unit: 'kt', total: 290, geo: true, rows: [
            ['Australia', 92, 82.7], ['China', 62, 41.4], ['Chile', 56, 48.9], ['Zimbabwe', 28, 20], ['Argentina', 23, 13.8],
            ['Brazil', 12, 10.2], ['Mali', 9.4], ['Canada', 5.6, 4.82], ['Rest of world', 2.0]] },
          { title: 'Worth knowing', facts: [
            'Counted as lithium content: one tonne of lithium is about 5.3 t of lithium carbonate.',
            'Batteries take 88% of all lithium.'] }
        ]
      },
      method: {
        lead: 'Lithium comes from two sources: hard rock (spodumene) and salt-lake brines.',
        link: ['battery-metals/index.html', 'From salt lake to battery: every step explained, with sources'],
        groups: [
          { title: 'Routes to lithium chemicals', facts: [
            '<strong>Hard rock</strong> (Australia, Zimbabwe, Brazil, Mali, Canada): spodumene concentrate is roasted at about 1,050 °C, leached with sulphuric acid and refined to carbonate or hydroxide, mostly in China.',
            '<strong>Brine</strong> (Chile, Argentina): salty water is pumped into evaporation ponds for a year or more, then refined to lithium carbonate.',
            'China mines both, plus lithium-rich mica (lepidolite).',
            '<strong>Direct lithium extraction</strong> pulls lithium from brine with sorbents or membranes, mostly with little or no evaporation; the first large plants are running.'] }
        ]
      },
      casting: {
        lead: 'Lithium is mostly sold as chemicals, not metal, but it has a hidden link to steel casting.',
        link: ['continuous-casting.html', 'Continuous casting and its mould powder'],
        groups: [
          { title: 'Lithium and casting', facts: [
            '<strong>1% of all lithium</strong> goes into mould powders for the continuous casting of steel: it helps the flux melt and flow at a lower temperature.',
            '<strong>Lithium metal</strong> is made by electrolysing molten lithium chloride, cast into ingots under argon and extruded into thin foil for batteries.',
            '<strong>Aluminium–lithium</strong> aircraft alloys are DC-cast with extra precautions, because molten Al–Li can react explosively with the cooling water.'] }
        ]
      }
    }
  };
  var VIEWS = ['country', 'method', 'casting'];

  // self-check after editing numbers: each list must add up to its world total (within 2% rounding)
  Object.keys(D).forEach(function (k) { VIEWS.forEach(function (v) { D[k][v].groups.forEach(function (g) {
    if (g.total) console.assert(Math.abs(g.rows.reduce(function (a, r) { return a + r[1]; }, 0) - g.total) <= g.total * 0.02, 'world.js: rows do not add up', k, g.title);
  }); }); });

  var box = document.querySelector('.wp');
  if (!box) return;
  var out = box.querySelector('.wp-body');
  var closeBtn = box.querySelector('.tl-close');
  var S = { metal: 'steel', view: 'country', country: null }, back = null;

  function base(label) { return label.replace(/\s*\(.*\)$/, ''); }
  function isRest(label) { return /^(Rest|Others|World average)/.test(label); }
  function fmt(v, unit) { return v.toLocaleString('en', { minimumFractionDigits: unit === 'kt' ? 0 : 1, maximumFractionDigits: 2 }); }
  function value(g, r) {
    return g.unit === '%' ? fmt(r[1]) + '%' : fmt(r[1], g.unit) + ' ' + g.unit + (g.total ? ' · ' + Math.round(r[1] / g.total * 100) + '%' : '');
  }
  function change(r) {
    if (r[2] == null) return '';
    var c = Math.round((r[1] / r[2] - 1) * 100);
    return c > 0 ? '▲' + c + '%' : c < 0 ? '▼' + (-c) + '%' : '±0%';
  }
  function bars(g, max) {
    return '<ul class="wp-bars">' + g.rows.map(function (r) {
      var name = g.geo && !isRest(r[0])
        ? '<button type="button" class="wp-name" data-country="' + base(r[0]) + '">' + r[0] + '</button>'
        : '<span class="wp-name">' + r[0] + '</span>';
      return '<li' + (isRest(r[0]) ? ' class="wp-rest"' : '') + '>' + name +
        '<span class="wp-bar"><i data-w="' + (r[1] / max * 100).toFixed(1) + '"></i></span><span class="wp-val">' + value(g, r) +
        '</span><span class="wp-chg">' + change(r) + '</span></li>';
    }).join('') + '</ul>';
  }

  /* the map: shades each country by its share of the world in the view's first country list.
     Drawn only when world-map.js (country outlines) is present. */
  var STEPS = [[0.25, 'm5', '25% or more'], [0.10, 'm4', '10–25%'], [0.03, 'm3', '3–10%'], [0.01, 'm2', '1–3%'], [0, 'm1', 'under 1%']];
  function map(g) {
    var M = window.WORLD_MAP;
    if (!M || !g || !g.total) return '';
    var byName = {};
    g.rows.forEach(function (r) { byName[base(r[0])] = r; });
    var paths = Object.keys(M.paths).map(function (n) {
      var r = byName[n];
      if (!r) return '<path class="m0" d="' + M.paths[n] + '"><title>' + n + '</title></path>';
      var share = r[1] / g.total, step = STEPS.filter(function (s) { return share >= s[0]; })[0];
      return '<path class="' + step[1] + '" data-country="' + n + '" d="' + M.paths[n] + '"><title>' + n + ': ' + value(g, r) + '</title></path>';
    }).join('');
    return '<figure class="wp-map"><svg viewBox="0 0 ' + M.w + ' ' + M.h + '" role="img" aria-label="World map of ' + g.title +
      '. The same figures are listed below.">' + paths + '</svg><figcaption class="wp-legend">' +
      STEPS.slice().reverse().map(function (s) { return '<span><i class="' + s[1] + '"></i>' + s[2] + '</span>'; }).join('') +
      '<span><i class="m0"></i>not listed</span> <span class="wp-hint">Share of world · click a country</span></figcaption></figure>';
  }

  function renderView() {
    var m = D[S.metal], v = m[S.view], max = { '%': 100 };
    // bars of the same unit share one scale within a view, so they can be compared
    v.groups.forEach(function (g) { (g.rows || []).forEach(function (r) { if (g.unit !== '%') max[g.unit] = Math.max(max[g.unit] || 0, r[1]); }); });
    return '<p class="wp-lead">' + v.lead + '</p>' +
      (S.view === 'country' ? map(v.groups[0]) : '') +
      v.groups.map(function (g) {
        var hint = g.rows && g.rows.some(function (r) { return r[2] != null; }) ? ' <span class="wp-hint">▲▼ change from 2024</span>' : '';
        return '<h3>' + g.title + hint + '</h3>' + (g.rows ? bars(g, max[g.unit]) : '') +
          (g.facts ? '<ul class="pop-list plain">' + g.facts.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' : '');
      }).join('') +
      (v.link ? '<p><a class="wp-link" href="' + v.link[0] + '">' + v.link[1] + ' →</a></p>' : '') +
      '<p class="pop-note">Source: ' + m.src + '</p>';
  }

  // a country profile: every figure for that country, across all metals and views
  function renderProfile(name) {
    var h = '';
    Object.keys(D).forEach(function (k) {
      var items = [];
      VIEWS.forEach(function (v) { D[k][v].groups.forEach(function (g) {
        if (!g.geo) return;
        g.rows.forEach(function (r, i) {
          if (base(r[0]) !== name) return;
          items.push('<li><span>' + g.title + '</span><strong>' + (g.total ? '#' + (i + 1) + ' · ' : '') + value(g, r) +
            (r[2] != null ? ' <span class="wp-chg">' + change(r) + '</span>' : '') + '</strong></li>');
        });
      }); });
      if (items.length) h += '<h3>' + D[k].name + '</h3><ul class="wp-prof">' + items.join('') + '</ul>';
    });
    return '<button type="button" class="wp-back">← Back</button><p class="wp-lead">' + name + '</p>' +
      (h || '<p>No figures for this country in these lists.</p>') +
      '<p class="pop-note">#1 = the world’s biggest producer in that list. ▲▼ change from 2024. Sources: worldsteel and USGS, as in each metal’s view.</p>';
  }

  function setRadios(attr, current) {
    Array.prototype.forEach.call(box.querySelectorAll('[' + attr + ']'), function (b) {
      var on = b.getAttribute(attr) === current;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    });
  }
  function render() {
    setRadios('data-metal', S.metal);
    setRadios('data-view', S.view);
    out.innerHTML = S.country ? renderProfile(S.country) : renderView();
    // the page's CSP blocks inline style attributes, so bar widths are set here
    Array.prototype.forEach.call(out.querySelectorAll('[data-w]'), function (i) { i.style.width = i.getAttribute('data-w') + '%'; });
    // keep the address in step, so a view can be linked to
    try {
      history.replaceState(null, '', S.country ? '#world/profile/' + encodeURIComponent(S.country) : '#world/' + S.metal + '/' + S.view);
    } catch (e) { /* some browsers refuse this on file:// pages; links still work */ }
  }
  // The address bar can hold anything (a stranger can send a prepared link), so only a country
  // that is in the lists or on the map is accepted; everything else is ignored.
  function knownCountry(text) {
    var name;
    try { name = decodeURIComponent(text); } catch (e) { return null; }
    var M = window.WORLD_MAP;
    if (M && Object.prototype.hasOwnProperty.call(M.paths, name)) return name;
    return Object.keys(D).some(function (k) { return VIEWS.some(function (v) { return D[k][v].groups.some(function (g) {
      return g.geo && g.rows.some(function (r) { return !isRest(r[0]) && base(r[0]) === name; });
    }); }); }) ? name : null;
  }
  function fromHash() {
    var p = location.hash.split('/');
    if (p[0] !== '#world') return false;
    if (p[1] === 'profile' && p[2]) S.country = knownCountry(p[2]);
    else {
      S.country = null;
      if (Object.prototype.hasOwnProperty.call(D, p[1])) S.metal = p[1];
      if (VIEWS.indexOf(p[2]) >= 0) S.view = p[2];
    }
    return true;
  }

  window.openWorld = function (from) {
    back = from || null;
    box.hidden = false;
    document.body.classList.add('tl-open');
    render();
    closeBtn.focus({ preventScroll: true });
  };
  function closeWorld() {
    if (box.hidden) return;
    box.hidden = true;
    document.body.classList.remove('tl-open');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* see above */ }
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  closeBtn.addEventListener('click', closeWorld);
  box.addEventListener('click', function (ev) {
    if (ev.target === box) { closeWorld(); return; }
    var b = ev.target.closest('[data-metal], [data-view], [data-country], .wp-back');
    if (!b) return;
    if (b.hasAttribute('data-country')) S.country = b.getAttribute('data-country');
    else {
      S.country = null;
      S.metal = b.getAttribute('data-metal') || S.metal;
      S.view = b.getAttribute('data-view') || S.view;
    }
    render();
    // the clicked button was replaced: put focus somewhere sensible and show the top
    if (b.hasAttribute('data-country')) { box.querySelector('.tl-box').scrollTop = 0; out.querySelector('.wp-back').focus({ preventScroll: true }); }
    else if (b.classList.contains('wp-back')) box.querySelector('[data-metal][aria-checked="true"]').focus({ preventScroll: true });
  });
  // arrow keys move between the metal (or view) buttons, like radio buttons
  box.addEventListener('keydown', function (ev) {
    var b = ev.target;
    if (b.getAttribute('role') !== 'radio') return;
    var all = Array.prototype.slice.call(b.parentNode.querySelectorAll('[role="radio"]')), i = all.indexOf(b), n = all.length;
    var to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[ev.key];
    if (to == null) return;
    ev.preventDefault();
    var next = all[(to + n) % n];
    next.click();
    next.focus();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeWorld(); });
  window.addEventListener('hashchange', function () { if (fromHash()) { if (box.hidden) window.openWorld(null); else render(); } });
  if (fromHash()) window.openWorld(null);
})();
