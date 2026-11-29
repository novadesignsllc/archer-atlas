// Content for every selectable part and system.
// Figures are for a PA-28-181 Archer II (Lycoming O-360-A4M, 14 V electrical) unless noted.
// Sources: Archer II POH (VB-790), Archer III POH (VB-2266), AOPA fact sheet.

export const SYSTEMS = [
  { id: 'airframe',    n: '01', name: 'Airframe',        view: [0.62, 0.55, 0.9],   ghost: true,
    blurb: 'All-metal, semi-monocoque low-wing airframe. Skins carry load together with frames, stringers, spars and ribs.' },
  { id: 'powerplant',  n: '02', name: 'Powerplant',      view: [0.85, 0.42, 0.75],
    blurb: 'Lycoming O-360-A4M four-cylinder, air-cooled engine driving a fixed-pitch Sensenich propeller directly off the crankshaft.' },
  { id: 'fuel',        n: '03', name: 'Fuel',            view: [0.35, 1.0, -0.55],
    blurb: 'Two 25-gallon wing tanks feed by gravity and pumps through a selector, strainer and two pumps to the carburetor.' },
  { id: 'electrical',  n: '04', name: 'Electrical',      view: [0.3, 0.95, 0.85],
    blurb: '14-volt DC system. Battery for starting, belt-driven alternator for everything once the engine runs.' },
  { id: 'controls',    n: '05', name: 'Flight Controls', view: [-0.95, 0.7, 0.75],
    blurb: 'Cable-driven primary controls: ailerons, all-moving stabilator and rudder. Manual flaps from a lever between the front seats.' },
  { id: 'gear',        n: '06', name: 'Landing Gear',    view: [0.75, 0.05, 1.0],
    blurb: 'Fixed tricycle gear with air-oil oleo struts, a steerable nose wheel and hydraulic disc brakes on the mains.' },
  { id: 'instruments', n: '07', name: 'Instruments',     view: [-1.0, 0.45, -0.35],
    blurb: 'Pitot-static instruments read air pressure; vacuum-driven gyros show attitude and heading.' },
  { id: 'cabin',       n: '08', name: 'Cabin',           view: [0.25, 1.0, 0.7],
    blurb: 'Four seats, a single door on the right side and a 200 lb baggage compartment behind the rear seats.' },
];

export const PARTS = {
  // ─── Airframe
  fuselage: {
    name: 'Fuselage', sys: 'airframe',
    desc: 'The aluminum semi-monocoque body. Bulkheads and stringers give it shape; the stressed skin carries much of the load.',
    how: 'The wing spar passes through a spar box under the cabin floor, so the wing bending loads never travel through the cabin shell. Aft of the baggage bulkhead the tailcone tapers to carry the tail surfaces.',
    specs: [['Length', '24 ft 0 in'], ['Height', '7 ft 3 in'], ['Seats', '4'], ['Doors', '1, right side'], ['Max gross', '2,550 lb']],
  },
  cowling: {
    name: 'Engine Cowling', sys: 'airframe', view: [1, 0.5, 0.6],
    desc: 'Removable upper and lower cowls that streamline the nose and manage engine cooling air.',
    how: 'Air rams into the two nose inlets and builds pressure above the engine. Baffles force it down through the cylinder fins to the low-pressure area under the engine, where it exits at the cowl bottom. This is called pressure cooling.',
    specs: [['Inlets', '2, nose'], ['Cooling', 'Downdraft, pressure'], ['Landing light', 'Nose cowl']],
  },
  firewall: {
    name: 'Firewall', sys: 'airframe', view: [1, 0.3, 0.4],
    desc: 'Stainless-steel bulkhead between the engine compartment and the cabin.',
    how: 'It is the structural attachment point for the engine mount and the barrier that keeps an engine fire out of the cabin. Fuel, control and electrical runs pass through it in sealed grommets.',
    specs: [['Material', 'Stainless steel'], ['Station', 'Aft of engine mount']],
  },
  'wing-l': {
    name: 'Left Wing', sys: 'airframe', view: [0.3, 1, -0.6],
    desc: 'Semi-tapered wing: constant chord inboard and tapered outboard, with 7° of dihedral.',
    how: 'The main spar carries the bending load and bolts into the fuselage spar box. A rear spar carries the flap and aileron hinges. The tapered outboard panel delays tip stall so the ailerons keep working near the stall.',
    specs: [['Span', '35 ft 6 in'], ['Wing area', '170 sq ft'], ['Airfoil', 'NACA 65₂-415'], ['Dihedral', '7°']],
  },
  'wing-r': {
    name: 'Right Wing', sys: 'airframe', view: [0.3, 1, 0.6],
    desc: 'Mirror of the left wing, with a non-skid walkway on the inboard upper surface so you can reach the cabin door.',
    how: 'The leading edge inboard of the kink holds the fuel tank. The right flap locks when fully up so it can take your weight as a step.',
    specs: [['Span', '35 ft 6 in'], ['Wing area', '170 sq ft'], ['Airfoil', 'NACA 65₂-415'], ['Dihedral', '7°']],
  },
  fin: {
    name: 'Vertical Fin', sys: 'airframe', view: [-0.6, 0.4, 1],
    desc: 'Fixed vertical stabilizer that gives the airplane directional (weathervane) stability.',
    how: 'If the nose yaws, the fin meets the airflow at an angle and generates a side force behind the center of gravity. That force swings the nose back into the relative wind.',
    specs: [['Type', 'Swept, fixed'], ['Beacon', 'Fin tip']],
  },
  structure: {
    name: 'Internal Structure', sys: 'airframe', listOnly: true,
    desc: 'Ribs, spars, fuselage frames and stringers. This is the skeleton under the skin.',
    how: 'Ribs hold the airfoil shape and pass air loads to the spars. Frames keep the fuselage cross-section and stringers stop the skin from buckling. Together with the skin they form a stiff, light box.',
    specs: [['Main spar', 'Single, through-fuselage'], ['Construction', 'Riveted aluminum']],
  },

  // ─── Powerplant
  engine: {
    name: 'Lycoming O-360-A4M', sys: 'powerplant', view: [0.7, 0.55, 0.9], cutaway: true,
    desc: 'A horizontally opposed, four-cylinder, air-cooled, carbureted engine. Pistons and crank are shown running.',
    how: 'Each cylinder runs a four-stroke cycle: intake, compression, power, exhaust. The firing order is 1-3-2-4, so a cylinder fires every 180° of crank rotation (highlighted). The crankshaft bolts directly to the propeller with no gearbox, so prop RPM equals engine RPM.',
    specs: [['Power', '180 hp @ 2,700 rpm'], ['Displacement', '361 cu in'], ['Bore × stroke', '5.125 × 4.375 in'], ['Compression', '8.5 : 1'], ['Firing order', '1-3-2-4'], ['Oil', '8 qt sump']],
  },
  magnetos: {
    name: 'Dual Magnetos', sys: 'powerplant', view: [-0.4, 0.8, 0.6],
    desc: 'Two engine-driven magnetos on the accessory case, each firing one of the two spark plugs in every cylinder.',
    how: 'A magneto generates its own high voltage from a spinning magnet, so the engine keeps running with a dead battery or the master switch off. Two independent systems give redundancy and a faster, more complete burn.',
    specs: [['Plugs', '8 (2 per cylinder)'], ['Run-up check', '2,000 rpm'], ['Max drop', '175 rpm'], ['Max difference', '50 rpm']],
  },
  carburetor: {
    name: 'Carburetor', sys: 'powerplant', view: [0.8, -0.2, 0.6],
    desc: 'Float-type updraft carburetor mounted under the oil sump.',
    how: 'Intake air speeds up through a venturi, and its pressure drop draws fuel from the float bowl. The mixture control leans the fuel flow for altitude. Fuel evaporation chills the venturi, which can form carburetor ice. Carb heat routes warm air from the exhaust shroud to melt it.',
    specs: [['Type', 'Float, updraft'], ['Controls', 'Throttle, mixture, carb heat']],
  },
  induction: {
    name: 'Induction & Air Filter', sys: 'powerplant', view: [0.9, 0.1, 0.5],
    desc: 'Filtered ram air from the lower nose inlet, ducted to the carburetor air box.',
    how: 'In normal operation air passes through the filter. Pulling carb heat closes the filter path and opens a valve to air warmed around the muffler. That is unfiltered, less dense air, so RPM drops slightly.',
    specs: [['Source', 'Lower cowl inlet'], ['Alternate', 'Carb heat (muffler shroud)']],
  },
  exhaust: {
    name: 'Exhaust System', sys: 'powerplant', view: [0.8, -0.3, -0.7],
    desc: 'Risers from each cylinder collect into a muffler and tailpipe below the engine.',
    how: 'Steel shrouds wrapped around the muffler act as heat exchangers. Fresh air passes over the hot muffler to supply cabin heat and carburetor heat. A crack here can leak carbon monoxide into the cabin.',
    specs: [['Layout', 'Crossover, single muffler'], ['Heat muffs', 'Cabin + carb heat']],
  },
  'engine-mount': {
    name: 'Engine Mount', sys: 'powerplant', listOnly: true,
    desc: 'Welded steel-tube truss that cantilevers the engine off the firewall.',
    how: 'Rubber isolators (Lord mounts) between the engine and the truss absorb vibration before it reaches the airframe.',
    specs: [['Material', '4130 steel tube'], ['Isolators', '4 rubber mounts']],
  },
  prop: {
    name: 'Propeller', sys: 'powerplant', view: [1, 0.35, 0.55],
    desc: 'Sensenich two-blade, fixed-pitch, forged aluminum propeller.',
    how: 'Each blade is a rotating wing. The tip travels much faster than the root, so the blade is twisted (steep at the hub, flat at the tip) to keep every section at a similar angle of attack. Fixed pitch means throttle alone sets RPM.',
    specs: [['Model', 'Sensenich 76EM8'], ['Diameter', '76 in'], ['Blades', '2, fixed pitch'], ['Max RPM', '2,700']],
  },

  // ─── Fuel
  'tank-l': {
    name: 'Left Fuel Tank', sys: 'fuel', view: [0.2, 1, -0.5],
    desc: 'Integral leading-edge tank in the inboard left wing.',
    how: 'Filled through the cap on the upper surface. A vent keeps the tank at ambient pressure as fuel is used. Sump drains at the low point let you check for water before flight.',
    specs: [['Capacity', '25 gal'], ['Usable', '24 gal'], ['Fuel', '100LL avgas']],
  },
  'tank-r': {
    name: 'Right Fuel Tank', sys: 'fuel', view: [0.2, 1, 0.5],
    desc: 'Integral leading-edge tank in the inboard right wing.',
    how: 'Feeds through a line under the cabin floor to the selector on the left sidewall. Pilots switch tanks periodically to keep the load balanced.',
    specs: [['Capacity', '25 gal'], ['Usable', '24 gal'], ['Total usable', '48 gal']],
  },
  'fuel-selector': {
    name: 'Fuel Selector', sys: 'fuel', view: [-0.6, 0.7, -0.8],
    desc: 'Three-position valve on the left side panel, ahead of the pilot.',
    how: 'LEFT or RIGHT picks the tank that feeds the engine; there is no BOTH position. To prevent accidental shutoff, you must press a button before the handle will move to OFF.',
    specs: [['Positions', 'LEFT · RIGHT · OFF'], ['Location', 'Left sidewall']],
  },
  'boost-pump': {
    name: 'Electric Fuel Pump', sys: 'fuel', view: [0.3, 0.6, -1],
    desc: 'Electric boost pump that backs up the engine-driven pump.',
    how: 'It is switched ON for takeoff, landing and when changing tanks, so fuel pressure stays up if the mechanical pump fails or vapor forms.',
    specs: [['Use', 'Takeoff, landing, tank switch'], ['Power', '14 V DC']],
  },
  gascolator: {
    name: 'Fuel Strainer', sys: 'fuel', view: [0.6, 0.2, -1],
    desc: 'The gascolator, at the lowest point of the fuel system on the lower left firewall.',
    how: 'Water and sediment are heavier than avgas and settle in the bowl. Draining it during the preflight removes contaminants before they can reach the carburetor.',
    specs: [['Location', 'Lower left firewall'], ['Check', 'Every preflight']],
  },
  'fuel-pump': {
    name: 'Engine-Driven Pump', sys: 'fuel', view: [-0.3, 0.6, -1],
    desc: 'Mechanical diaphragm pump on the engine accessory case.',
    how: 'Driven by a cam on the engine, it supplies fuel whenever the engine turns, independent of the electrical system.',
    specs: [['Drive', 'Accessory case cam'], ['Type', 'Diaphragm']],
  },

  // ─── Electrical
  battery: {
    name: 'Battery', sys: 'electrical', view: [0.3, 1, 0.8],
    desc: '12-volt lead-acid battery in a vented box behind the baggage compartment.',
    how: 'The battery powers the starter and holds the bus voltage steady. Once the engine runs, the alternator recharges it and carries the electrical load. The master switch closes a contactor that connects the battery to the bus.',
    specs: [['Voltage', '12 V'], ['System', '14 V DC'], ['Location', 'Aft of baggage']],
  },
  alternator: {
    name: 'Alternator', sys: 'electrical', view: [1, 0.2, 0.9],
    desc: 'Belt-driven alternator on the front of the engine.',
    how: 'A pulley on the crankshaft spins it through a V-belt. The voltage regulator holds output near 14 V, and an overvoltage relay trips it offline at about 16.5 V. The ammeter shows how much current it is supplying.',
    specs: [['Output', '60 A'], ['Regulated', '≈14 V'], ['OV relay', '16.5 V']],
  },
  starter: {
    name: 'Starter Motor', sys: 'electrical', view: [1, 0.2, -0.9],
    desc: 'High-torque DC motor that cranks the engine.',
    how: 'Turning the key to START energizes a solenoid. The starter pinion engages the ring gear behind the propeller and turns the engine until the magnetos take over.',
    specs: [['Drive', 'Ring gear'], ['Power', 'Battery via solenoid']],
  },
  'circuit-breakers': {
    name: 'Bus & Breakers', sys: 'electrical', view: [-1, 0.4, 0.4],
    desc: 'The electrical bus and circuit breaker panel on the lower right of the instrument panel.',
    how: 'Every circuit is fed from the bus through its own breaker. A short pops that breaker without taking down the rest of the system.',
    specs: [['Location', 'Right lower panel'], ['Protection', 'Push-pull breakers']],
  },
  lights: {
    name: 'Exterior Lights', sys: 'electrical', view: [0.5, 0.6, 1],
    desc: 'Navigation lights (red left, green right, white tail), wingtip strobes, beacon and landing light.',
    how: 'The colored nav lights let other pilots tell which way you are heading at night. Red is always on the left wingtip and green on the right.',
    specs: [['Nav', 'Red L · Green R'], ['Beacon', 'Fin tip'], ['Landing', 'Nose cowl']],
  },
  wiring: {
    name: 'Wiring', sys: 'electrical', listOnly: true,
    desc: 'Main power feeders and branch circuits.',
    how: 'Heavy cables run from the battery to the bus and starter. Lighter branch wires fan out from the breakers to the instruments, lights and pump.',
    specs: [],
  },

  // ─── Flight controls
  'aileron-l': {
    name: 'Left Aileron', sys: 'controls', view: [-0.6, 0.8, -0.8],
    desc: 'Outboard trailing-edge surface that rolls the airplane.',
    how: 'Ailerons move in opposite directions. They are differential: the up-going aileron travels farther than the down-going one, which adds drag on the descending wing and counters adverse yaw.',
    specs: [['Drive', 'Cables & pulleys'], ['Type', 'Differential']],
  },
  'aileron-r': {
    name: 'Right Aileron', sys: 'controls', view: [-0.6, 0.8, 0.8],
    desc: 'Outboard trailing-edge surface that rolls the airplane.',
    how: 'Turn the yoke right and this aileron rises, cutting lift on the right wing while the left aileron lowers. The airplane banks right.',
    specs: [['Drive', 'Cables & pulleys'], ['Type', 'Differential']],
  },
  'flap-l': {
    name: 'Left Flap', sys: 'controls', view: [-0.5, 0.5, -1],
    desc: 'Manual slotted flap between the fuselage and the aileron.',
    how: 'Lowering the flaps increases camber, so the wing makes more lift at lower speed and more drag. That allows slower, steeper approaches. Flaps are spring-loaded to retract.',
    specs: [['Settings', '0° · 10° · 25° · 40°'], ['Vfe', '102 KIAS']],
  },
  'flap-r': {
    name: 'Right Flap', sys: 'controls', view: [-0.5, 0.5, 1],
    desc: 'Manual flap. When fully retracted it locks in place and doubles as a step for boarding.',
    how: 'The flap handle connects through a torque tube and cables to both flaps, so they always move together.',
    specs: [['Settings', '0° · 10° · 25° · 40°'], ['Vfe', '102 KIAS']],
  },
  stabilator: {
    name: 'Stabilator', sys: 'controls', view: [-1, 0.55, 0.8],
    desc: 'All-moving horizontal tail. The whole surface pivots instead of using a separate elevator.',
    how: 'Pulling the yoke raises the trailing edge, which pushes the tail down and the nose up. Because the whole slab moves, small inputs are powerful, so an anti-servo tab adds feel.',
    specs: [['Type', 'All-moving'], ['Pivot', '≈25% chord'], ['Drive', 'Cables']],
  },
  tab: {
    name: 'Anti-Servo / Trim Tab', sys: 'controls', view: [-1, 0.6, 0.5],
    desc: 'Full-width tab on the stabilator trailing edge.',
    how: 'It moves in the same direction as the stabilator trailing edge, but further. That resists the deflection and gives the pilot progressive control forces. The trim wheel between the seats repositions the tab to hold any pitch attitude hands-off.',
    specs: [['Motion', 'Same direction as stabilator'], ['Trim', 'Wheel between seats']],
  },
  rudder: {
    name: 'Rudder', sys: 'controls', view: [-1, 0.35, 0.6],
    desc: 'Hinged surface on the fin, driven by the rudder pedals.',
    how: 'Press the right pedal and the rudder swings right, yawing the nose right. The same pedal linkage steers the nose wheel on the ground. A spring trim relieves pedal pressure in the climb.',
    specs: [['Drive', 'Pedals via cables'], ['Trim', 'Spring type'], ['Coupled', 'Nose-wheel steering']],
  },
  yokes: {
    name: 'Control Wheels', sys: 'controls', view: [-1, 0.5, -0.5],
    desc: 'Dual yokes. Push and pull moves the stabilator; rotating rolls the ailerons.',
    how: 'Each column slides through the panel. Fore and aft travel drives the stabilator cables. Rotation turns a sprocket and chain that pull the aileron cables.',
    specs: [['Pitch', 'Stabilator'], ['Roll', 'Ailerons']],
  },
  pedals: {
    name: 'Rudder Pedals', sys: 'controls', view: [-1, 0.6, 0.6],
    desc: 'Two sets of pedals with toe brakes.',
    how: 'Pushing a whole pedal moves the rudder and steers the nose wheel. Pressing the top of a pedal (toe brake) works the hydraulic disc brake on that side.',
    specs: [['Yaw', 'Rudder + nose steering'], ['Toe brakes', 'Hydraulic']],
  },
  'flap-lever': {
    name: 'Flap Handle', sys: 'controls', view: [-0.6, 1, 0.3],
    desc: 'Johnson-bar style lever between the front seats.',
    how: 'Pull up through the detents for 10°, 25° and 40°. Press the button and lower the handle to retract.',
    specs: [['Detents', '0 · 10 · 25 · 40'], ['Type', 'Manual']],
  },
  cables: {
    name: 'Control Cables', sys: 'controls', listOnly: true,
    desc: 'Steel cables, pulleys and bellcranks link the cockpit controls to each surface.',
    how: 'Cables run under the floor and through the wings and tailcone. The moving dashes show cable travel as you move the controls.',
    specs: [],
  },

  // ─── Landing gear
  'nose-gear': {
    name: 'Nose Gear', sys: 'gear', view: [1, 0.15, 0.7],
    desc: 'Steerable nose leg with an air-oil oleo strut and a shimmy damper.',
    how: 'The oleo compresses on touchdown, forcing oil through an orifice to absorb the energy. Air pressure re-extends it. Steering comes from the rudder pedals through a spring bungee, up to about 30° each way.',
    specs: [['Strut', 'Air-oil oleo'], ['Extension', '3.25 in'], ['Steering', '±30°'], ['Tire', '5.00-5']],
  },
  'main-gear-l': {
    name: 'Left Main Gear', sys: 'gear', view: [0.6, 0.1, -1],
    desc: 'Oleo strut mounted to the wing main spar, with a Cleveland wheel and disc brake.',
    how: 'Toe brakes push hydraulic fluid to a single-disc caliper on each main wheel. Pressing one side harder helps steer at low speed. A hand lever applies both brakes for parking.',
    specs: [['Strut', 'Air-oil oleo'], ['Extension', '4.50 in'], ['Brakes', 'Hydraulic disc'], ['Tire', '6.00-6']],
  },
  'main-gear-r': {
    name: 'Right Main Gear', sys: 'gear', view: [0.6, 0.1, 1],
    desc: 'Oleo strut mounted to the wing main spar, with a Cleveland wheel and disc brake.',
    how: 'The main gear carries most of the weight and sits just behind the center of gravity. That keeps the nose wheel lightly loaded and makes the airplane stable on the ground.',
    specs: [['Strut', 'Air-oil oleo'], ['Extension', '4.50 in'], ['Brakes', 'Hydraulic disc'], ['Tire', '6.00-6']],
  },

  // ─── Instruments
  pitot: {
    name: 'Pitot-Static Mast', sys: 'instruments', view: [0.6, -0.4, -1],
    desc: 'Mast under the left wing with a forward-facing pitot opening and a static port.',
    how: 'The pitot tube senses ram (total) pressure and the static port senses ambient pressure. The airspeed indicator shows the difference. The altimeter and VSI use static pressure alone. An alternate static source under the panel is the backup.',
    specs: [['Location', 'Under left wing'], ['Feeds', 'ASI · ALT · VSI']],
  },
  panel: {
    name: 'Instrument Panel', sys: 'instruments', view: [-1, 0.35, -0.15],
    desc: 'The classic six-pack: airspeed, attitude, altimeter, turn coordinator, heading and vertical speed.',
    how: 'The top row reads airspeed, attitude and altitude. The bottom row reads turn rate, heading and climb rate. Avionics sit in the center stack and engine gauges on the right.',
    specs: [['Layout', 'Standard six'], ['Gyros', 'AI, DG (vacuum) · TC (electric)']],
  },
  'vacuum-pump': {
    name: 'Vacuum Pump', sys: 'instruments', view: [-0.3, 0.7, 1],
    desc: 'Dry vacuum pump on the engine accessory case.',
    how: 'It pulls air through the attitude indicator and heading indicator. The airflow spins their gyro rotors at high speed, and the spinning gyros hold their orientation in space. A regulator keeps suction near 5 inHg.',
    specs: [['Suction', '≈5.0 inHg'], ['Drives', 'Attitude + heading']],
  },

  // ─── Cabin
  seats: {
    name: 'Seats', sys: 'cabin', view: [0.2, 1, 0.6],
    desc: 'Four individual seats; the front seats adjust fore and aft.',
    how: 'All occupants enter through the single right-side door, crossing the right wing walkway.',
    specs: [['Occupants', '4'], ['Baggage', '200 lb max']],
  },
};

// Performance figures for the overview panel.
export const OVERVIEW = {
  title: 'Piper PA-28-181 Archer',
  desc: 'A four-seat, fixed-gear, single-engine trainer and tourer, and one of the most common general aviation airplanes ever built. Pick a system on the left or click any part of the aircraft.',
  specs: [
    ['Engine', 'Lycoming O-360, 180 hp'], ['Wingspan', '35 ft 6 in'], ['Length', '24 ft 0 in'], ['Height', '7 ft 3 in'],
    ['Max gross', '2,550 lb'], ['Usable fuel', '48 gal'], ['Cruise (75%)', '≈128 KTAS'], ['Fuel burn', '≈10 gph'],
  ],
  vspeeds: [
    ['Vso', '45', 'Stall, landing config'], ['Vs1', '50', 'Stall, clean'], ['Vx', '64', 'Best angle'], ['Vy', '76', 'Best rate'],
    ['Vg', '76', 'Best glide'], ['Vfe', '102', 'Max flaps'], ['Va', '113', 'Maneuvering @ gross'], ['Vno', '125', 'Max structural cruise'], ['Vne', '154', 'Never exceed'],
  ],
};
