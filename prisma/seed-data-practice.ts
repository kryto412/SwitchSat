import type { SeedQuestionInput } from "./seed-data-rw";

export const EXTRA_TAXONOMY_QUESTIONS: SeedQuestionInput[] = [
  // RW: Cross-Text Connections (EASY & MEDIUM)
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Cross-Text Connections",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "**Text 1**\nUrban planner Elena Ortiz argues that converting downtown parking lots into pocket parks lowers summer street temperatures by up to 4°C.\n\n**Text 2**\nHydrologist Marcus Wu agrees that pocket parks cool nearby pavement, but notes that permeable stone plazas achieve nearly identical cooling while requiring far less irrigation water.",
    promptText: "How does Text 2 relate to the argument in Text 1?",
    options: [
      { label: "A", text: "It challenges the claim that pocket parks cool streets." },
      { label: "B", text: "It acknowledges the cooling benefit of pocket parks while suggesting a lower-water alternative." },
      { label: "C", text: "It argues that downtown parking lots should be expanded." },
      { label: "D", text: "It claims irrigation water increases street temperatures." },
    ],
    correctAnswer: "B",
    explanation:
      "Wu agrees that pocket parks cool nearby pavement but offers permeable stone plazas as a water-saving alternative.",
  },
  // RW: Command of Evidence (aligned skill name)
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Biologists hypothesized that Arctic terns rely on Earth's magnetic field to orient themselves during overcast days when the sun is obscured.",
    promptText:
      "Which experimental result would best support the biologists' hypothesis?",
    options: [
      { label: "A", text: "Terns fly faster when tailwinds are strong." },
      { label: "B", text: "Under overcast skies, terns wearing tiny non-magnetic brass weights navigated accurately, whereas terns wearing weak magnets flew off course." },
      { label: "C", text: "Terns migrate farther south during warmer winters." },
      { label: "D", text: "Juvenile terns follow adult flocks during their first autumn." },
    ],
    correctAnswer: "B",
    explanation:
      "Disrupting magnetic sensing with weak magnets specifically impaired navigation under overcast skies, while the control group (brass weights) was unaffected.",
  },
  // MATH: Evaluating statistical claims (EASY, MEDIUM, HARD)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Evaluating statistical claims",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "A fitness app surveyed $500$ of its paid subscribers and found that $82\\%$ exercise at least $4$ times a week. Why can this result **not** be generalized to all adults in the country?",
    options: [
      { label: "A", text: "The sample size of $500$ is too small." },
      { label: "B", text: "Paid fitness app subscribers are not representative of all adults." },
      { label: "C", text: "The survey did not ask about diet." },
      { label: "D", text: "$82\\%$ is not a prime number." },
    ],
    correctAnswer: "B",
    explanation:
      "Paid fitness app users are already more likely to exercise regularly, creating selection bias if generalized to the entire adult population.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Evaluating statistical claims",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "In an observational study, researchers found a positive correlation between daily coffee consumption and reading speed among $1,200$ university students. Which conclusion is valid?",
    options: [
      { label: "A", text: "Drinking coffee causes faster reading speed." },
      { label: "B", text: "There is an association between coffee consumption and reading speed, but causation cannot be established without random assignment." },
      { label: "C", text: "Every student who drinks coffee reads faster than every student who does not." },
      { label: "D", text: "Coffee consumption has no relationship with reading speed." },
    ],
    correctAnswer: "B",
    explanation:
      "Observational studies can establish association but cannot prove causation because confounding variables are not controlled via random assignment.",
  },
  // MATH: Linear functions (MEDIUM, HARD)
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear functions",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "A linear function $g$ satisfies $g(2) = 11$ and $g(5) = 23$. What is the value of $g(0)$?",
    correctAnswer: "3",
    explanation:
      "Slope $m = \\frac{23 - 11}{5 - 2} = 4$. Then $g(x) = 4x + b \\implies 11 = 4(2) + b \\implies b = 3$, so $g(0) = 3$.",
  },
  // MATH: Probability and conditional probability (MEDIUM, HARD)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Probability and conditional probability",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "In a school club of $60$ students, $36$ play chess, $24$ play piano, and $12$ play both. If a student who plays chess is selected at random, what is the probability that the student also plays piano?",
    options: [
      { label: "A", text: "$\\frac{1}{5}$" },
      { label: "B", text: "$\\frac{1}{3}$" },
      { label: "C", text: "$\\frac{1}{2}$" },
      { label: "D", text: "$\\frac{2}{3}$" },
    ],
    correctAnswer: "B",
    explanation:
      "Given the student plays chess ($36$ students), $12$ also play piano: $P(\\text{Piano} \\mid \\text{Chess}) = \\frac{12}{36} = \\frac{1}{3}$.",
  },
  // MATH: One-variable data: Distributions and measures (EASY, HARD)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "One-variable data: Distributions and measures",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "Set A consists of $\{10, 12, 14, 16, 18\}$. Set B is formed by adding $5$ to each value in Set A. If the standard deviation of Set A is $s$, what is the ratio of the standard deviation of Set B to $s$?",
    correctAnswer: "1",
    explanation:
      "Adding a constant to every data value shifts the mean by $5$ but leaves the spread (standard deviation) unchanged, so the ratio is $1$.",
  },
  // MATH: Two-variable data: Models and scatterplots (EASY, MEDIUM)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Two-variable data: Models and scatterplots",
    difficulty: "EASY",
    questionType: "SPR",
    promptText:
      "A scatterplot has a line of best fit given by $\\hat{y} = 2.5x + 12$. At $x = 10$, the actual data point is $(10, 41)$. What is the residual (actual minus predicted) at $x = 10$?",
    correctAnswer: "4",
    explanation:
      "Predicted $\\hat{y} = 2.5(10) + 12 = 37$. Residual $= 41 - 37 = 4$.",
  },
  // MATH: Lines, angles, and triangles (MEDIUM, HARD)
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Lines, angles, and triangles",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "In $\\triangle ABC$, $\\overline{DE}$ is parallel to $\\overline{BC}$, with $D$ on $\\overline{AB}$ and $E$ on $\\overline{AC}$. If $AD = 4$, $DB = 6$, and $DE = 8$, what is the length of $\\overline{BC}$?",
    correctAnswer: "20",
    explanation:
      "$\\triangle ADE \\sim \\triangle ABC$ with scale factor $\\frac{AB}{AD} = \\frac{4 + 6}{4} = 2.5$. Thus $BC = 2.5 \\times 8 = 20$.",
  },
  // MATH: Inference from sample statistics (EASY, HARD)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Inference from sample statistics",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "As the size of a random sample increases from $100$ to $900$, what happens to the margin of error (assuming the confidence level stays the same)?",
    options: [
      { label: "A", text: "It increases." },
      { label: "B", text: "It decreases." },
      { label: "C", text: "It stays the same." },
      { label: "D", text: "It becomes zero." },
    ],
    correctAnswer: "B",
    explanation:
      "Margin of error is inversely proportional to $\\sqrt{n}$, so increasing sample size $n$ decreases the margin of error.",
  },
];
