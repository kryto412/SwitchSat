export interface SeedQuestionInput {
  section: "RW" | "MATH";
  domain: string;
  skill: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  questionType: "MCQ" | "SPR";
  passageText?: string | null;
  imageUrl?: string | null;
  promptText: string;
  options?: { label: "A" | "B" | "C" | "D"; text: string }[];
  correctAnswer: string;
  explanation: string;
}

export const RW_M1_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Words in Context",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "In the early twentieth century, marine biologist Rachel Carson rejected the prevailing view that the ocean floor was a barren, unchanging expanse. Through meticulous synthesis of deep-sea acoustic surveys, she demonstrated that submarine landscapes were instead remarkably _______, characterized by towering ridges, deep trenches, and shifting sediment.",
    promptText:
      "Which choice completes the text with the most logical and precise word or phrase?",
    options: [
      { label: "A", text: "uniform" },
      { label: "B", text: "dynamic" },
      { label: "C", text: "superficial" },
      { label: "D", text: "imperceptible" },
    ],
    correctAnswer: "B",
    explanation:
      'The passage contrasts the older view of an "unchanging expanse" with Carson\'s finding of "towering ridges, deep trenches, and shifting sediment." "Dynamic" (characterized by constant change or activity) best captures this contrast.',
  },
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Words in Context",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Although the novelist's early short stories were praised for their spare, understated prose, her latest historical epic adopts a far more _______ style, layering ornate descriptions and sprawling subplots across six hundred pages.",
    promptText:
      "Which choice completes the text with the most logical and precise word or phrase?",
    options: [
      { label: "A", text: "austere" },
      { label: "B", text: "terse" },
      { label: "C", text: "ornamental" },
      { label: "D", text: "ambiguous" },
    ],
    correctAnswer: "C",
    explanation:
      '"Although" signals a contrast with "spare, understated prose." "Ornamental" aligns directly with "layering ornate descriptions and sprawling subplots."',
  },
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Text Structure and Purpose",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "For decades, urban planners assumed that widening highways would permanently alleviate traffic congestion. However, empirical studies across dozens of metropolitan areas have consistently revealed a phenomenon known as induced demand: expanding road capacity lowers the immediate time cost of driving, which encourages more commuters to take solo car trips until congestion returns to its previous level.",
    promptText: "Which choice best states the main purpose of the text?",
    options: [
      { label: "A", text: "To propose a new public transit funding model for metropolitan areas" },
      { label: "B", text: "To explain why a common strategy for reducing traffic fails to achieve lasting results" },
      { label: "C", text: "To argue that solo car commuters are solely responsible for highway wear" },
      { label: "D", text: "To compare traffic patterns in rural and urban regions" },
    ],
    correctAnswer: "B",
    explanation:
      "The text introduces the traditional assumption that widening highways reduces traffic and then explains the mechanism (induced demand) by which that strategy fails long-term.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Central Ideas and Details",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Honeybees communicate the distance and direction of nectar sources through a series of rhythmic movements called the waggle dance. When a forager bee returns to the hive, the angle of its waggle run relative to gravity indicates the direction of the flowers relative to the sun, while the duration of the waggle phase correlates with the distance to the patch.",
    promptText:
      "According to the text, what does the duration of a forager bee's waggle phase indicate?",
    options: [
      { label: "A", text: "The species of flower producing the nectar" },
      { label: "B", text: "The number of other bees currently at the patch" },
      { label: "C", text: "How far the nectar source is from the hive" },
      { label: "D", text: "The angle of the sun above the horizon" },
    ],
    correctAnswer: "C",
    explanation:
      'The text explicitly states that "the duration of the waggle phase correlates with the distance to the patch."',
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence (Textual)",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Archaeologist Dr. Maya Lin has hypothesized that the ancient port city of Berenike relied heavily on seasonal monsoon winds to sustain trade with South Asia rather than maintaining year-round coastal voyages.",
    promptText:
      "Which finding from excavations at Berenike, if true, would most directly support Dr. Lin's hypothesis?",
    options: [
      { label: "A", text: "Shipyard timber remnants at Berenike date to the first century CE." },
      { label: "B", text: "Merchant ledgers record intense harbor activity exclusively during months when southwest monsoons blew toward India, followed by months of idle docks." },
      { label: "C", text: "Pottery shards discovered in Berenike's residential quarter match styles from the Nile Delta." },
      { label: "D", text: "Several stone anchors found offshore were carved from local limestone." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B provides direct evidence that trade activity occurred specifically during seasonal monsoon windows rather than continuously year-round.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Inferences",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "In a controlled greenhouse experiment, botanists exposed two groups of tomato plants to identical drought conditions. Group A had previously been colonized by arbuscular mycorrhizal fungi, whereas Group B had not. Both groups showed reduced leaf water potential during the drought, yet Group A recovered stomatal conductance within 24 hours of rewatering, while Group B required 96 hours and exhibited permanent leaf wilting in 30% of specimens. Consequently, the researchers concluded that _______",
    promptText: "Which choice most logically completes the text?",
    options: [
      { label: "A", text: "mycorrhizal fungi completely prevent water loss in tomato leaves during drought." },
      { label: "B", text: "fungal colonization enhances physiological recovery after water stress rather than eliminating initial stress." },
      { label: "C", text: "tomato plants cannot survive any period of drought without fungal symbionts." },
      { label: "D", text: "rewatering immediately reverses all cellular damage regardless of fungal presence." },
    ],
    correctAnswer: "B",
    explanation:
      "Both groups experienced initial water-potential reduction, so fungi did not prevent initial stress (eliminating A). However, Group A recovered much faster after rewatering, supporting B.",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "In 1969, computer scientist Margaret Hamilton led the team that wrote the onboard flight software for the Apollo 11 lunar _______ the priority-display system she designed prevented the lander's computer from overloading during descent.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "module, the" },
      { label: "B", text: "module the" },
      { label: "C", text: "module; the" },
      { label: "D", text: "module, and, the" },
    ],
    correctAnswer: "C",
    explanation:
      "Two independent clauses are joined here. A semicolon (Choice C) properly separates two independent clauses without creating a comma splice (A) or run-on (B).",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Form, Structure, and Sense",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Each of the newly cataloged exoplanets in the Kepler-90 system _______ a distinct orbital resonance that astronomers use to model planetary migration.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "exhibit" },
      { label: "B", text: "exhibits" },
      { label: "C", text: "have exhibited" },
      { label: "D", text: "are exhibiting" },
    ],
    correctAnswer: "B",
    explanation:
      'The singular pronoun "Each" is the grammatical subject of the sentence, requiring the singular present-tense verb "exhibits."',
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Transitions",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Geothermal energy plants can generate electricity continuously regardless of weather conditions. _______, solar and wind installations depend on sunlight and wind speeds that fluctuate throughout the day.",
    promptText:
      "Which choice completes the text with the most logical transition?",
    options: [
      { label: "A", text: "Similarly" },
      { label: "B", text: "By contrast" },
      { label: "C", text: "Therefore" },
      { label: "D", text: "For instance" },
    ],
    correctAnswer: "B",
    explanation:
      "The first sentence describes continuous generation; the second describes fluctuating output. 'By contrast' correctly signals this opposition.",
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Rhetorical Synthesis",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "While researching the history of timekeeping, a student has taken the following notes:\n- In 1656, Christiaan Huygens invented the pendulum clock, reducing daily timekeeping error from roughly 15 minutes to 15 seconds.\n- Pendulum clocks were accurate on land but failed on ships because ocean swells disrupted the pendulum's swing.\n- In the 1760s, John Harrison solved this problem with the H4 marine chronometer, which used a temperature-compensated balance wheel.",
    promptText:
      "The student wants to emphasize why Huygens's invention was insufficient for maritime navigation. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
    options: [
      { label: "A", text: "Christiaan Huygens invented the pendulum clock in 1656, and John Harrison later created the H4 marine chronometer." },
      { label: "B", text: "Although Huygens's 1656 pendulum clock dramatically improved accuracy on land, ocean swells disrupted its pendulum swing, making it unreliable on ships." },
      { label: "C", text: "John Harrison's H4 marine chronometer used a temperature-compensated balance wheel in the 1760s." },
      { label: "D", text: "Huygens's pendulum clock reduced daily timekeeping error from 15 minutes to just 15 seconds." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B directly explains both the achievement of Huygens's clock and the specific reason (ocean swells disrupting the pendulum) it failed at sea.",
  },
];

export const RW_M2_EASY_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Words in Context",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Because the museum's new curator wanted the exhibit to be accessible to first-time visitors, she replaced technical jargon on the wall placards with _______ explanations.",
    promptText:
      "Which choice completes the text with the most logical and precise word or phrase?",
    options: [
      { label: "A", text: "obscure" },
      { label: "B", text: "straightforward" },
      { label: "C", text: "elaborate" },
      { label: "D", text: "redundant" },
    ],
    correctAnswer: "B",
    explanation:
      'To make the exhibit accessible and replace technical jargon, "straightforward" explanations are needed.',
  },
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Text Structure and Purpose",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "When planting a native wildflower meadow, gardeners should first clear invasive grasses before sowing seeds in late autumn. Cold winter temperatures naturally break the dormancy of many native seeds, ensuring strong germination in spring.",
    promptText: "Which choice best states the main purpose of the text?",
    options: [
      { label: "A", text: "To describe the best steps and timing for establishing a native wildflower meadow" },
      { label: "B", text: "To warn gardeners against planting any flowers during winter" },
      { label: "C", text: "To compare the root depth of invasive grasses and wildflowers" },
      { label: "D", text: "To explain how pollinators locate wildflower meadows" },
    ],
    correctAnswer: "A",
    explanation:
      "The passage gives practical instructions on clearing invasive grasses and sowing in late autumn for spring germination.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Central Ideas and Details",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Sea otters play a critical role in maintaining kelp forests along the Pacific coast. By preying on sea urchins that would otherwise overgraze kelp holdfasts, otters help preserve underwater habitats for hundreds of marine species.",
    promptText: "According to the text, how do sea otters protect kelp forests?",
    options: [
      { label: "A", text: "By anchoring kelp holdfasts to rocky seafloors" },
      { label: "B", text: "By eating sea urchins that feed on kelp" },
      { label: "C", text: "By migrating away from coastal reefs during summer" },
      { label: "D", text: "By filtering pollutants out of coastal water" },
    ],
    correctAnswer: "B",
    explanation:
      'The text states that otters protect kelp forests "by preying on sea urchins that would otherwise overgraze kelp holdfasts."',
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence (Quantitative)",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "A municipal library tracked digital e-book checkouts versus print book checkouts over four quarters:\n- Q1: 12,400 print | 6,200 e-book\n- Q2: 11,900 print | 7,100 e-book\n- Q3: 11,500 print | 8,400 e-book\n- Q4: 11,200 print | 9,800 e-book\nLibrary director Priya Nair noted that while print checkouts declined modestly, digital checkouts grew steadily each quarter.",
    promptText:
      "Which statement accurately summarizes the data in the table?",
    options: [
      { label: "A", text: "E-book checkouts exceeded print checkouts in Q4." },
      { label: "B", text: "Print checkouts increased every quarter from Q1 to Q4." },
      { label: "C", text: "E-book checkouts rose from 6,200 in Q1 to 9,800 in Q4, while print checkouts remained higher than e-book checkouts in all four quarters." },
      { label: "D", text: "Total combined checkouts decreased every quarter." },
    ],
    correctAnswer: "C",
    explanation:
      "E-book checkouts rose from 6,200 to 9,800, and even in Q4 print (11,200) remained higher than e-book (9,800).",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Every summer, thousands of monarch butterflies migrate northward across North _______ they rely on milkweed plants along the route for food and shelter.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "America," },
      { label: "B", text: "America;" },
      { label: "C", text: "America" },
      { label: "D", text: "America, and," },
    ],
    correctAnswer: "B",
    explanation:
      "Two independent clauses must be separated by a semicolon (or period, or comma + coordinating conjunction).",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Form, Structure, and Sense",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Before the concert began, the violinist carefully tuned _______ instrument to match the oboe's pitch.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "their" },
      { label: "B", text: "its" },
      { label: "C", text: "our" },
      { label: "D", text: "there" },
    ],
    correctAnswer: "A",
    explanation:
      '"Their" is the standard gender-neutral singular possessive pronoun referring back to "the violinist." ("There" is an adverb of place, "its" refers to objects.)',
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Known for her vivid portraits of everyday life, _______ painted over two hundred canvases during her career in Harlem.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "artist Lois Mailou Jones" },
      { label: "B", text: "it was artist Lois Mailou Jones who" },
      { label: "C", text: "there were paintings by Lois Mailou Jones that" },
      { label: "D", text: "Lois Mailou Jones's studio" },
    ],
    correctAnswer: "A",
    explanation:
      'The introductory modifier "Known for her vivid portraits of everyday life" must directly precede the person it describes ("artist Lois Mailou Jones").',
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Transitions",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "The city installed dedicated bike lanes along Main Street last spring. _______, bicycle commuter traffic increased by 35 percent within six months.",
    promptText:
      "Which choice completes the text with the most logical transition?",
    options: [
      { label: "A", text: "Nevertheless" },
      { label: "B", text: "As a result" },
      { label: "C", text: "Otherwise" },
      { label: "D", text: "In contrast" },
    ],
    correctAnswer: "B",
    explanation:
      "The second sentence describes a direct consequence of installing bike lanes, so 'As a result' is the logical transition.",
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Rhetorical Synthesis",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "A student is writing a report on the Glass Frog:\n- Glass frogs live in Central and South American rainforests.\n- Their translucent skin allows observers to see their internal organs, including their beating hearts.\n- Scientists believe this transparency helps camouflage the frogs from predators.",
    promptText:
      "Which choice best introduces the glass frog's unusual physical trait and its likely purpose?",
    options: [
      { label: "A", text: "Glass frogs live in Central and South American rainforests." },
      { label: "B", text: "Found in Central and South America, glass frogs have translucent skin that reveals their internal organs and likely helps hide them from predators." },
      { label: "C", text: "Many rainforest amphibians live in South America." },
      { label: "D", text: "Observers can see a glass frog's heart without any special equipment." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B combines the unusual physical trait (translucent skin) and its likely purpose (camouflage from predators).",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Inferences",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Researchers found that employees who took a 15-minute walk in a city park during lunch reported lower afternoon stress than colleagues who spent the same 15 minutes scrolling news feeds at their desks. However, employees who walked along a noisy, congested highway showed no stress reduction compared with the desk group. This suggests that _______",
    promptText: "Which choice most logically completes the text?",
    options: [
      { label: "A", text: "walking alone is insufficient to reduce stress without access to a natural environment." },
      { label: "B", text: "scrolling news feeds is the healthiest way to spend a lunch break." },
      { label: "C", text: "highway noise only affects employees who work outdoors." },
      { label: "D", text: "lunch breaks should be eliminated to maximize productivity." },
    ],
    correctAnswer: "A",
    explanation:
      "Walking in a park reduced stress, whereas walking along a noisy highway did not, indicating that the natural environment—not just walking itself—drives the stress reduction.",
  },
];

export const RW_M2_HARD_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Words in Context",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "Literary critics often treat nineteenth-century epistolary novels as quaint artifacts of polite society, yet a closer reading of Anne Brontë's *The Tenant of Wildfell Hall* reveals a decidedly _______ critique of Victorian marriage laws, one that refused to soften its indictment for contemporary sensibilities.",
    promptText:
      "Which choice completes the text with the most logical and precise word or phrase?",
    options: [
      { label: "A", text: "uncompromising" },
      { label: "B", text: "deferential" },
      { label: "C", text: "perfunctory" },
      { label: "D", text: "evasive" },
    ],
    correctAnswer: "A",
    explanation:
      '"Refused to soften its indictment" directly supports "uncompromising," contrasting with the dismissive view of such novels as "quaint artifacts of polite society."',
  },
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Cross-Text Connections",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "**Text 1**\nEconomist Arjun Mehta contends that remote work permanently fractures workplace mentorship because spontaneous hallway conversations cannot be replicated on video calls.\n\n**Text 2**\nSociologist Claire Dubois studied 40 software firms over three years and found that while informal hallway exchanges declined in remote teams, structured digital pair-programming and asynchronous code reviews increased junior engineers' feedback frequency by 28%.",
    promptText:
      "Based on the texts, how would Claire Dubois (Text 2) most likely respond to Arjun Mehta's claim (Text 1)?",
    options: [
      { label: "A", text: "She would agree that remote teams cannot mentor junior employees effectively." },
      { label: "B", text: "She would argue that deliberate digital practices can compensate for—and even surpass—the loss of informal in-person interactions." },
      { label: "C", text: "She would claim that hallway conversations never contributed to mentorship in any industry." },
      { label: "D", text: "She would recommend banning video calls in favor of written memos." },
    ],
    correctAnswer: "B",
    explanation:
      "Dubois's study shows that while informal hallway exchanges declined, structured digital practices actually increased feedback frequency, directly countering Mehta's claim that mentorship is permanently fractured.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence (Textual)",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "A team of paleoclimatologists hypothesized that the abrupt cooling event 12,900 years ago (the Younger Dryas) was triggered not by an asteroid impact, as some had proposed, but by a massive influx of glacial meltwater from Lake Agassiz that disrupted North Atlantic ocean circulation.",
    promptText:
      "Which finding, if true, would most directly weaken the asteroid-impact hypothesis while supporting the meltwater hypothesis?",
    options: [
      { label: "A", text: "Sediment cores from 12,900 years ago show a sharp drop in North Atlantic salinity coinciding with a newly mapped Lake Agassiz spillway, alongside an absence of extraterrestrial iridium spikes." },
      { label: "B", text: "Several North American mammal species became extinct around 12,000 years ago." },
      { label: "C", text: "Glacial ice sheets in Scandinavia retreated slightly faster than those in Canada." },
      { label: "D", text: "Modern ocean currents carry warm water northward from the equator." },
    ],
    correctAnswer: "A",
    explanation:
      "A drop in salinity + spillway evidence supports the meltwater hypothesis, while the absence of iridium spikes weakens the asteroid-impact hypothesis.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Inferences",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "In medieval Japan, Noh theater masks were carved from cypress wood with neutral expressions. Yet skilled actors could convey sorrow simply by tilting the mask slightly downward (" +
      '"kumorasu"' +
      ") and joy by tilting it upward (" +
      '"terasu"' +
      "), altering how stage lighting cast shadows across the carved cheekbones and brow. Paradoxically, then, the mask's emotional range depended on _______",
    promptText: "Which choice most logically completes the text?",
    options: [
      { label: "A", text: "the actor's ability to repaint the mask between scenes." },
      { label: "B", text: "its initial lack of fixed expression, which allowed angle and light to generate shifting emotions." },
      { label: "C", text: "audience members sitting close enough to hear whispered dialogue." },
      { label: "D", text: "the replacement of wooden masks with painted silk veils." },
    ],
    correctAnswer: "B",
    explanation:
      "The paradox is that a mask with a neutral (fixed, unemotional) expression achieves wide emotional range precisely because neutrality allows light and angle to transform it.",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "The James Webb Space Telescope's primary mirror consists of eighteen hexagonal gold-coated beryllium _______ together, they form a 6.5-meter collecting surface capable of detecting faint infrared light from the earliest galaxies.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "segments; fitted" },
      { label: "B", text: "segments, fitted" },
      { label: "C", text: "segments fitted" },
      { label: "D", text: "segments: fitted" },
    ],
    correctAnswer: "A",
    explanation:
      'Wait: "fitted together" is a participial modifier introducing the second independent clause ("they form a 6.5-meter collecting surface..."). Therefore, a semicolon (A) or colon/period is needed before "fitted together, they form..." to separate the two independent clauses!',
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Form, Structure, and Sense",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Neither the lead architect nor the structural engineers _______ willing to sign off on the bridge blueprint until wind-tunnel simulations were repeated.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "was" },
      { label: "B", text: "were" },
      { label: "C", text: "is" },
      { label: "D", text: "has been" },
    ],
    correctAnswer: "B",
    explanation:
      'With "neither... nor...", the verb agrees with the closer subject ("the structural engineers", plural), requiring "were."',
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "When marine ecologists measured acoustic pollution in shipping lanes, they discovered that humpback whales altered their vocalizations—not by singing _______ by pausing altogether until vessels passed.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "louder, but" },
      { label: "B", text: "louder but" },
      { label: "C", text: "louder; but" },
      { label: "D", text: "louder—but" },
    ],
    correctAnswer: "A",
    explanation:
      'In a "not by X, but by Y" correlative construction inside an em-dash parenthetical, a comma cleanly separates the contrasted prepositional phrases.',
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Transitions",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "Classical thermodynamics treats heat as a continuous fluid-like quantity that flows from hotter to colder bodies. _______, statistical mechanics explains temperature and heat transfer as the emergent average behavior of trillions of individual colliding molecules.",
    promptText:
      "Which choice completes the text with the most logical transition?",
    options: [
      { label: "A", text: "Consequently" },
      { label: "B", text: "In addition" },
      { label: "C", text: "More fundamentally" },
      { label: "D", text: "For example" },
    ],
    correctAnswer: "C",
    explanation:
      "Statistical mechanics provides a deeper, microscopic foundation for the macroscopic laws of classical thermodynamics, making 'More fundamentally' the most precise transition.",
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Rhetorical Synthesis",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "Notes on the Svalbard Global Seed Vault:\n- Located on a remote Arctic island in Norway, the vault stores over 1.2 million seed samples from around the world.\n- Permafrost surrounding the mountain bunker keeps seeds cold even if external power fails.\n- However, rising Arctic temperatures in 2016 caused permafrost meltwater to flood the entrance tunnel, prompting engineers to waterproof the access corridor.",
    promptText:
      "The student wants to highlight an irony about the vault's location. Which choice most effectively uses the notes to accomplish this goal?",
    options: [
      { label: "A", text: "The Svalbard Global Seed Vault is located in Norway and holds over 1.2 million seed samples." },
      { label: "B", text: "Although the vault was built in the Arctic so surrounding permafrost would naturally protect its seeds, warming Arctic temperatures melted that very permafrost and flooded the entrance tunnel in 2016." },
      { label: "C", text: "Engineers waterproofed the access corridor of the Svalbard Global Seed Vault after 2016." },
      { label: "D", text: "Even if external power fails, the Svalbard Global Seed Vault can store seeds." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B highlights the situational irony: the Arctic permafrost chosen for passive protection actually melted due to Arctic warming and caused flooding.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence (Quantitative)",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "A study measured memory recall accuracy (%) for two study schedules across three delay intervals:\n- Massed Practice (cramming): 1 hour delay: 88% | 1 week delay: 42% | 1 month delay: 21%\n- Spaced Practice: 1 hour delay: 81% | 1 week delay: 74% | 1 month delay: 68%\nA cognitive scientist argues that short-term test performance can mislead students into choosing less durable study habits.",
    promptText:
      "Which observation from the data best supports the scientist's argument?",
    options: [
      { label: "A", text: "Spaced practice yielded 68% recall after 1 month." },
      { label: "B", text: "Massed practice outperformed spaced practice after a 1-hour delay (88% vs. 81%), even though its recall collapsed to 21% after 1 month." },
      { label: "C", text: "Both groups scored above 80% after a 1-hour delay." },
      { label: "D", text: "Spaced practice declined by only 13 percentage points between 1 hour and 1 month." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B directly illustrates how short-term results (88% vs. 81% at 1 hour) look better for cramming despite massive long-term forgetting (21% at 1 month).",
  },
];
