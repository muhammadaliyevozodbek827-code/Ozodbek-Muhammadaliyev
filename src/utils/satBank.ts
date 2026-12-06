import type { RoadmapTopic, SatQuestion, SchoolEvent, ShopItem, VocabCard } from '../types';

export const ROADMAP_TOPICS: RoadmapTopic[] = [
  {
    id: 'rw-craft-vocab',
    domain: 'Reading & Writing',
    title: 'Words in Context',
    subtitle: 'Precise academic vocabulary and tone clues inside short passages',
    duration: '25 min',
    xpReward: 40,
    pointsReward: 20,
    keyTakeaways: [
      'Predict your own word before checking answer choices.',
      'Use contrast signals (however, although, paradoxically) to lock the meaning.',
      'Eliminate choices with the wrong register or secondary connotation.',
    ],
  },
  {
    id: 'rw-transitions',
    domain: 'Reading & Writing',
    title: 'Logical Transitions & Rhetorical Synthesis',
    subtitle: 'Connecting claims, evidence, and student notes smoothly',
    duration: '30 min',
    xpReward: 45,
    pointsReward: 25,
    keyTakeaways: [
      'Group transition choices into addition, contrast, cause/effect, and example.',
      'For student notes questions, match the exact goal stated in the prompt.',
    ],
  },
  {
    id: 'rw-boundaries',
    domain: 'Reading & Writing',
    title: 'Standard English Conventions: Boundaries',
    subtitle: 'Independent vs. dependent clauses, semicolons, colons, and dashes',
    duration: '35 min',
    xpReward: 50,
    pointsReward: 25,
    keyTakeaways: [
      'Never join two independent clauses with only a comma.',
      'A colon requires a complete independent clause before it.',
      'Paired commas or paired dashes set off non-essential modifiers.',
    ],
  },
  {
    id: 'math-linear',
    domain: 'Math',
    title: 'Linear Equations & Systems',
    subtitle: 'Slope, intercepts, parallel/perpendicular lines, and no-solution systems',
    duration: '30 min',
    xpReward: 45,
    pointsReward: 25,
    keyTakeaways: [
      'Equal slopes + different y-intercepts yield zero solutions.',
      'Use Desmos intersections for quick verification on multi-step systems.',
    ],
  },
  {
    id: 'math-quadratics',
    domain: 'Math',
    title: 'Quadratics & Discriminant',
    subtitle: 'Vertex form, sum/product of roots, and b^2 - 4ac conditions',
    duration: '40 min',
    xpReward: 55,
    pointsReward: 30,
    keyTakeaways: [
      'Sum of roots = -b/a and product of roots = c/a save algebra time.',
      'Discriminant > 0 gives 2 real solutions; = 0 gives 1; < 0 gives 0.',
    ],
  },
  {
    id: 'math-geometry',
    domain: 'Math',
    title: 'Circles, Triangles & Trigonometry',
    subtitle: 'Circle equations, similar triangles, and complementary angle identities',
    duration: '35 min',
    xpReward: 50,
    pointsReward: 25,
    keyTakeaways: [
      'Complete the square to read center (h, k) and radius r from circle equations.',
      'Remember sin(x) = cos(90 - x) for acute angles in right triangles.',
    ],
  },
];

export const SAT_QUESTIONS: SatQuestion[] = [
  {
    id: 'q1',
    section: 'Reading & Writing',
    domain: 'Craft and Structure',
    difficulty: 'Foundation',
    passage:
      'Although early acoustic recordings from the 1920s captured only a narrow band of frequencies, modern audio engineers have developed spectral restoration filters that _____ subtle harmonic overtones previously obscured by surface noise.',
    prompt: 'Which choice completes the text with the most logical and precise word or phrase?',
    options: ['recover', 'forfeit', 'constrain', 'fabricate'],
    correctIndex: 0,
    explanation:
      '"Recover" fits the context: restoration filters bring back subtle overtones that were previously hidden by noise.',
  },
  {
    id: 'q2',
    section: 'Reading & Writing',
    domain: 'Expression of Ideas',
    difficulty: 'Medium',
    passage:
      'Geothermal heat pumps require a higher upfront installation investment than conventional gas furnaces. _____, their operating expenses are substantially lower over a 15-year period because they transfer existing underground heat rather than burning fuel.',
    prompt: 'Which choice completes the text with the most logical transition?',
    options: ['Similarly,', 'Consequently,', 'Nevertheless,', 'Specifically,'],
    correctIndex: 2,
    explanation:
      'The first sentence describes a drawback (high upfront cost), while the second presents a positive contrast (lower long-term operating expenses), so "Nevertheless," is correct.',
  },
  {
    id: 'q3',
    section: 'Reading & Writing',
    domain: 'Standard English Conventions',
    difficulty: 'Medium',
    passage:
      'In 2019, marine biologist Asha de Vos documented a distinct population of pygmy blue whales in the northern Indian _____ unlike most blue whales, these individuals remain in tropical waters year-round instead of migrating to polar feeding grounds.',
    prompt: 'Which choice conforms to the conventions of Standard English?',
    options: ['Ocean,', 'Ocean;', 'Ocean', 'Ocean, that'],
    correctIndex: 1,
    explanation:
      'Two independent clauses are joined here, so a semicolon after "Ocean" properly separates them.',
  },
  {
    id: 'q4',
    section: 'Reading & Writing',
    domain: 'Information and Ideas',
    difficulty: 'Hard',
    passage:
      'Researchers measured stomatal density on fossilized ginkgo leaves from three geological epochs alongside carbon dioxide estimates. Leaves from warmer, high-CO2 periods consistently exhibited fewer stomata per square millimeter than leaves from cooler, low-CO2 periods.',
    prompt: 'Which conclusion is best supported by the researchers’ findings?',
    options: [
      'Ginkgo trees likely conserved water by developing fewer stomata when atmospheric CO2 was abundant.',
      'Higher atmospheric CO2 caused ginkgo trees to go extinct during warmer epochs.',
      'Stomatal density on ginkgo leaves remained constant across climate shifts.',
      'Cooler periods prevented ginkgo trees from absorbing carbon dioxide.',
    ],
    correctIndex: 0,
    explanation:
      'When CO2 is abundant, plants need fewer pores (stomata) to take in the same amount of CO2, explaining the inverse relationship observed.',
  },
  {
    id: 'q5',
    section: 'Reading & Writing',
    domain: 'Standard English Conventions',
    difficulty: 'Hard',
    passage:
      'Because each of the newly discovered exoplanets orbits its host star at a distance far closer than Mercury orbits the Sun, astronomers _____ rapid atmospheric evaporation on every planet in the system.',
    prompt: 'Which choice conforms to the conventions of Standard English?',
    options: ['anticipates', 'anticipate', 'has anticipated', 'was anticipating'],
    correctIndex: 1,
    explanation: 'The plural subject "astronomers" takes the plural verb "anticipate".',
  },
  {
    id: 'q6',
    section: 'Reading & Writing',
    domain: 'Information and Ideas',
    difficulty: 'Medium',
    passage:
      'While researching medieval trade routes, a student took these notes:\n• Caravanserais were roadside inns built roughly every 30 kilometers along the Silk Road.\n• They offered merchants free shelter, water, and guarded stables for one to three nights.\n• This spacing matched the daily travel distance of a loaded camel caravan.',
    prompt:
      'The student wants to explain why caravanserais were spaced 30 kilometers apart. Which choice most effectively uses relevant information from the notes?',
    options: [
      'Caravanserais offered free shelter and water to Silk Road merchants for up to three nights.',
      'Builders placed caravanserais roughly 30 kilometers apart to match the distance a loaded camel caravan could travel in a single day.',
      'Merchants along the Silk Road relied on guarded stables during overnight stops.',
      'Caravanserais were historic roadside inns along ancient trade routes.',
    ],
    correctIndex: 1,
    explanation:
      'Only choice B connects the 30-kilometer spacing directly to the daily travel distance of a loaded camel caravan.',
  },
  {
    id: 'q7',
    section: 'Math',
    domain: 'Algebra',
    difficulty: 'Foundation',
    prompt: 'If 4x - 7 = 2x + 9, what is the value of 3x - 2?',
    options: ['22', '24', '16', '8'],
    correctIndex: 0,
    explanation: 'Solving 4x - 7 = 2x + 9 gives 2x = 16, so x = 8. Then 3(8) - 2 = 22.',
    desmosExpr: 'y = 4x - 7\ny = 2x + 9',
  },
  {
    id: 'q8',
    section: 'Math',
    domain: 'Advanced Math',
    difficulty: 'Medium',
    prompt:
      'The quadratic equation x^2 - kx + 16 = 0 has exactly one real solution, where k > 0. What is the value of k?',
    options: ['4', '8', '16', '32'],
    correctIndex: 1,
    explanation:
      'For one real solution, the discriminant b^2 - 4ac equals 0: (-k)^2 - 4(1)(16) = 0 -> k^2 = 64. Since k > 0, k = 8.',
    desmosExpr: 'y = x^2 - k*x + 16',
  },
  {
    id: 'q9',
    section: 'Math',
    domain: 'Problem-Solving and Data Analysis',
    difficulty: 'Medium',
    prompt:
      'A study center’s enrollment increased by 25% from 2024 to 2025 and then decreased by 20% from 2025 to 2026. If enrollment in 2024 was 240 students, what was enrollment in 2026?',
    options: ['228', '240', '252', '264'],
    correctIndex: 1,
    explanation: '240 * 1.25 = 300 in 2025, and 300 * 0.80 = 240 in 2026.',
  },
  {
    id: 'q10',
    section: 'Math',
    domain: 'Geometry and Trigonometry',
    difficulty: 'Hard',
    prompt:
      'In a right triangle, angle A and angle B are complementary. If sin(A) = 5/13, what is the value of cos(B)?',
    options: ['12/13', '5/12', '5/13', '13/5'],
    correctIndex: 2,
    explanation: 'Because A + B = 90 degrees, cos(B) = sin(90 - B) = sin(A) = 5/13.',
  },
  {
    id: 'q11',
    section: 'Math',
    domain: 'Algebra',
    difficulty: 'Medium',
    prompt:
      'At what point (x, y) do the lines y = 2x + 1 and y = -x + 7 intersect in the xy-plane?',
    options: ['(2, 5)', '(3, 4)', '(1, 3)', '(4, 3)'],
    correctIndex: 0,
    explanation:
      'Setting 2x + 1 = -x + 7 gives 3x = 6 -> x = 2, and y = 2(2) + 1 = 5. In Desmos, graph both lines and click the intersection (2, 5).',
    desmosExpr: 'y = 2x + 1\ny = -x + 7',
  },
  {
    id: 'q12',
    section: 'Math',
    domain: 'Advanced Math',
    difficulty: 'Hard',
    prompt:
      'What is the minimum value of the function f(x) = 2x^2 - 8x + 11 for all real numbers x?',
    options: ['2', '3', '5', '11'],
    correctIndex: 1,
    explanation:
      'The vertex occurs at x = -b/(2a) = 8/4 = 2. f(2) = 2(4) - 8(2) + 11 = 3. In Desmos, click the lowest vertex point (2, 3).',
    desmosExpr: 'y = 2x^2 - 8x + 11',
  },
  {
    id: 'q13',
    section: 'Reading & Writing',
    domain: 'Craft and Structure',
    difficulty: 'Medium',
    passage:
      'While many architectural historians characterize the mid-century concrete library as austere and forbidding, curator Elena Vance argues that its sunlit central atrium actually fosters an _____ atmosphere where visitors linger and collaborate.',
    prompt: 'Which choice completes the text with the most logical and precise word or phrase?',
    options: ['inviting', 'adversarial', 'inconspicuous', 'obsolete'],
    correctIndex: 0,
    explanation:
      'The contrast word "actually" shifts from "austere and forbidding" to a welcoming space where visitors linger and collaborate, so "inviting" is correct.',
  },
  {
    id: 'q14',
    section: 'Reading & Writing',
    domain: 'Expression of Ideas',
    difficulty: 'Hard',
    passage:
      'Economists studying urban bike-share networks found that expanding docking stations into residential neighborhoods increased morning commuter trips by 34%. _____, stations installed exclusively near tourist landmarks saw ridership drop sharply on rainy weekdays.',
    prompt: 'Which choice completes the text with the most logical transition?',
    options: ['In contrast,', 'Therefore,', 'Additionally,', 'For example,'],
    correctIndex: 0,
    explanation:
      'Residential stations grew commuter trips (+34%), whereas tourist-landmark stations saw sharp drops—a clear contrast.',
  },
  {
    id: 'q15',
    section: 'Reading & Writing',
    domain: 'Standard English Conventions',
    difficulty: 'Foundation',
    passage:
      'Designed by architect Zaha Hadid, the cultural center features sweeping curved _____ allow natural daylight to reach every exhibition gallery without harsh glare.',
    prompt: 'Which choice conforms to the conventions of Standard English?',
    options: ['panels that', 'panels, that', 'panels; which', 'panels what'],
    correctIndex: 0,
    explanation:
      'No punctuation separates the noun "panels" from the restrictive relative clause "that allow natural daylight...".',
  },
  {
    id: 'q16',
    section: 'Reading & Writing',
    domain: 'Information and Ideas',
    difficulty: 'Hard',
    passage:
      'Text 1: Astronomer K. Patel proposes that icy moons around gas giants harbor subsurface oceans heated mainly by tidal flexing from elliptical orbits.\nText 2: Planetary geologist M. Sato agrees that tidal flexing generates substantial warmth, yet notes that radioactive decay in rocky cores likely supplies up to 40% of the total thermal budget on larger moons.',
    prompt:
      'Based on the texts, how would Sato (Text 2) most likely respond to Patel’s proposal (Text 1)?',
    options: [
      'By acknowledging tidal flexing as important while emphasizing an additional internal heat source for larger moons.',
      'By rejecting tidal flexing entirely in favor of solar radiation.',
      'By arguing that icy moons contain no liquid water beneath their crusts.',
      'By claiming smaller moons experience more radioactive decay than rocky cores.',
    ],
    correctIndex: 0,
    explanation:
      'Sato agrees tidal flexing is important ("generates substantial warmth") while adding radioactive core decay as another major contributor.',
  },
  {
    id: 'q17',
    section: 'Math',
    domain: 'Algebra',
    difficulty: 'Foundation',
    prompt:
      'A tutor charges an initial consultation fee of $25 plus $35 per hour of instruction. Which equation represents the total cost C, in dollars, for h hours of instruction?',
    options: ['C = 25h + 35', 'C = 35h + 25', 'C = 60h', 'C = 35h - 25'],
    correctIndex: 1,
    explanation:
      'The hourly rate ($35) multiplies h and the one-time fee ($25) is added as the y-intercept: C = 35h + 25.',
    desmosExpr: 'y = 35x + 25',
  },
  {
    id: 'q18',
    section: 'Math',
    domain: 'Algebra',
    difficulty: 'Hard',
    prompt:
      'In the system of equations 3x - 2y = 10 and kx - 6y = 30, the system has infinitely many solutions. What is the value of k?',
    options: ['6', '9', '12', '3'],
    correctIndex: 1,
    explanation:
      'Multiplying the first equation 3x - 2y = 10 by 3 gives 9x - 6y = 30. Matching coefficients yields k = 9.',
    desmosExpr: '3x - 2y = 10\n9x - 6y = 30',
  },
  {
    id: 'q19',
    section: 'Math',
    domain: 'Geometry and Trigonometry',
    difficulty: 'Medium',
    prompt:
      'A circle in the xy-plane has the equation (x - 3)^2 + (y + 4)^2 = 25. What are the coordinates of the center and the radius of the circle?',
    options: [
      'Center (-3, 4), radius 5',
      'Center (3, -4), radius 5',
      'Center (3, -4), radius 25',
      'Center (-3, -4), radius 5',
    ],
    correctIndex: 1,
    explanation:
      'Standard form (x - h)^2 + (y - k)^2 = r^2 gives center (3, -4) and radius sqrt(25) = 5.',
    desmosExpr: '(x - 3)^2 + (y + 4)^2 = 25',
  },
  {
    id: 'q20',
    section: 'Math',
    domain: 'Problem-Solving and Data Analysis',
    difficulty: 'Hard',
    prompt:
      'The exponential function P(t) = 500(1.08)^t models the number of active users on a study platform t months after launch. By what percentage does the number of users increase each month?',
    options: ['0.08%', '1.08%', '8%', '108%'],
    correctIndex: 2,
    explanation:
      'In y = a(1 + r)^t, the growth factor is 1.08 = 1 + 0.08, representing an 8% monthly increase.',
    desmosExpr: 'y = 500 * 1.08^x',
  },
];

export const VOCAB_CARDS: VocabCard[] = [
  {
    id: 'v1',
    word: 'Corroborate',
    pos: 'verb',
    definition: 'To confirm or give support to a statement, theory, or finding with new evidence.',
    example: 'Ice-core samples corroborate the hypothesis that volcanic aerosols cooled the hemisphere.',
    synonyms: ['substantiate', 'verify', 'validate'],
  },
  {
    id: 'v2',
    word: 'Ephemeral',
    pos: 'adjective',
    definition: 'Lasting for only a very short period of time.',
    example: 'Desert wildflowers are ephemeral, blooming for just a few days after seasonal rain.',
    synonyms: ['fleeting', 'transient', 'brief'],
  },
  {
    id: 'v3',
    word: 'Ambiguous',
    pos: 'adjective',
    definition: 'Open to more than one interpretation; lacking one clear meaning.',
    example: 'The treaty’s ambiguous phrasing led both nations to interpret the border rules differently.',
    synonyms: ['equivocal', 'unclear', 'vague'],
  },
  {
    id: 'v4',
    word: 'Mitigate',
    pos: 'verb',
    definition: 'To make something less severe, harmful, or painful.',
    example: 'Coastal wetlands help mitigate storm surges before they reach urban neighborhoods.',
    synonyms: ['alleviate', 'lessen', 'moderate'],
  },
  {
    id: 'v5',
    word: 'Disparate',
    pos: 'adjective',
    definition: 'Essentially different in kind; not allowing easy comparison.',
    example: 'The museum curated disparate artifacts ranging from bronze tools to digital prints.',
    synonyms: ['divergent', 'distinct', 'contrasting'],
  },
  {
    id: 'v6',
    word: 'Ubiquitous',
    pos: 'adjective',
    definition: 'Present, appearing, or found everywhere.',
    example: 'Smartphones have become ubiquitous tools for both navigation and classroom polling.',
    synonyms: ['omnipresent', 'pervasive', 'widespread'],
  },
  {
    id: 'v7',
    word: 'Preclude',
    pos: 'verb',
    definition: 'To prevent something from happening or make it impossible.',
    example: 'Strict safety standards preclude the use of untested materials in bridge cables.',
    synonyms: ['prevent', 'rule out', 'prohibit'],
  },
  {
    id: 'v8',
    word: 'Tenacious',
    pos: 'adjective',
    definition: 'Tending to keep a firm hold; persistent and determined.',
    example: 'Her tenacious review of error logs pushed her SAT Math score past 780.',
    synonyms: ['persistent', 'resolute', 'steadfast'],
  },
];

export const LEADERBOARD_PEERS = [
  { id: 'peer-1', name: 'Madina Akbarova', group: 'SAT Alpha', xp: 740, points: 320, target: 1540, goldBadge: true },
  { id: 'peer-2', name: 'Sardor Karimov', group: 'SAT Alpha', xp: 650, points: 270, target: 1500, goldBadge: false },
  { id: 'peer-3', name: 'Jasmina Tursunova', group: 'SAT Beta', xp: 520, points: 210, target: 1460, goldBadge: false },
  { id: 'peer-4', name: 'Bobur Rahimov', group: 'SAT Beta', xp: 410, points: 175, target: 1420, goldBadge: false },
];

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 's1',
    name: 'Desmos Speed Guide Pack',
    description: '15 high-yield Desmos graphing shortcuts for Digital SAT Module 2 Math.',
    category: 'Study Pack',
    cost: 40,
  },
  {
    id: 's2',
    name: 'Extra Proctored Mock Seat',
    description: 'Reserve a weekend bonus Bluebook mock test slot with score review.',
    category: 'Mock Access',
    cost: 75,
  },
  {
    id: 's3',
    name: '150 Hard Grammar Drills PDF',
    description: 'Targeted punctuation, verb tense, and modifier practice set.',
    category: 'Study Pack',
    cost: 60,
  },
  {
    id: 's4',
    name: 'Gold Peak Scholar Badge',
    description: 'Display a gold scholar badge next to your name on practice leaderboards.',
    category: 'Profile',
    cost: 100,
  },
];

export const SCHOOL_EVENTS: SchoolEvent[] = [
  {
    id: 'ev-1',
    title: 'Full-Length Digital SAT Mock Exam',
    dateLabel: '4th Saturday',
    time: '10:00',
    location: 'Main Hall · Room 101',
    category: 'Mock Exam',
  },
  {
    id: 'ev-2',
    title: 'Desmos & Algebra Speed Workshop',
    dateLabel: 'Next Wednesday',
    time: '16:30',
    location: 'Room 204',
    category: 'Workshop',
  },
  {
    id: 'ev-3',
    title: 'Monthly Diagnostic Midterm',
    dateLabel: 'Last Sunday',
    time: '11:00',
    location: 'Apex Center Main Hall',
    category: 'Midterm',
  },
];
