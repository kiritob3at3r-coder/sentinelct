/**
 * Curated list of 100 accounts for narrative pump monitoring.
 * Resolved handles → numeric Twitter user IDs.
 *
 * AMPLIFIER_IDS: accounts whose engagement BOOSTS confidence (5-10 accounts)
 * MONITORED_IDS: ALL accounts whose tweets are ingested (bypass engagement thresholds)
 */

// Tier 1 — Primary Amplifiers (their words directly create tokens)
const TIER_1 = [
  { userId: '44196397', username: 'elonmusk', name: 'Elon Musk' },
  { userId: '25073877', username: 'realDonaldTrump', name: 'Donald J. Trump' },
  { userId: '1879650942410481666', username: 'POTUS', name: 'President Trump (Official)' },
  { userId: '1542228578', username: 'JDVance', name: 'JD Vance' },
  { userId: '1227799690579718144', username: 'VivekGRamaswamy', name: 'Vivek Ramaswamy' },
  { userId: '337808606', username: 'RobertKennedyJr', name: 'Robert F. Kennedy Jr' },
  { userId: '1279551125264445448', username: 'rookisaacman', name: 'Jared Isaacman' },
  // Scott Poteet — not found on Twitter (skipped)
  { userId: '34743251', username: 'SpaceX', name: 'SpaceX' },
  { userId: '13298072', username: 'Tesla', name: 'Tesla' },
];

// Tier 2 — Elon's Engagement Circle
const TIER_2 = [
  { userId: '17454769', username: 'glennbeck', name: 'Glenn Beck' },
  { userId: '22703645', username: 'TuckerCarlson', name: 'Tucker Carlson' },
  { userId: '18208354', username: 'joerogan', name: 'Joe Rogan' },
  { userId: '1043185714437992449', username: 'catturd2', name: 'Catturd' },
  { userId: '890061634181373952', username: 'CollinRugg', name: 'Collin Rugg' },
  { userId: '1552795969959636992', username: 'EndWokeness', name: 'End Wokeness' },
  { userId: '1326229737551912960', username: 'libsoftiktok', name: 'Libs of TikTok' },
  { userId: '1319287761048723458', username: 'MarioNawfal', name: 'Mario Nawfal' },
  { userId: '15212187', username: 'bennyjohnson', name: 'Benny Johnson' },
  { userId: '292929271', username: 'charliekirk11', name: 'Charlie Kirk' },
  { userId: '17995040', username: 'benshapiro', name: 'Ben Shapiro' },
  { userId: '232901331', username: 'dbongino', name: 'Dan Bongino' },
  { userId: '27000730', username: 'Timcast', name: 'Tim Pool' },
  { userId: '592730371', username: 'JackPosobiec', name: 'Jack Posobiec' },
  { userId: '878247600096509952', username: 'RealCandaceO', name: 'Candace Owens' },
  { userId: '1500129642', username: 'MattWalshBlog', name: 'Matt Walsh' },
  { userId: '16106584', username: 'ianmiles', name: 'Ian Miles Cheong' },
  { userId: '1680327864116207618', username: 'WallStreetSilv', name: 'Wall Street Silver' },
  { userId: '1389913567671975937', username: 'cb_doge', name: 'DogeDesigner' },
  { userId: '2455740283', username: 'MrBeast', name: 'MrBeast' },
  { userId: '14727549', username: 'alexandrosM', name: 'Alexandros Marinos' },
  { userId: '1137701', username: 'DavidSacks', name: 'David Sacks' },
  { userId: '3291691', username: 'chamath', name: 'Chamath Palihapitiya' },
  { userId: '745273', username: 'naval', name: 'Naval Ravikant' },
  { userId: '183749519', username: 'paulg', name: 'Paul Graham' },
];

// Tier 3 — Viral Narrative Machines
const TIER_3 = [
  { userId: '4020276615', username: 'JMilei', name: 'Javier Milei' },
  { userId: '20736511', username: 'nayibbukele', name: 'Nayib Bukele' },
  { userId: '16228398', username: 'mcuban', name: 'Mark Cuban' },
  { userId: '50393960', username: 'BillGates', name: 'Bill Gates' },
  { userId: '1605', username: 'sama', name: 'Sam Altman' },
  { userId: '20571756', username: 'satyanadella', name: 'Satya Nadella' },
  { userId: '1636590253', username: 'tim_cook', name: 'Tim Cook' },
  // Jensen Huang — not found on Twitter (skipped)
  { userId: '14130366', username: 'sundarpichai', name: 'Sundar Pichai' },
  { userId: '276540738', username: 'Grimezsz', name: 'Grimes' },
  { userId: '25365536', username: 'KimKardashian', name: 'Kim Kardashian' },
  { userId: '410409666', username: 'LoganPaul', name: 'Logan Paul' },
  { userId: '3004231', username: 'SnoopDogg', name: 'Snoop Dogg' },
  { userId: '250831586', username: 'TheRock', name: 'Dwayne Johnson' },
  { userId: '155659213', username: 'Cristiano', name: 'Cristiano Ronaldo' },
  { userId: '23083404', username: 'KingJames', name: 'LeBron James' },
  { userId: '369583954', username: 'TheNotoriousMMA', name: 'Conor McGregor' },
  { userId: '24929621', username: 'ParisHilton', name: 'Paris Hilton' },
  { userId: '169686021', username: 'kanyewest', name: 'Kanye / Ye' },
  { userId: '27195114', username: 'Drake', name: 'Drake' },
  { userId: '14171401', username: 'mayemusk', name: 'Maye Musk' },
  { userId: '216881337', username: 'RandPaul', name: 'Rand Paul' },
  { userId: '138203134', username: 'AOC', name: 'Alexandria Ocasio-Cortez' },
  { userId: '970207298', username: 'SenWarren', name: 'Elizabeth Warren' },
  { userId: '1344356576786866176', username: 'FmrRepMTG', name: 'Marjorie Taylor Greene' },
];

// Tier 4 — News & Aggregator Amplifiers
const TIER_4 = [
  { userId: '1200616796295847936', username: 'unusual_whales', name: 'Unusual Whales' },
  { userId: '1387497871751196672', username: 'WatcherGuru', name: 'Watcher.Guru' },
  { userId: '18856867', username: 'zerohedge', name: 'ZeroHedge' },
  { userId: '375721095', username: 'Breaking911', name: 'Breaking911' },
  { userId: '15392486', username: 'disclosetv', name: 'Disclose.tv' },
  { userId: '1652541', username: 'Reuters', name: 'Reuters' },
  { userId: '51241574', username: 'AP', name: 'The Associated Press' },
  { userId: '20402945', username: 'CNBC', name: 'CNBC' },
  { userId: '91478624', username: 'Forbes', name: 'Forbes' },
  { userId: '3108351', username: 'WSJ', name: 'The Wall Street Journal' },
  { userId: '1333467482', username: 'CoinDesk', name: 'CoinDesk' },
  { userId: '2207129125', username: 'Cointelegraph', name: 'Cointelegraph' },
  { userId: '1297651178256257024', username: 'AutismCapital', name: 'Autism Capital' },
  { userId: '588569122', username: 'wallstreetbets', name: 'WallStreetBets' },
  // Degen News — not found (skipped)
  { userId: '2361601055', username: 'tier10k', name: 'Tier10K / db' },
  // elonmuskwire — not found (skipped)
  { userId: '11348282', username: 'NASA', name: 'NASA' },
  { userId: '21292523', username: 'NASASpaceflight', name: 'NASASpaceflight' },
];

// Tier 5 — Crypto Mega-Accounts
const TIER_5 = [
  { userId: '902926941413453824', username: 'cz_binance', name: 'CZ (Changpeng Zhao)' },
  { userId: '295218901', username: 'VitalikButerin', name: 'Vitalik Buterin' },
  { userId: '14379660', username: 'brian_armstrong', name: 'Brian Armstrong' },
  { userId: '902839045356744704', username: 'justinsuntron', name: 'Justin Sun' },
  { userId: '244647486', username: 'saylor', name: 'Michael Saylor' },
  { userId: '2361631088', username: 'CathieDWood', name: 'Cathie Wood' },
  { userId: '983993370048630785', username: 'CryptoHayes', name: 'Arthur Hayes' },
  { userId: '56562803', username: 'PeterSchiff', name: 'Peter Schiff' },
  { userId: '339061487', username: 'APompliano', name: 'Anthony Pompliano' },
  { userId: '2178012643', username: 'balajis', name: 'Balaji Srinivasan' },
  { userId: '1051852534518824960', username: 'inversebrah', name: 'InverseBrah' },
  { userId: '844304603336232960', username: 'MustStopMurad', name: 'Murad' },
  { userId: '973261472', username: 'blknoiz06', name: 'Ansem' },
  { userId: '2259434528', username: 'cobie', name: 'Cobie' },
  { userId: '944686196331966464', username: 'HsakaTrades', name: 'Hsaka' },
  { userId: '1484112393361891328', username: 'GCRClassic', name: 'GCR' },
  { userId: '1462727797135216641', username: 'lookonchain', name: 'Lookonchain' },
  { userId: '1499656309565657089', username: 'EmberCN', name: 'EmberCN' },
  { userId: '831767219071754240', username: 'DefiIgnas', name: 'Ignas' },
  { userId: '1138033434', username: 'Rewkang', name: 'Andrew Kang' },
];

// ── Derived sets ──

const ALL_TIERS = [...TIER_1, ...TIER_2, ...TIER_3, ...TIER_4, ...TIER_5];

// All monitored user IDs (bypass engagement thresholds)
const MONITORED_USER_IDS = new Set(ALL_TIERS.map(a => a.userId));

// All monitored usernames (for system-level WebSocket subscriptions)
const MONITORED_USERNAMES = ALL_TIERS.map(a => a.username.toLowerCase());

// Amplifier user IDs (their engagement BOOSTS confidence score)
// Tier 1 core: Elon, Trump, JD Vance, David Sacks, Vivek
const AMPLIFIER_USER_IDS_SET = new Set([
  '44196397',           // Elon Musk
  '25073877',           // Donald Trump
  '1542228578',         // JD Vance
  '1137701',            // David Sacks
  '1227799690579718144', // Vivek Ramaswamy
  '1279551125264445448', // Jared Isaacman
]);

module.exports = {
  TIER_1,
  TIER_2,
  TIER_3,
  TIER_4,
  TIER_5,
  ALL_TIERS,
  MONITORED_USER_IDS,
  MONITORED_USERNAMES,
  AMPLIFIER_USER_IDS_SET,
};
