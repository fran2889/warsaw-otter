export interface TicketRow {
    ticket: string;
    /** Standard fare in PLN — the single canonical amount converted for EUR display. */
    pricePln: number;
    /** Reduced fare in PLN. */
    reducedPln: number;
    note: string;
}

export const TICKETS: TicketRow[] = [
    {
        ticket: '75-minute ticket · Zone 1',
        pricePln: 4.4,
        reducedPln: 2.2,
        note: 'A single journey across the city with changes inside 75 minutes. Great for one tram or bus hop.',
    },
    {
        ticket: '24-hour ticket · Zone 1',
        pricePln: 15,
        reducedPln: 7.5,
        note: 'Unlimited travel from the moment you validate it. The sweet spot for a transit-heavy day.',
    },
    {
        ticket: '72-hour ticket · Zone 1',
        pricePln: 36,
        reducedPln: 18,
        note: 'Unlimited travel for three days from validation — cheaper than three 24-hour tickets.',
    },
    {
        ticket: 'Weekend ticket · Zones 1+2',
        pricePln: 24,
        reducedPln: 12,
        note: 'Unlimited travel from Friday 19:00 to Monday 08:00 across both zones.',
    },
    {
        ticket: '24-hour ticket · Zones 1+2',
        pricePln: 26,
        reducedPln: 13,
        note: 'Only needed if you leave the city boundary; Zone 1 covers all the sights in this guide.',
    },
];

export interface FreeDayRow {
    when: string;
    what: string;
    detail: string;
}

export const FREE_DAY_CHEATSHEET: FreeDayRow[] = [
    {
        when: 'Tuesday',
        what: 'National Museum in Warsaw',
        detail: 'Free admission to the permanent galleries all day; no ticket needed. The museum is closed on Mondays.',
    },
    {
        when: 'Wednesday',
        what: 'Royal Castle',
        detail: 'Free entry to the Royal Apartments and Lanckoroński Gallery on a special route; last entry 16:00. Closed Mondays and 6 January (Epiphany).',
    },
    {
        when: 'Thursday',
        what: 'POLIN + Museum of Warsaw + Fotoplastikon',
        detail: 'POLIN’s core and temporary exhibitions are free; the Museum of Warsaw permanent exhibition is free (temporary show 1 zł); Fotoplastikon is free.',
    },
    {
        when: 'Thursday',
        what: 'Wilanów Palace & Gardens',
        detail: 'Free admission to the Palace, historic gardens and park — collect tickets at the ticket office, and arrive early because Palace tickets are limited.',
    },
    {
        when: 'Friday',
        what: 'Łazienki museum buildings + National Museum happy hours',
        detail: 'Free individual admission to Łazienki’s Palace on the Isle, Old Orangery and other buildings (gardens always free); buildings are closed Mondays and 6 January (Epiphany), but the gardens stay open. At the National Museum, tickets are 50% off from 17:00 to 20:00.',
    },
    {
        when: 'Sunday (seasonal)',
        what: 'Chopin concerts in Łazienki',
        detail: 'Usually 12:00 and 16:00 under the Chopin Monument from mid-May to late September — confirm the current season.',
    },
    {
        when: 'Any day',
        what: 'Free to explore',
        detail: 'Market Square, Kanonia Lane, Barbican and walls, Royal Route, Saxon Garden and the Tomb of the Unknown Soldier, Vistula Boulevards, Krasiński Garden, Łazienki gardens and the BUW rooftop garden (in season).',
    },
    {
        when: 'Pay what you wish',
        what: 'Walkative & Orange Umbrella walking tours',
        detail: 'Tip-based: Walkative’s Historic Centre tour is about 2.5 hours; Orange Umbrella’s Old Town tour is 2 hours. Book online in advance; bring cash for the tip or check that your guide takes card.',
    },
];

export interface InfoCard {
    id: string;
    icon:
        | 'footprints'
        | 'tram'
        | 'metro'
        | 'bike'
        | 'phone'
        | 'wallet'
        | 'calendar'
        | 'wine'
        | 'shield'
        | 'droplets'
        | 'plug';
    title: string;
    points: string[];
}

export const GETTING_AROUND: InfoCard[] = [
    {
        id: 'walk',
        icon: 'footprints',
        title: 'On foot first',
        points: [
            'The Old Town is compact: every Old Town stop is within about 15 minutes of the next, and the Royal Route is a straight, signposted walk.',
            'Cobblestones are charming but hard on thin soles — wear comfortable shoes, especially after rain or snow.',
            'Cross tram tracks carefully and look both ways: trams move quietly and do not stop for jaywalkers.',
        ],
    },
    {
        id: 'transit',
        icon: 'tram',
        title: 'Trams, buses & metro',
        points: [
            'Warsaw has two metro lines (M1 north–south, M2 east–west across the river), plus a dense network of trams and buses.',
            'Useful stops: Nowy Świat-Uniwersytet (M2, by the Royal Route), Ratusz Arsenał (M1, near the Old Town) and Świętokrzyska (M1/M2 interchange).',
            'Bus 175 is the classic Chopin Airport–city centre–Old Town line. Buses 116 and 180 run along the Royal Route toward Łazienki and Wilanów.',
            'Night buses carry an “N” prefix and run after the metro stops. The metro runs until about midnight on weekdays and around 03:00 at weekends.',
        ],
    },
    {
        id: 'tickets',
        icon: 'metro',
        title: 'Buying & validating tickets',
        points: [
            'Buy in the Jakdojade app, at ticket machines on buses and trams, at metro ticket machines, at newsstands or at Passenger Service Centres. Machines take cards and coins.',
            'Validate paper tickets immediately after boarding a bus or tram, or at the metro gates. Time-based tickets start counting from validation.',
            'ZTM tickets cover buses, trams and the metro in the zone you buy; SKM city trains also accept them inside Zone 1. For other trains, buy the operator’s ticket.',
            'Inspectors do check. Travelling without a valid ticket can cost you a 266 zł fine — always validate.',
        ],
    },
    {
        id: 'bikes',
        icon: 'bike',
        title: 'Veturilo bikes & scooters',
        points: [
            'Warsaw’s public bike system, Veturilo, is easy to use: the first 20 minutes are free for classic and electric bikes, then 1 zł for 21–60 minutes on a classic bike (6 zł on an e-bike).',
            'The system usually runs through the warm season, roughly March to November. Rent and return at docking stations via the Veturilo app.',
            'E-scooters are everywhere. Ride them on cycle paths, not pavements, and never after drinking — the same strict rules as driving apply.',
        ],
    },
    {
        id: 'taxis',
        icon: 'phone',
        title: 'Taxis & ride-hailing',
        points: [
            'Bolt, Uber, FreeNow and iTaxi all work well and are usually cheaper than hailing a cab on the street. A cross-town ride within the centre is typically a few dozen złoty.',
            'Licensed taxis have an illuminated TAXI roof sign and a red-and-yellow stripe on the door. Avoid unlicensed drivers who approach you inside stations or airport arrivals.',
            'At Chopin Airport, official taxi ranks sit outside the terminal; ride-hailing pick-ups have marked meeting points.',
        ],
    },
];

export const ARRIVALS = [
    {
        id: 'chopin',
        name: 'Chopin Airport (WAW)',
        distance: 'About 10 km from the centre',
        lines: [
            'Bus 175 runs to the city centre and around the Old Town (Stare Miasto); 148 and 188 head to the Praga side of the river; N32 is the night bus.',
            'Suburban trains S2, S3 and RL also run toward the city centre — buy the appropriate ticket for the operator.',
            'A licensed taxi or ride-hailing car is the easiest option with luggage; avoid people offering rides inside the arrivals hall.',
        ],
    },
    {
        id: 'modlin',
        name: 'Warsaw Modlin Airport (WMI)',
        distance: 'About 35 km north-west of the city',
        lines: [
            'The usual route is a shuttle bus from the terminal to Modlin railway station, timed to meet Koleje Mazowieckie trains into Warsaw.',
            'A special airport rail ticket costs around 25 zł and can be bought at the terminal. Allow roughly 1 hour 15 minutes door to door.',
            'Official Taxi Modlin transfers to the centre typically cost 100–250 zł depending on the district. Again, ignore unsolicited drivers in arrivals.',
        ],
    },
];

export const TOURIST_INFO: InfoCard[] = [
    {
        id: 'emergency',
        icon: 'shield',
        title: 'Emergency & help',
        points: [
            '112 — all emergencies (police, ambulance, fire), English spoken.',
            '999 ambulance · 997 police · 998 fire · 986 city guard.',
            '19115 — Warsaw city information line for transport, events and city services.',
            'Warsaw Tourist Information is inside the Palace of Culture and Science (entrance from E. Plater Street), open daily roughly 09:00–18:00 in winter and until 19:00 in summer.',
        ],
    },
    {
        id: 'money',
        icon: 'wallet',
        title: 'Money & tipping',
        points: [
            'The currency is the Polish złoty (PLN), divided into 100 groszy. Cards are accepted almost everywhere, including many market stalls.',
            'Carry a little cash (20–50 zł) for milk bars, small markets, public toilets and tips. Never exchange money on the street — use a bank ATM or a proper exchange office.',
            'If a card terminal offers to charge you in your home currency, choose PLN and let your bank convert — it is usually cheaper.',
            'Tipping is appreciated but not obligatory: about 10% for table service in restaurants, or simply round up in cafés and taxis.',
        ],
    },
    {
        id: 'sunday',
        icon: 'calendar',
        title: 'Sundays & public holidays',
        points: [
            'Poland restricts Sunday trading. Most shops, malls and supermarkets are closed unless it is a designated trading Sunday (there are only a handful each year — eight in 2026).',
            'Small convenience stores such as Żabka, cafés, restaurants, museums and most attractions usually stay open on Sundays.',
            'Public holidays include 1 and 6 January, Easter Sunday and Monday, 1 and 3 May, Pentecost, Corpus Christi, 15 August, 1 November, 11 November, and 25–26 December. Expect many shops and some museums to close.',
            'If you need groceries on a non-trading Sunday, try a Żabka or a petrol station shop, or buy ahead on Saturday.',
        ],
    },
    {
        id: 'alcohol',
        icon: 'wine',
        title: 'Alcohol & nightlife',
        points: [
            'Drinking alcohol in public streets, parks and squares is prohibited outside licensed summer gardens and venues — fines can be issued.',
            'Shops and petrol stations cannot sell takeaway alcohol between 22:00 and 06:00, though bars and restaurants can keep serving.',
            'The centre around Nowy Świat and the Praga district are the main nightlife areas. Use ride-hailing or night buses to get back.',
        ],
    },
    {
        id: 'water',
        icon: 'droplets',
        title: 'Tap water, toilets & plugs',
        points: [
            'Tap water in Warsaw is safe to drink — carry a refillable bottle and top up at your hotel.',
            'Public toilets are scarce in the Old Town; cafés are your friend (buy a coffee), and some public facilities charge a few złoty.',
            'Electricity is 230V, 50 Hz, with standard European two-pin plugs (type C/E). Pack an adapter if you are coming from the UK, US or Australia.',
        ],
    },
    {
        id: 'safety',
        icon: 'phone',
        title: 'Stay safe & respectful',
        points: [
            'Warsaw is generally very safe. The usual city precautions apply: watch bags on crowded trams and in the Market Square, and do not leave phones on café tables.',
            'Use licensed taxis or ride-hailing apps, especially after dark and when arriving at airports or stations.',
            'Churches are active places of worship: keep voices low, cover shoulders, and avoid visiting during Mass. Remember the history you are walking through — it is recent and deeply felt.',
        ],
    },
];

export const PHRASES = [
    { polish: 'Dzień dobry', say: 'jen DOH-brih', english: 'Hello / good day' },
    { polish: 'Dziękuję', say: 'jen-KOO-yeh', english: 'Thank you' },
    { polish: 'Poproszę', say: 'po-PRO-sheh', english: 'Please / I’ll have…' },
    { polish: 'Przepraszam', say: 'psheh-PRAH-shahm', english: 'Excuse me / sorry' },
    { polish: 'Ile to kosztuje?', say: 'EE-leh toh kosh-TOO-yeh', english: 'How much is it?' },
    { polish: 'Gdzie jest…?', say: 'gdjeh yest', english: 'Where is…?' },
    { polish: 'Na zdrowie!', say: 'nah ZDROH-vyeh', english: 'Cheers!' },
    { polish: 'Tak / Nie', say: 'tahk / nyeh', english: 'Yes / No' },
];

export const SOURCES = [
    {
        label: 'Royal Castle — opening hours & ticket prices',
        url: 'https://www.zamek-krolewski.pl/en/godziny-otwarcia-i-ceny-biletow',
    },
    {
        label: 'Royal Łazienki — opening hours & free Fridays',
        url: 'https://www.lazienki-krolewskie.pl/en/zwiedzanie/godziny-otwarcia',
    },
    {
        label: 'Museum of Warsaw — tickets, hours & free Thursdays',
        url: 'https://muzeumwarszawy.pl/en/visit/',
    },
    { label: 'Fotoplastikon Warszawski — hours & prices', url: 'https://fotoplastikonwarszawski.pl/' },
    { label: 'Warsaw Rising Museum — hours & tickets', url: 'https://www.1944.pl/en/' },
    { label: 'Neon Museum — hours & tickets', url: 'https://www.neonmuzeum.org/english' },
    {
        label: 'POLIN Museum — opening hours & admission',
        url: 'https://polin.pl/en/planning-your-visit/basic-information',
    },
    { label: 'Wilanów Palace — opening hours & free Thursdays', url: 'https://www.wilanow-palac.pl/en/opening-hours' },
    { label: 'Palace of Culture and Science — viewing terrace', url: 'https://www.pkin.pl/en/viewing-terrace/' },
    { label: 'National Museum in Warsaw — visit & tickets', url: 'https://www.mnw.art.pl/en/visit/' },
    { label: 'Copernicus Science Centre — opening hours', url: 'https://www.kopernik.org.pl/en/visit/opening-hours' },
    { label: 'Highline Warsaw — tickets & opening hours', url: 'https://highlinewarsaw.com/en/tickets/' },
    { label: 'OurAirports — open airport data', url: 'https://ourairports.com/data/' },
    { label: 'Walkative — Historic Centre walking tour', url: 'https://walkative.eu/warsaw/warsaw-historic-centre/' },
    { label: 'Orange Umbrella — Old Town walking tour', url: 'https://orangeumbrella.pl/old-town/' },
    { label: 'Go To Warsaw — getting around Warsaw', url: 'https://go2warsaw.pl/en/getting-around-warsaw/' },
    { label: 'Go To Warsaw — getting to Warsaw', url: 'https://go2warsaw.pl/en/getting-to-warsaw/' },
    { label: 'Go To Warsaw — good to know', url: 'https://go2warsaw.pl/en/good-to-know/' },
    { label: 'Go To Warsaw — Veturilo public bikes', url: 'https://go2warsaw.pl/en/warsaw-public-bike-veturilo/' },
    { label: 'Go To Warsaw — tourist information', url: 'https://go2warsaw.pl/en/warsaw-tourist-information/' },
    {
        label: 'National Bank of Poland — EUR exchange rate (Table A)',
        url: 'https://api.nbp.pl/api/exchangerates/rates/A/EUR/today/',
    },
];
