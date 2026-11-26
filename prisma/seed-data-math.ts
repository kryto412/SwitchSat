import type { SeedQuestionInput } from "./seed-data-rw";

export const MATH_M1_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in one variable",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText: "If $3x + 7 = 22$, what is the value of $6x - 4$?",
    options: [
      { label: "A", text: "$5$" },
      { label: "B", text: "$26$" },
      { label: "C", text: "$30$" },
      { label: "D", text: "$34$" },
    ],
    correctAnswer: "B",
    explanation:
      "Subtract 7 from both sides: $3x = 15$, so $x = 5$. Then $6x - 4 = 6(5) - 4 = 30 - 4 = 26$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear functions",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "A streaming service charges a one-time setup fee of $\\$15$ plus $\\$12$ per month. Which equation gives the total cost $C$, in dollars, for $m$ months of service?",
    options: [
      { label: "A", text: "$C = 15m + 12$" },
      { label: "B", text: "$C = 12m + 15$" },
      { label: "C", text: "$C = 27m$" },
      { label: "D", text: "$C = 12m - 15$" },
    ],
    correctAnswer: "B",
    explanation:
      "The rate per month is $\\$12$ (slope) and the one-time setup fee is $\\$15$ (y-intercept), giving $C = 12m + 15$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Systems of two linear equations",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "In the system of equations below, what is the value of $x$?\n\n$$\\begin{cases} 2x + y = 17 \\\\ x - y = 4 \\end{cases}$$",
    correctAnswer: "7",
    explanation:
      "Add the two equations together to eliminate $y$: $(2x + y) + (x - y) = 17 + 4 \\implies 3x = 21 \\implies x = 7$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Equivalent expressions",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "Which expression is equivalent to $(3x^2 - 4x + 5) - (x^2 + 2x - 3)$?",
    options: [
      { label: "A", text: "$2x^2 - 2x + 2$" },
      { label: "B", text: "$2x^2 - 6x + 8$" },
      { label: "C", text: "$2x^2 - 6x + 2$" },
      { label: "D", text: "$4x^2 - 2x + 8$" },
    ],
    correctAnswer: "B",
    explanation:
      "Distribute the negative sign: $3x^2 - 4x + 5 - x^2 - 2x + 3 = (3-1)x^2 + (-4-2)x + (5+3) = 2x^2 - 6x + 8$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear equations in one variable",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "What is the sum of the solutions to the quadratic equation $x^2 - 9x + 14 = 0$?",
    options: [
      { label: "A", text: "$-9$" },
      { label: "B", text: "$5$" },
      { label: "C", text: "$9$" },
      { label: "D", text: "$14$" },
    ],
    correctAnswer: "C",
    explanation:
      "Factoring gives $(x - 2)(x - 7) = 0$, so the solutions are $x = 2$ and $x = 7$. Their sum is $2 + 7 = 9$ (also given directly by $-b/a = 9$).",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Percentages",
    difficulty: "EASY",
    questionType: "SPR",
    promptText:
      "A jacket originally priced at $\\$120$ is discounted by $25\\%$. What is the sale price of the jacket, in dollars?",
    correctAnswer: "90",
    explanation:
      "A $25\\%$ discount leaves $75\\%$ of the original price: $120 \\times 0.75 = 90$.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Ratios, rates, and proportions",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "A car travels at an average speed of $54$ miles per hour. How many miles does it travel in $40$ minutes?",
    options: [
      { label: "A", text: "$27$" },
      { label: "B", text: "$36$" },
      { label: "C", text: "$42$" },
      { label: "D", text: "$45$" },
    ],
    correctAnswer: "B",
    explanation:
      "Convert $40$ minutes to hours: $\\frac{40}{60} = \\frac{2}{3}$ hours. Distance $= 54 \\times \\frac{2}{3} = 36$ miles.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "One-variable data distributions",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "The list below shows the scores of $7$ students on a quiz:\n$$72, 78, 81, 85, 88, 90, 94$$\nIf the highest score ($94$) is removed from the list, which of the following changes?",
    options: [
      { label: "A", text: "The mean decreases and the median decreases." },
      { label: "B", text: "The mean increases and the median decreases." },
      { label: "C", text: "The mean stays the same and the median decreases." },
      { label: "D", text: "The mean decreases and the median stays the same." },
    ],
    correctAnswer: "A",
    explanation:
      "Original mean $= 588/7 = 84$, median $= 85$. After removing $94$, new mean $= 494/6 \\approx 82.33$ (decreases), and new median $= (81+85)/2 = 83$ (decreases).",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Area and volume",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "A right rectangular prism has a length of $8\\text{ cm}$, a width of $5\\text{ cm}$, and a volume of $240\\text{ cm}^3$. What is the height of the prism, in centimeters?",
    correctAnswer: "6",
    explanation:
      "Volume $V = l \\cdot w \\cdot h \\implies 240 = 8 \\cdot 5 \\cdot h = 40h \\implies h = 6$.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Right triangles and trigonometry",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "In right triangle $ABC$, $\\angle C = 90^\\circ$ and $\\sin(A) = \\frac{5}{13}$. What is the value of $\\cos(B)$?",
    options: [
      { label: "A", text: "$\\frac{5}{13}$" },
      { label: "B", text: "$\\frac{12}{13}$" },
      { label: "C", text: "$\\frac{5}{12}$" },
      { label: "D", text: "$\\frac{13}{12}$" },
    ],
    correctAnswer: "A",
    explanation:
      "Since $\\angle A$ and $\\angle B$ are complementary ($A + B = 90^\\circ$), $\\cos(B) = \\sin(A) = \\frac{5}{13}$.",
  },
];

export const MATH_M2_EASY_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in one variable",
    difficulty: "EASY",
    questionType: "SPR",
    promptText: "If $5(x - 2) = 30$, what is the value of $x$?",
    correctAnswer: "8",
    explanation: "Divide by 5: $x - 2 = 6$, so $x = 8$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear inequalities",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText: "Which value of $x$ is a solution to $2x - 3 > 9$?",
    options: [
      { label: "A", text: "$4$" },
      { label: "B", text: "$5$" },
      { label: "C", text: "$6$" },
      { label: "D", text: "$7$" },
    ],
    correctAnswer: "D",
    explanation:
      "$2x - 3 > 9 \\implies 2x > 12 \\implies x > 6$. Only $7$ is strictly greater than $6$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in two variables",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "What is the slope of the line passing through the points $(2, 5)$ and $(6, 17)$?",
    options: [
      { label: "A", text: "$2$" },
      { label: "B", text: "$3$" },
      { label: "C", text: "$4$" },
      { label: "D", text: "$12$" },
    ],
    correctAnswer: "B",
    explanation:
      "Slope $m = \\frac{17 - 5}{6 - 2} = \\frac{12}{4} = 3$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear functions",
    difficulty: "EASY",
    questionType: "SPR",
    promptText: "If $f(x) = x^2 + 3x - 4$, what is the value of $f(3)$?",
    correctAnswer: "14",
    explanation: "$f(3) = 3^2 + 3(3) - 4 = 9 + 9 - 4 = 14$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Exponential functions",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "A bacteria culture starts with $200$ cells and doubles every hour. Which equation models the number of cells $P$ after $t$ hours?",
    options: [
      { label: "A", text: "$P = 200 + 2t$" },
      { label: "B", text: "$P = 2(200)^t$" },
      { label: "C", text: "$P = 200(2)^t$" },
      { label: "D", text: "$P = 200t^2$" },
    ],
    correctAnswer: "C",
    explanation:
      "Exponential growth with initial value $200$ and growth factor $2$ is modeled by $P = 200(2)^t$.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Percentages",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText: "What is $15\\%$ of $240$?",
    options: [
      { label: "A", text: "$24$" },
      { label: "B", text: "$30$" },
      { label: "C", text: "$36$" },
      { label: "D", text: "$48$" },
    ],
    correctAnswer: "C",
    explanation: "$0.15 \\times 240 = 36$.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Probability",
    difficulty: "EASY",
    questionType: "SPR",
    promptText:
      "A bag contains $3$ red marbles, $5$ blue marbles, and $2$ green marbles. If one marble is selected at random, what is the probability that it is blue? (Express your answer as a decimal or fraction.)",
    correctAnswer: "1/2|0.5|.5",
    explanation:
      "There are $3 + 5 + 2 = 10$ total marbles, and $5$ are blue. Probability $= \\frac{5}{10} = \\frac{1}{2} = 0.5$.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Lines, angles, and triangles",
    difficulty: "EASY",
    questionType: "SPR",
    promptText:
      "In triangle $PQR$, $\\angle P = 48^\\circ$ and $\\angle Q = 67^\\circ$. What is the measure of $\\angle R$, in degrees?",
    correctAnswer: "65",
    explanation:
      "The interior angles of a triangle sum to $180^\\circ$: $180 - 48 - 67 = 65^\\circ$.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Circles",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "A circle has a circumference of $18\\pi$ centimeters. What is the area of the circle, in square centimeters?",
    options: [
      { label: "A", text: "$9\\pi$" },
      { label: "B", text: "$18\\pi$" },
      { label: "C", text: "$81\\pi$" },
      { label: "D", text: "$324\\pi$" },
    ],
    correctAnswer: "C",
    explanation:
      "Circumference $C = 2\\pi r = 18\\pi \\implies r = 9$. Area $A = \\pi r^2 = \\pi (9)^2 = 81\\pi$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in two variables",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "A line in the $xy$-plane has equation $y = -\\frac{2}{3}x + 4$. What is the $x$-intercept of the line?",
    options: [
      { label: "A", text: "$(0, 4)$" },
      { label: "B", text: "$(4, 0)$" },
      { label: "C", text: "$(6, 0)$" },
      { label: "D", text: "$(-6, 0)$" },
    ],
    correctAnswer: "C",
    explanation:
      "Set $y = 0$: $0 = -\\frac{2}{3}x + 4 \\implies \\frac{2}{3}x = 4 \\implies x = 6$. The $x$-intercept is $(6, 0)$.",
  },
];

export const MATH_M2_HARD_QUESTIONS: SeedQuestionInput[] = [
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Systems of two linear equations",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "In the system of equations below, $k$ is a constant. If the system has **no solution**, what is the value of $k$?\n\n$$\\begin{cases} 4x - 6y = 12 \\\\ kx + 9y = 15 \\end{cases}$$",
    correctAnswer: "-6",
    explanation:
      "For a linear system to have no solution, the lines must be parallel with different y-intercepts: $\\frac{k}{4} = \\frac{9}{-6} \\neq \\frac{15}{12}$. Solving $\\frac{k}{4} = -\\frac{3}{2}$ gives $k = -6$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear equations in one variable",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "The quadratic equation $2x^2 + bx + 18 = 0$, where $b > 0$, has **exactly one** real solution. What is the value of $b$?",
    correctAnswer: "12",
    explanation:
      "A quadratic has one real solution when its discriminant $b^2 - 4ac = 0$. Here $b^2 - 4(2)(18) = 0 \\implies b^2 = 144$. Since $b > 0$, $b = 12$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Equivalent expressions",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "If $x > 3$, which expression is equivalent to $\\frac{x^2 - 9}{x^2 - 5x + 6}$?",
    options: [
      { label: "A", text: "$\\frac{x + 3}{x - 2}$" },
      { label: "B", text: "$\\frac{x - 3}{x - 2}$" },
      { label: "C", text: "$\\frac{x + 3}{x + 2}$" },
      { label: "D", text: "$\\frac{9}{5x - 6}$" },
    ],
    correctAnswer: "A",
    explanation:
      "Factor numerator and denominator: $\\frac{(x - 3)(x + 3)}{(x - 3)(x - 2)} = \\frac{x + 3}{x - 2}$ for $x \\neq 3$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear functions",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "A parabola in the $xy$-plane has vertex $(3, -8)$ and passes through the point $(5, 4)$. What is the $y$-intercept of the parabola?",
    options: [
      { label: "A", text: "$(0, 10)$" },
      { label: "B", text: "$(0, 19)$" },
      { label: "C", text: "$(0, 27)$" },
      { label: "D", text: "$(0, -8)$" },
    ],
    correctAnswer: "B",
    explanation:
      "Using vertex form $y = a(x - 3)^2 - 8$, plug in $(5, 4)$: $4 = a(5 - 3)^2 - 8 \\implies 12 = 4a \\implies a = 3$. At $x = 0$, $y = 3(-3)^2 - 8 = 27 - 8 = 19$.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Percentages",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "After a $20\\%$ price increase followed by a $15\\%$ discount, the final price of a laptop is $\\$1,020$. What was the original price of the laptop, in dollars?",
    correctAnswer: "1000",
    explanation:
      "Let $P$ be the original price. $P \\times 1.20 \\times 0.85 = 1.02P = 1020 \\implies P = 1000$.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Inference from sample statistics",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "A random sample of $400$ residents in a town of $24,000$ people showed that $65\\%$ support building a new community pool, with a margin of error of $\\pm 4.5\\%$ at the $95\\%$ confidence level. Which conclusion is best supported?",
    options: [
      { label: "A", text: "Exactly $15,600$ residents support building the pool." },
      { label: "B", text: "It is plausible that between $60.5\\%$ and $69.5\\%$ of all town residents support building the pool." },
      { label: "C", text: "If another sample of $400$ residents is taken, exactly $65\\%$ will support the pool." },
      { label: "D", text: "The pool will definitely be approved in the next election." },
    ],
    correctAnswer: "B",
    explanation:
      "The $95\\%$ confidence interval is $65\\% \\pm 4.5\\%$, which spans $60.5\\%$ to $69.5\\%$ for the entire town population.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Circles",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "The equation $x^2 + y^2 - 8x + 6y = 11$ defines a circle in the $xy$-plane. What is the radius of the circle?",
    correctAnswer: "6",
    explanation:
      "Complete the square: $(x^2 - 8x + 16) + (y^2 + 6y + 9) = 11 + 16 + 9 \\implies (x - 4)^2 + (y + 3)^2 = 36$. Thus $r^2 = 36 \\implies r = 6$.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Area and volume",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "Cylinder A has radius $r$ and height $h$. Cylinder B has radius $2r$ and height $\\frac{1}{2}h$. What is the ratio of the volume of Cylinder B to the volume of Cylinder A?",
    options: [
      { label: "A", text: "$1:1$" },
      { label: "B", text: "$2:1$" },
      { label: "C", text: "$4:1$" },
      { label: "D", text: "$1:2$" },
    ],
    correctAnswer: "B",
    explanation:
      "$V_A = \\pi r^2 h$. $V_B = \\pi (2r)^2 \\left(\\frac{1}{2}h\\right) = 4\\pi r^2 \\cdot \\frac{1}{2}h = 2\\pi r^2 h = 2V_A$, so the ratio is $2:1$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in two variables",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "Line $\\ell$ is perpendicular to the line $3x - 2y = 10$ and passes through the point $(6, 1)$. What is the $y$-intercept of line $\\ell$?",
    correctAnswer: "5",
    explanation:
      "The given line has slope $m_1 = \\frac{3}{2}$, so perpendicular line $\\ell$ has slope $m_2 = -\\frac{2}{3}$. Using $(6, 1)$: $1 = -\\frac{2}{3}(6) + b = -4 + b \\implies b = 5$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Exponential functions",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "The value of an investment $V(t)$, in dollars, after $t$ years is given by $V(t) = 5000(1.06)^{t/2}$. Which statement is the best interpretation of $1.06$ in this context?",
    options: [
      { label: "A", text: "The investment increases by $6\\%$ every year." },
      { label: "B", text: "The investment increases by $6\\%$ every $2$ years." },
      { label: "C", text: "The investment increases by $106\\%$ every $2$ years." },
      { label: "D", text: "The investment increases by $\\$1.06$ every month." },
    ],
    correctAnswer: "B",
    explanation:
      "The exponent is $t/2$, meaning the multiplier $1.06$ (a $6\\%$ increase) is applied once every $2$ years.",
  },
];

export const STANDALONE_PRACTICE_QUESTIONS: SeedQuestionInput[] = [
  // Information and Ideas (3)
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Central Ideas and Details",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Unlike conventional concrete, which cracks under tensile stress and requires frequent patching, bio-concrete embeds dormant *Bacillus* bacteria and calcium lactate capsules into the mixture. When micro-cracks allow rainwater to seep in, the bacteria awaken, consume the lactate, and precipitate solid limestone that seals the fissure from within.",
    promptText: "According to the text, what triggers the healing process in bio-concrete?",
    options: [
      { label: "A", text: "Exposure to high summer temperatures" },
      { label: "B", text: "Water entering through newly formed micro-cracks" },
      { label: "C", text: "Manual application of limestone paste on the surface" },
      { label: "D", text: "Removal of calcium lactate from the mixture" },
    ],
    correctAnswer: "B",
    explanation:
      "The text states that when micro-cracks allow rainwater to seep in, the dormant bacteria awaken and produce limestone.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Inferences",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "In a study of 18th-century London coffeehouses, historians noticed that insurance underwriters, ship captains, and merchants congregated at specific establishments based on trade routes. Edward Lloyd's coffeehouse, for example, began publishing a weekly shipping news sheet in 1696, which gradually evolved into the world's leading maritime insurance market. This trajectory suggests that early modern financial institutions often emerged from _______",
    promptText: "Which choice most logically completes the text?",
    options: [
      { label: "A", text: "royal decrees banning private merchants from trading at sea." },
      { label: "B", text: "informal social hubs where specialized information was regularly exchanged." },
      { label: "C", text: "state-owned banks that subsidized coffee imports." },
      { label: "D", text: "monastic libraries preserving ancient maritime law." },
    ],
    correctAnswer: "B",
    explanation:
      "Lloyd's coffeehouse began as an informal gathering spot sharing shipping news before formalizing into a major insurance institution.",
  },
  {
    section: "RW",
    domain: "Information and Ideas",
    skill: "Command of Evidence (Textual)",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "Ornithologist Dr. Samuel Chen argues that urban songbirds sing at higher frequencies than their rural counterparts primarily to be heard above low-frequency traffic rumble.",
    promptText:
      "Which finding, if true, would most directly support Dr. Chen's argument?",
    options: [
      { label: "A", text: "During pandemic lockdowns when city traffic dropped sharply, urban sparrows lowered their song pitch to match rural sparrows." },
      { label: "B", text: "Urban songbirds build nests using more synthetic fibers than rural songbirds." },
      { label: "C", text: "Rural songbirds have slightly larger wingspans on average." },
      { label: "D", text: "Traffic noise is loudest during morning rush hour." },
    ],
    correctAnswer: "A",
    explanation:
      "When traffic noise disappeared during lockdowns, the birds' pitch dropped, directly linking pitch elevation to traffic noise.",
  },
  // Craft and Structure (2)
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Words in Context",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "The diplomat's public remarks were deliberately _______, allowing both rival delegations to interpret her statement as an endorsement of their respective positions.",
    promptText: "Which choice completes the text with the most logical and precise word?",
    options: [
      { label: "A", text: "ambiguous" },
      { label: "B", text: "candid" },
      { label: "C", text: "blunt" },
      { label: "D", text: "dogmatic" },
    ],
    correctAnswer: "A",
    explanation:
      '"Ambiguous" (open to more than one interpretation) explains why both rival delegations could read it as supporting their side.',
  },
  {
    section: "RW",
    domain: "Craft and Structure",
    skill: "Text Structure and Purpose",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "In 1928, Alexander Fleming famously noticed mold killing bacteria on a neglected petri dish, yet penicillin remained a laboratory curiosity for over a decade. It was not until 1940 that Howard Florey and Ernst Chain developed methods to purify and mass-produce the compound, transforming a serendipitous observation into a lifesaving medicine.",
    promptText: "Which choice best describes the overall structure of the text?",
    options: [
      { label: "A", text: "It contrasts an accidental discovery with the systematic work required to make it practically useful." },
      { label: "B", text: "It argues that Fleming should not receive credit for discovering penicillin." },
      { label: "C", text: "It details the chemical synthesis of modern synthetic antibiotics." },
      { label: "D", text: "It questions whether penicillin was effective during the 1940s." },
    ],
    correctAnswer: "A",
    explanation:
      "The passage moves from Fleming's accidental observation to Florey and Chain's systematic purification and mass-production.",
  },
  // Expression of Ideas (2)
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Transitions",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Early silent films were often accompanied by live solo pianists improvising to match the on-screen action. _______, major urban theaters hired full orchestras to perform custom-composed scores.",
    promptText: "Which choice completes the text with the most logical transition?",
    options: [
      { label: "A", text: "In other words" },
      { label: "B", text: "In contrast" },
      { label: "C", text: "Specifically" },
      { label: "D", text: "As a result" },
    ],
    correctAnswer: "B",
    explanation:
      "Solo improvising pianists are contrasted with full orchestras performing custom scores.",
  },
  {
    section: "RW",
    domain: "Expression of Ideas",
    skill: "Rhetorical Synthesis",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Notes on tardigrades:\n- Tardigrades are microscopic aquatic animals measuring under 1 millimeter.\n- They can enter cryptobiosis, a state where metabolism drops to 0.01% of normal.\n- In cryptobiosis, they survive extreme radiation, vacuum, and temperatures from -200°C to 150°C.",
    promptText:
      "The student wants to explain *how* tardigrades survive extreme environments. Which choice best accomplishes this?",
    options: [
      { label: "A", text: "Tardigrades are tiny aquatic animals smaller than 1 millimeter." },
      { label: "B", text: "By entering cryptobiosis—a state that slows their metabolism to 0.01% of normal—tardigrades can endure extreme radiation, vacuum, and temperatures." },
      { label: "C", text: "Tardigrades can survive temperatures ranging from -200°C to 150°C." },
      { label: "D", text: "Scientists study tardigrades because they live in water." },
    ],
    correctAnswer: "B",
    explanation:
      "Choice B explains the mechanism (cryptobiosis slowing metabolism) that enables survival.",
  },
  // Standard English Conventions (3)
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Boundaries",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    passageText:
      "Built in 1883, the Brooklyn Bridge was the longest suspension bridge in the _______ its steel-wire cables set a new standard for civil engineering.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "world," },
      { label: "B", text: "world; and" },
      { label: "C", text: "world, and" },
      { label: "D", text: "world" },
    ],
    correctAnswer: "C",
    explanation:
      "A comma plus the coordinating conjunction 'and' properly joins the two independent clauses.",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Form, Structure, and Sense",
    difficulty: "HARD",
    questionType: "MCQ",
    passageText:
      "By the time the rescue vessel reached the remote atoll, the stranded sailors _______ a makeshift solar still to desalinate seawater.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "have built" },
      { label: "B", text: "had already built" },
      { label: "C", text: "will build" },
      { label: "D", text: "are building" },
    ],
    correctAnswer: "B",
    explanation:
      "Past perfect ('had already built') is required to show an action completed before another past event ('reached').",
  },
  {
    section: "RW",
    domain: "Standard English Conventions",
    skill: "Form, Structure, and Sense",
    difficulty: "EASY",
    questionType: "MCQ",
    passageText:
      "The collection of rare astronomical manuscripts _______ housed in the university's climate-controlled vault.",
    promptText:
      "Which choice completes the text so that it conforms to the conventions of Standard English?",
    options: [
      { label: "A", text: "are" },
      { label: "B", text: "were" },
      { label: "C", text: "is" },
      { label: "D", text: "have been" },
    ],
    correctAnswer: "C",
    explanation:
      "The singular noun 'collection' is the subject, taking the singular verb 'is'.",
  },
  // Algebra (3)
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear equations in one variable",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText: "If $\\frac{2}{3}x - 5 = 11$, what is the value of $x$?",
    correctAnswer: "24",
    explanation:
      "Add 5: $\\frac{2}{3}x = 16$. Multiply by $\\frac{3}{2}$: $x = 24$.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Linear inequalities",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "A bakery sells croissants for $\\$3.50$ each and muffins for $\\$2.50$ each. If a customer has $\\$25$ and buys $4$ croissants, what is the maximum number of muffins the customer can buy?",
    options: [
      { label: "A", text: "$3$" },
      { label: "B", text: "$4$" },
      { label: "C", text: "$5$" },
      { label: "D", text: "$6$" },
    ],
    correctAnswer: "B",
    explanation:
      "$4$ croissants cost $4 \\times 3.50 = \\$14$. Remaining money $= 25 - 14 = \\$11$. $11 / 2.50 = 4.4$, so at most $4$ muffins.",
  },
  {
    section: "MATH",
    domain: "Algebra",
    skill: "Systems of two linear equations",
    difficulty: "EASY",
    questionType: "MCQ",
    promptText:
      "If $(x, y)$ is the solution to $y = 2x + 1$ and $3x + y = 16$, what is the value of $y$?",
    options: [
      { label: "A", text: "$3$" },
      { label: "B", text: "$5$" },
      { label: "C", text: "$7$" },
      { label: "D", text: "$9$" },
    ],
    correctAnswer: "C",
    explanation:
      "Substitute $y = 2x + 1$: $3x + (2x + 1) = 16 \\implies 5x = 15 \\implies x = 3$. Then $y = 2(3) + 1 = 7$.",
  },
  // Advanced Math (3)
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear equations in one variable",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "If $\\sqrt{x + 7} = 5$, what is the value of $x$?",
    correctAnswer: "18",
    explanation: "Square both sides: $x + 7 = 25 \\implies x = 18$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Equivalent expressions",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "If $a$ and $b$ are positive integers and $(x^a)^3 \\cdot x^b = x^{17}$ for all $x > 0$, what is one possible value of $a + b$ when $a = 4$?",
    options: [
      { label: "A", text: "$7$" },
      { label: "B", text: "$9$" },
      { label: "C", text: "$11$" },
      { label: "D", text: "$13$" },
    ],
    correctAnswer: "B",
    explanation:
      "$3a + b = 17$. If $a = 4$, then $12 + b = 17 \\implies b = 5$, so $a + b = 4 + 5 = 9$.",
  },
  {
    section: "MATH",
    domain: "Advanced Math",
    skill: "Nonlinear functions",
    difficulty: "MEDIUM",
    questionType: "MCQ",
    promptText:
      "Which of the following is the vertex of the parabola $y = 2(x + 4)^2 - 7$?",
    options: [
      { label: "A", text: "$(4, -7)$" },
      { label: "B", text: "$(-4, -7)$" },
      { label: "C", text: "$(4, 7)$" },
      { label: "D", text: "$(-4, 7)$" },
    ],
    correctAnswer: "B",
    explanation:
      "In vertex form $y = a(x - h)^2 + k$, $(x + 4) = (x - (-4))$, so the vertex is $(-4, -7)$.",
  },
  // Problem-Solving and Data Analysis (2)
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Ratios, rates, and proportions",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "On a map with a scale of $1\\text{ inch} = 25\\text{ miles}$, two cities are $3.4\\text{ inches}$ apart. What is the actual distance between the cities, in miles?",
    correctAnswer: "85",
    explanation: "$3.4 \\times 25 = 85$ miles.",
  },
  {
    section: "MATH",
    domain: "Problem-Solving and Data Analysis",
    skill: "Two-variable data models",
    difficulty: "HARD",
    questionType: "MCQ",
    promptText:
      "A line of best fit for a scatterplot relating study hours $x$ to exam score $y$ is $\\hat{y} = 4.5x + 58$. What is the best interpretation of $4.5$?",
    options: [
      { label: "A", text: "The predicted exam score for $0$ study hours is $4.5$." },
      { label: "B", text: "For each additional hour of study, the predicted exam score increases by $4.5$ points." },
      { label: "C", text: "Every student studied for $4.5$ hours." },
      { label: "D", text: "The maximum possible score is $4.5$ points higher than $58$." },
    ],
    correctAnswer: "B",
    explanation:
      "The slope $4.5$ represents the predicted change in $y$ (exam score) per 1-unit increase in $x$ (study hours).",
  },
  // Geometry and Trigonometry (2)
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Right triangles and trigonometry",
    difficulty: "MEDIUM",
    questionType: "SPR",
    promptText:
      "A right triangle has legs of length $9$ and $12$. What is the length of its hypotenuse?",
    correctAnswer: "15",
    explanation:
      "By the Pythagorean theorem, $c = \\sqrt{9^2 + 12^2} = \\sqrt{81 + 144} = \\sqrt{225} = 15$.",
  },
  {
    section: "MATH",
    domain: "Geometry and Trigonometry",
    skill: "Circles",
    difficulty: "HARD",
    questionType: "SPR",
    promptText:
      "A circle has radius $12$. An arc of the circle has length $4\\pi$. What is the measure of the central angle, in degrees, that subtends this arc?",
    correctAnswer: "60",
    explanation:
      "Circumference $= 2\\pi(12) = 24\\pi$. The arc is $\\frac{4\\pi}{24\\pi} = \\frac{1}{6}$ of the circle, so the angle is $\\frac{1}{6} \\times 360^\\circ = 60^\\circ$.",
  },
];
