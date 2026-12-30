import { interiors, straightStudios } from './interiors.ts'
import floorPlans from './data/floor-plans.json' with { type: 'json' }
/**
 * What the product looks like: which altitudes exist, and the words its ids wear.
 *
 * **The ladder is declared, not derived.** A frame existing is not the same fact
 * as the product being able to show it, so list an altitude only once it
 * renders — a rung that leads nowhere reads to a visitor as broken rather than
 * unfinished.
 *
 * Anything absent from a `*Keys` map is not offered. A control the product
 * cannot name is absent rather than shown as its own id.
 */
type Toured = keyof typeof interiors

/**
 * Which toured flat lends its tour to which other flat: each flat whose type, as the
 * unit sheets give it (project/data/floor-plans.json), is a toured flat's type,
 * but not a studio of another shape than the toured one (project/interiors.ts, straightStudios).
 */
const lent: ReadonlyMap<string, Toured> = (() => {
  const typeOf = new Map<string, string>()
  for (const group of Object.values(floorPlans))
    for (const floor of group.floors) for (const flat of floor.apartments as readonly { code: string; type?: string; facts?: { type?: string } }[]) {
      // In the flat's facts since the engine's newer manifests (2026-12-13), on the flat itself before.
      const type = flat.type ?? flat.facts?.type
      if (type) typeOf.set(flat.code, type)
    }
  const byType = new Map<string, Toured>()
  for (const code of Object.keys(interiors) as Toured[]) {
    const type = typeOf.get(code)
    if (type && !byType.has(type)) byType.set(type, code)
  }
  const pairs = new Map<string, Toured>()
  for (const [code, type] of typeOf) {
    const from = byType.get(type)
    if (from && !(code in interiors) && !straightStudios.has(code)) pairs.set(code, from)
  }
  return pairs
})()

export const redHillsMapPresentation = {
  ladder: [
    { id: 'region', labelKey: 'altitude.region.name', frames: ['region'] },
    { id: 'masterplan', labelKey: 'altitude.masterplan.name', frames: ['masterplan-1', 'masterplan-2', 'masterplan-3'] },
  ],
  /** The variant a frame must carry for its altitude to be offered at all. */
  defaultVariant: 'day',
  variantKeys: { day: 'view.variant.day' },
  /** The masterplan's three views, offered as a switch. */
  frameKeys: {
    'masterplan-1': 'view.frame.masterplan-1',
    'masterplan-2': 'view.frame.masterplan-2',
    'masterplan-3': 'view.frame.masterplan-3',
  },
  /**
   * The engine's `selection.zoomTo` is not set: it sizes a chosen building as a share
   * of the view's shorter side, so on a wide screen it did nothing at all (the user,
   * 2026-12-01: "el zoom bta3 el masterplan bayz"). The slight zoom about a chosen
   * building, not centring it, the same on every screen, is src/ui/choose-nudge.ts.
   */
  selection: {},
  /**
   * Each building's name over it, on hover, and kept while it is chosen
   * (2026-11-19). Set in words in every language, in the engine's own look;
   * where it rests is read from placeholder drawings until the design team's.
   */
  buildingLabels: { words: true },
  /**
   * The three films are one flight round the site (render team, 2026-11-23):
   * 1-2 ends where 2-3 begins, and 3-1 comes back to View 1. So a step on plays
   * its film, and a step back plays the film it undoes, backwards.
   */
  frameMoves: [
    { from: 'masterplan-1', to: 'masterplan-2', clip: 'masterplan-1-to-2' },
    { from: 'masterplan-2', to: 'masterplan-3', clip: 'masterplan-2-to-3' },
    { from: 'masterplan-3', to: 'masterplan-1', clip: 'masterplan-3-to-1' },
    { from: 'masterplan-2', to: 'masterplan-1', clip: 'masterplan-2-to-1' },
    { from: 'masterplan-3', to: 'masterplan-2', clip: 'masterplan-3-to-2' },
    { from: 'masterplan-1', to: 'masterplan-3', clip: 'masterplan-1-to-3' },
  ],
  /*
   * No swipe between the masterplan's views (the user, 2026-12-03: "on the phone the view
   * changes only with its button, not with a swipe"): the view buttons turn it, and a
   * finger on the picture slides it (src/composition.ts). It was on from 2026-11-19.
   */
  frameSwipe: { on: false },
  /** The map opens on the region, and the masterplan loads only when a visitor goes down to it. */
  opensAt: 'region',
  /**
   * The map opens on the intro film, with Start over it (Nour, 2026-11-15).
   * Start takes the intro down at once onto the region, which has been loading
   * — and taking its opening step — behind it the whole time. No film after
   * Start (the user, 2026-11-29: "b3d el intro fy fade abl ma el map tezhar ana
   * msh 3ayzo"); `after-start` stays delivered, unplayed.
   */
  intro: { labelKey: 'intro.start.label' },
  /** The sound control: how a visitor hears the intro's surf before pressing Start. */
  sound: { labelKey: 'sound.toggle.label' },
  layerKeys: {
    'L1.1-site-outline': 'analysis.layer.site-outline',
    'L1.2-destinations': 'analysis.layer.destinations',
    'L1.3-connections': 'analysis.layer.connections',
  },
  partKeys: {
    'old-town': 'analysis.part.old-town',
    'new-marina': 'analysis.part.new-marina',
    'medical-center': 'analysis.part.medical-center',
    'arrival-piazza': 'analysis.part.arrival-piazza',
    'pharaonic-gate': 'analysis.part.pharaonic-gate',
    'kite-camp': 'analysis.part.kite-camp',
    'sahl-hasheesh-medical': 'analysis.part.sahl-hasheesh-medical',
    airport: 'analysis.part.airport',
    'sand-city': 'analysis.part.sand-city',
    'senzo-mall': 'analysis.part.senzo-mall',
    'banque-misr': 'analysis.part.banque-misr',
    'bus-station': 'analysis.part.bus-station',
  },
  /** The site and the places are the view, so they open drawn; a road shows once its place is chosen. */
  defaultLayers: [
    'L1.1-site-outline',
    'L1.2-destinations-old-town',
    'L1.2-destinations-new-marina',
    'L1.2-destinations-medical-center',
    'L1.2-destinations-arrival-piazza',
    'L1.2-destinations-pharaonic-gate',
    'L1.2-destinations-kite-camp',
    'L1.2-destinations-sahl-hasheesh-medical',
    'L1.2-destinations-airport',
    'L1.2-destinations-sand-city',
    'L1.2-destinations-senzo-mall',
    'L1.2-destinations-banque-misr',
    'L1.2-destinations-bus-station',
  ],
  /** The site outline is a way down to the masterplan. */
  layerWays: [{ layer: 'L1.1-site-outline', to: 'masterplan', labelKey: 'region.view-masterplan.label' }],
  /** The places are chosen among, one at a time, by tapping each one's mark. */
  choices: {
    region: [
      { id: 'old-town', labelKey: 'analysis.part.old-town', targetLayer: 'L1.2-destinations-old-town', layers: ['L1.3-connections-old-town'] },
      { id: 'new-marina', labelKey: 'analysis.part.new-marina', targetLayer: 'L1.2-destinations-new-marina', layers: ['L1.3-connections-new-marina'] },
      { id: 'medical-center', labelKey: 'analysis.part.medical-center', targetLayer: 'L1.2-destinations-medical-center', layers: ['L1.3-connections-medical-center'] },
      { id: 'arrival-piazza', labelKey: 'analysis.part.arrival-piazza', targetLayer: 'L1.2-destinations-arrival-piazza', layers: ['L1.3-connections-arrival-piazza'] },
      { id: 'pharaonic-gate', labelKey: 'analysis.part.pharaonic-gate', targetLayer: 'L1.2-destinations-pharaonic-gate', layers: ['L1.3-connections-pharaonic-gate'] },
      { id: 'kite-camp', labelKey: 'analysis.part.kite-camp', targetLayer: 'L1.2-destinations-kite-camp', layers: ['L1.3-connections-kite-camp'] },
      { id: 'sahl-hasheesh-medical', labelKey: 'analysis.part.sahl-hasheesh-medical', targetLayer: 'L1.2-destinations-sahl-hasheesh-medical', layers: ['L1.3-connections-sahl-hasheesh-medical'] },
      { id: 'airport', labelKey: 'analysis.part.airport', targetLayer: 'L1.2-destinations-airport', layers: ['L1.3-connections-airport'] },
      { id: 'sand-city', labelKey: 'analysis.part.sand-city', targetLayer: 'L1.2-destinations-sand-city', layers: ['L1.3-connections-sand-city'] },
      { id: 'senzo-mall', labelKey: 'analysis.part.senzo-mall', targetLayer: 'L1.2-destinations-senzo-mall', layers: ['L1.3-connections-senzo-mall'] },
      // Nour, 2026-12-20.
      { id: 'banque-misr', labelKey: 'analysis.part.banque-misr', targetLayer: 'L1.2-destinations-banque-misr', layers: ['L1.3-connections-banque-misr'] },
      { id: 'bus-station', labelKey: 'analysis.part.bus-station', targetLayer: 'L1.2-destinations-bus-station', layers: ['L1.3-connections-bus-station'] },
    ],
  },
  /** Each place's pin, dot and name drawn live where its mark puts them, in the visitor's language. */
  placeMarks: ['region'],
  /**
   * Each road draws itself from the site out to its place when chosen, along
   * its own line, at one pace. The origin is measured from the site outline
   * (src/composition.ts and map.config.ts), never typed.
   */
  reveals: {
    from: 'L1.1-site-outline',
    layers: [
      'L1.3-connections-old-town',
      'L1.3-connections-new-marina',
      'L1.3-connections-medical-center',
      'L1.3-connections-arrival-piazza',
      'L1.3-connections-pharaonic-gate',
      'L1.3-connections-kite-camp',
      'L1.3-connections-sahl-hasheesh-medical',
      'L1.3-connections-airport',
      'L1.3-connections-sand-city',
      'L1.3-connections-senzo-mall',
      'L1.3-connections-banque-misr',
      'L1.3-connections-bus-station',
    ],
  },
  /** The longest road takes this long to draw; the rest keep its pace (Nour, 2026-11-23: slower, twice the 1.8 s it was). */
  revealPace: { longestMs: 3600, along: 'path' },
  /**
   * The floor plans (2026-11-24), opened from the unit card's "Floors &
   * apartments": each floor's picture with its flats, each named by the
   * client's code. Only the buildings whose plans were delivered offer them.
   */
  floorPlans: {
    from: ['card'],
    openKey: 'unit.card.floors',
    closeKey: 'plans.screen.close',
    floorsKey: 'plans.screen.floors',
    apartmentsKey: 'plans.screen.apartments',
    unitKey: 'plans.screen.unit',
    /* Each flat's gross area, from the client's sheets. */
    areaKey: 'plans.screen.area',
    /*
     * Each flat's facts (2026-11-24, assets/floor-plans/facts.json, from the
     * client's sheets): a room's two lengths, and the client's types, rooms and
     * views in every language, by the words the sheets use (wordKeys).
     */
    sizeKey: 'plans.room.size',
    wordKeys: {
      Studio: 'plans.type.studio',
      '1 BR': 'plans.type.one-bed',
      '2 BR': 'plans.type.two-bed',
      '3 BR': 'plans.type.three-bed',
      'I villa 4 BR': 'plans.type.villa-four-bed',
      // B09 and B10's duplexes (their slides, 2026-12-13).
      '2 BR Duplex': 'plans.type.two-bed-duplex',
      Duplex: 'plans.type.duplex',
      // The rooms, as the sheets spell them (a German visitor read them in English; the user, 2026-12-14).
      Bedroom: 'plans.room.bedroom',
      Kitchen: 'plans.room.kitchen',
      Bathroom: 'plans.room.bathroom',
      Corridor: 'plans.room.corridor',
      Dining: 'plans.room.dining-area',
      Dinnig: 'plans.room.dining-area',
      'Kitchen & Dining': 'plans.room.kitchen-dining',
      'Kitchen &Dining': 'plans.room.kitchen-dining',
      'Terrace 1': 'plans.room.terrace-1',
      'Terrace 2': 'plans.room.terrace-2',
      'Bedroom (1)': 'plans.room.bedroom-1',
      'Bedroom (2)': 'plans.room.bedroom-2',
      'Bedroom (3)': 'plans.room.bedroom-3',
      'Bedroom (4)': 'plans.room.bedroom-4',
      'Bathroom (1)': 'plans.room.bathroom-1',
      'Bathroom (2)': 'plans.room.bathroom-2',
      'Bathroom (3)': 'plans.room.bathroom-3',
      'Master Bathroom': 'plans.room.master-bathroom',
      'Corridor (1)': 'plans.room.corridor-1',
      'Corridor (2)': 'plans.room.corridor-2',
      Dressing: 'plans.room.dressing',
      Reception: 'plans.room.reception',
      'Stair (1)': 'plans.room.stair-1',
      'Stair (2)': 'plans.room.stair-2',
      Terrace: 'plans.room.terrace',
      'Terrace (1)': 'plans.room.terrace-1',
      'Terrace (2)': 'plans.room.terrace-2',
      // The views, spelt many ways in the sheets, each said one way (the user, 2026-12-14).
      POOL: 'plans.view.pool',
      'POOL View': 'plans.view.pool',
      'Pool View': 'plans.view.pool',
      'POOL & GARDEN': 'plans.view.pool-garden',
      'POOL & Seaview': 'plans.view.pool-sea',
      'POOL&SEA VIEW': 'plans.view.pool-sea',
      'POOL&SEA View': 'plans.view.pool-sea',
      'SEA View': 'plans.view.sea',
      'Sea View': 'plans.view.sea',
      'sea view': 'plans.view.sea',
      'PARTIAL SEA': 'plans.view.partial-sea',
      'PARTIAL POOL': 'plans.view.partial-pool',
      LANDSCAPE: 'plans.view.landscape',
      'LANDSCAPE/street side': 'plans.view.landscape-street',
      'Street view': 'plans.view.street',
    },
    /*
     * The toolbar at the plans' foot (engine 0433bbb, the user, 2026-11-26): type
     * and size filters, favourites, and compare up to four flats from any building.
     */
    tools: {
      typeKey: 'plans.tools.type',
      sizeKey: 'plans.tools.size',
      favouriteKey: 'plans.tools.favourite',
      favouritesKey: 'plans.tools.favourites',
      noFavouritesKey: 'plans.tools.no-favourites',
      compareAddKey: 'plans.tools.compare-add',
      compareKey: 'plans.tools.compare',
      removeKey: 'plans.tools.remove',
      showKey: 'plans.tools.show',
      rows: {
        codeKey: 'plans.row.code',
        buildingKey: 'plans.row.building',
        floorKey: 'plans.row.floor',
        typeKey: 'plans.row.type',
        areaKey: 'plans.row.area',
        viewKey: 'plans.row.view',
        /* The engine asks for a name for it; with no sales data handed to the map the row is not drawn. */
        statusKey: 'plans.row.status',
      },
    },
    /*
     * The flats' interior 360°s (renders 20261203, project/interiors.ts). The first
     * action, "360° tour", opens a toured flat's first room. Every other flat of the
     * same type (the unit sheets' Studio, 1 BR, 2 BR) is lent its type's tour (the user,
     * 2026-12-03: "by type"), under "360° tour of this type": a look at the type, not at
     * that flat, whose rooms may stand otherwise. One more action for each kind of room,
     * named for it, lies unseen on the card (red-hills.css) and is what the small map
     * inside the tour presses to move to that room (src/ui/interior-map.ts).
     */
    flatActions: [
      {
        labelKey: 'plans.tour.label',
        closeKey: 'plans.tour.close',
        dragKey: 'plans.tour.drag',
        panoramas: Object.fromEntries(Object.entries(interiors).map(([code, flat]) => [code, flat.rooms[0].panorama])),
      },
      {
        labelKey: 'plans.tour.type',
        closeKey: 'plans.tour.close',
        dragKey: 'plans.tour.drag',
        panoramas: Object.fromEntries(
          [...lent].map(([code, from]) => [code, interiors[from].rooms[0].panorama]),
        ),
      },
      ...[...new Set(Object.values(interiors).flatMap((flat) => flat.rooms.map((room) => room.wordKey)))].map((wordKey) => ({
        labelKey: wordKey,
        closeKey: 'plans.tour.close',
        dragKey: 'plans.tour.drag',
        panoramas: Object.fromEntries(
          [...(Object.keys(interiors) as Toured[]).map((code) => [code, code] as const), ...lent].flatMap(([code, from]) =>
            (interiors[from].rooms as readonly { panorama: string; wordKey: string }[]).filter((room) => room.wordKey === wordKey).map((room) => [code, room.panorama]),
          ),
        ),
      })),
    ],
  },
  /*
   * No real `availability` (the client, 2026-12-14): the links go to clients and brokers,
   * who must not see what is available, reserved, sold or blocked. The trial payment plan
   * below hands the map one made-up price, and never the sales sheet. The sales sheet, its
   * refresh job and the dashboard behind its password still keep it for the team.
   */
  /**
   * PROVISIONAL, until the sales team gives its own (2026-12-29): the days, the hours and
   * the length are made up. A visitor books a time with the sales team, meets them by video
   * on their own link and looks at the same map with them. Kept 30 days, then deleted.
   */
  meetings: {
    timeZone: 'Africa/Cairo',
    days: [0, 1, 2, 3, 4], // Sunday to Thursday
    opens: '10:00',
    closes: '18:00',
    minutes: 45,
    keepDays: 30,
    video: true,
    groups: ['residential'], // the button on a building's card too; a flat has it on its own
  },
  /**
   * One flat's PDF, made in the visitor's browser and sent nowhere, and a link that opens
   * the map on one flat (2026-12-29). Neither says a price or what is for sale: the map
   * has neither to give them. The sales team's contacts are still to come: `contact`.
   */
  /*
   * TRIAL (the user, 2026-12-30): the payment plan as the review film showed it, with made-up
   * figures and `sample` set, so the window says they are an example. Every flat has a made-up
   * price (src/trial-prices.ts); no sale status is shown (src/theme/red-hills.css). Replace with the
   * client's own plans and prices, or take out, before the client relies on it.
   */
  availability: { staleAfterMinutes: 1440 },
  paymentPlans: {
    sample: true,
    delivery: '2029-12',
    maintenancePct: 8,
    plans: ([
      { id: 'down10-8y', downPct: 10, years: 8, perYear: 4 },
      { id: 'down20-5y', downPct: 20, years: 5, perYear: 12 },
      { id: 'cash', cashDiscountPct: 20 },
      // A copy: the engine takes a list it may hold, and this file is read-only (`as const`).
    ] as const).slice(),
  },
  unitPdf: { nameKey: 'app.shell.name' },
  homeLink: { preview: true },
  /**
   * The chat (2026-12-29): a visitor types what they look for, and the map finds, opens
   * or compares the homes. Answered by api/chat.ts, with the AI account set on the
   * deployment; until one is set it says it cannot answer. It never knows what is for
   * sale: no availability is handed to it, as none is handed to the map.
   */
  chat: {
    openKey: 'chat.panel.open',
    closeKey: 'chat.panel.close',
    placeholderKey: 'chat.panel.placeholder',
    sendKey: 'chat.panel.send',
    waitingKey: 'chat.status.waiting',
    unavailableKey: 'chat.status.unavailable',
    declinedKey: 'chat.status.declined',
    greetingKey: 'chat.guide.greeting',
  },
  /**
   * The masterplan's views stay put at their opening zoom (the user,
   * 2026-11-24): square renders on a wide screen, so a drag slid them up and
   * down. Zoomed in, a visitor moves round the picture; the swipe between
   * views still turns them.
   */
  pan: { 'masterplan-1': 'locked', 'masterplan-2': 'locked', 'masterplan-3': 'locked' },
  /**
   * The render team's 360° panoramas on the masterplan views (2026-11-24; seven new
   * ones, 2026-12-02; six final ones, 2026-12-21, 21-12Renders/Panoramas, renumbered):
   * a mark where each was taken (panorama-spots-mp0N, project/delivery.ts); a tap opens
   * it full screen. Numbered as the render team's key numbers them; each file's picture
   * matches its key number. The names are placeholders, from what each picture shows.
   */
  panoramas: {
    spots: { 'masterplan-1': 'panorama-spots-mp01', 'masterplan-2': 'panorama-spots-mp02', 'masterplan-3': 'panorama-spots-mp03' },
    names: {
      '01panorama': 'panorama.name.01',
      '02panorama': 'panorama.name.02',
      '03panorama': 'panorama.name.03',
      '04panorama': 'panorama.name.04',
      '05panorama': 'panorama.name.05',
      '06panorama': 'panorama.name.06',
    },
    openKey: 'panorama.open.label',
    closeKey: 'panorama.close.label',
    dragKey: 'panorama.drag.label',
  },
} as const

/**
 * Buildings whose card shows only its picture and its unit type, with no way in:
 * no page, no floors, no tour (the user, 2026-12-01: Building 11, "sheel meno kol el
 * buttons, 5aly bas el unit type wel sora"). Its close cross stays, so it can be shut.
 */
export const pictureAndTypeOnly: readonly string[] = ['b11']

/**
 * Buildings whose card shows its ways in — Discover it, Floors & apartments, Virtual tour —
 * dimmed, there but not pressable (the user, 2026-12-02: Buildings 5, 7, 9 and 10, "el
 * buttons el feha 3ayzha teb2a aknha matfya keda, el hya mawgoda bas msh hynf3 yedas
 * 3aleha"). Their close cross still shuts the card.
 */
// By id: Building 5 is b03 and Building 7 is b01 (the names in project/strings/).
// None now (the user, 2026-12-13): the four buildings' plans came, so their ways in open.
export const waysInDimmed: readonly string[] = []
