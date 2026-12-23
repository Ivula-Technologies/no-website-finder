/** Lists that decide what counts as a small business without a website. */

export const STATES: Record<string, string> = {
  "AL": "Alabama",
  "AK": "Alaska",
  "AZ": "Arizona",
  "AR": "Arkansas",
  "CA": "California",
  "CO": "Colorado",
  "CT": "Connecticut",
  "DE": "Delaware",
  "DC": "District of Columbia",
  "FL": "Florida",
  "GA": "Georgia",
  "HI": "Hawaii",
  "ID": "Idaho",
  "IL": "Illinois",
  "IN": "Indiana",
  "IA": "Iowa",
  "KS": "Kansas",
  "KY": "Kentucky",
  "LA": "Louisiana",
  "ME": "Maine",
  "MD": "Maryland",
  "MA": "Massachusetts",
  "MI": "Michigan",
  "MN": "Minnesota",
  "MS": "Mississippi",
  "MO": "Missouri",
  "MT": "Montana",
  "NE": "Nebraska",
  "NV": "Nevada",
  "NH": "New Hampshire",
  "NJ": "New Jersey",
  "NM": "New Mexico",
  "NY": "New York",
  "NC": "North Carolina",
  "ND": "North Dakota",
  "OH": "Ohio",
  "OK": "Oklahoma",
  "OR": "Oregon",
  "PA": "Pennsylvania",
  "RI": "Rhode Island",
  "SC": "South Carolina",
  "SD": "South Dakota",
  "TN": "Tennessee",
  "TX": "Texas",
  "UT": "Utah",
  "VT": "Vermont",
  "VA": "Virginia",
  "WA": "Washington",
  "WV": "West Virginia",
  "WI": "Wisconsin",
  "WY": "Wyoming"
};

/** Label -> Overture category names. A place matches if any level of its category is listed. */
export const BUSINESS_TYPES: Record<string, string[]> = {
  "Restaurants, bars & cafes": ["food_and_drink"],
  "Home services & contractors": ["building_or_construction_service", "home_service"],
  "Auto repair & dealers": ["vehicle_dealer", "vehicle_service"],
  "Hair, nails, spas & beauty": ["personal_or_beauty_service", "wellness_service"],
  "Shops & stores": ["shopping"],
  "Health & dental practices": ["health_care"],
  "Legal, accounting & insurance": ["financial_service", "legal_service"],
  "Real estate": ["real_estate_service"],
  "Pet services": ["animal_or_pet_service"],
  "Gyms & fitness": ["sport_or_fitness_facility", "sport_or_recreation_club"],
  "Child care & tutoring": ["child_care_and_day_care", "tutoring_service"],
  "Events & parties": ["event_or_party_service", "event_venue"],
  "Farms & agriculture": ["agricultural_service"],
  "Lodging": ["lodging"],
};

/** Categories that are not small businesses. */
export const EXCLUDED = [
  "airport", "atm", "bank_or_credit_union", "campus_building", "college_university",
  "community_and_government", "emergency_or_urgent_care_facility", "ev_charging_station",
  "geographic_entities", "historic_site", "hospital", "library", "memorial_site", "park", "parking",
  "place_of_worship", "rail_facility_or_service", "recreational_trail_or_path", "religious_organization",
  "school", "skate_park", "sport_court", "sport_field", "sport_league", "stadium_arena",
];

/** A link to one of these is a profile page, not the business's own website. */
export const PROFILE_HOSTS = [
  "beacons.ai", "business.site", "facebook.com", "fb.com", "fb.me", "foursquare.com", "g.page", "goo.gl",
  "instagram.com", "linkedin.com", "linktr.ee", "mapquest.com", "maps.google.com", "nextdoor.com",
  "pinterest.com", "tiktok.com", "tripadvisor.com", "twitter.com", "wa.me", "x.com", "yellowpages.com",
  "yelp.com", "youtube.com",
];

/** Email providers. Any other email domain suggests the business has a site. */
export const PERSONAL_EMAIL = [
  "aim.com", "ameritech.net", "aol.com", "att.net", "bellsouth.net", "cableone.net", "centurylink.net",
  "centurytel.net", "cfl.rr.com", "charter.net", "comcast.net", "cox.net", "earthlink.net",
  "embarqmail.com", "epbfi.com", "frontier.com", "frontiernet.net", "gmail.com", "gmx.com",
  "googlemail.com", "hawaii.rr.com", "hotmail.com", "hughes.net", "icloud.com", "juno.com", "live.com",
  "mac.com", "mail.com", "mchsi.com", "me.com", "msn.com", "netzero.com", "netzero.net", "optimum.net",
  "optonline.net", "outlook.com", "pacbell.net", "proton.me", "protonmail.com", "ptd.net", "q.com",
  "rcn.com", "roadrunner.com", "rocketmail.com", "rr.com", "sbcglobal.net", "spectrum.net",
  "suddenlink.net", "swbell.net", "tampabay.rr.com", "tds.net", "twc.com", "verizon.net", "windstream.net",
  "wowway.com", "yahoo.com", "ymail.com", "zoho.com",
];

/** Names that start like this are chains. */
export const CHAINS = [
  "mcdonalds", "starbucks", "subway", "burgerking", "wendys", "tacobell", "pizzahut", "dominos",
  "papajohns", "kfc", "chickfila", "dunkin", "sonicdrivein", "arbys", "popeyes", "littlecaesars", "walmart",
  "target", "walgreens", "cvs", "riteaid", "dollargeneral", "dollartree", "familydollar", "homedepot",
  "lowes", "autozone", "oreillyauto", "advanceauto", "napaauto", "uhaul", "uspostoffice", "fedex",
  "theupsstore", "upsaccesspoint", "hertz", "enterpriserent", "budgetcarrental", "avis", "alamorent",
  "statefarm", "allstate", "edwardjones", "ameriprise", "hrblock", "jacksonhewitt", "libertytax",
  "westernunion", "moneygram", "redbox", "coinstar", "libertyx", "bluerhino", "blinkcharging", "shell",
  "exxon", "chevron", "circlek", "speedway", "7eleven", "greatclips", "supercuts", "sportclips",
  "jiffylube", "valvoline", "goodyear", "firestone", "gamestop", "tmobile", "verizon", "attstore",
  "metrobyt", "boostmobile", "cricketwireless", "farmersinsurance", "erieinsurance", "kellerwilliams",
  "remax", "century21", "coldwellbanker", "regus", "labcorp", "questdiagnostics", "snapontools", "mactools",
  "matcotools", "primerica",
];
