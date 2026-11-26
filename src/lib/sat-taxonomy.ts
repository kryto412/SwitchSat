export type SatSection = "RW" | "MATH";

export interface DomainDefinition {
  name: string;
  skills: readonly string[];
}

export const SAT_TAXONOMY: Record<SatSection, readonly DomainDefinition[]> = {
  RW: [
    {
      name: "Information and Ideas",
      skills: [
        "Central Ideas and Details",
        "Command of Evidence",
        "Inferences",
      ],
    },
    {
      name: "Craft and Structure",
      skills: [
        "Cross-Text Connections",
        "Text Structure and Purpose",
        "Words in Context",
      ],
    },
    {
      name: "Expression of Ideas",
      skills: [
        "Rhetorical Synthesis",
        "Transitions",
      ],
    },
    {
      name: "Standard English Conventions",
      skills: [
        "Boundaries",
        "Form, Structure, and Sense",
      ],
    },
  ],
  MATH: [
    {
      name: "Algebra",
      skills: [
        "Linear equations in one variable",
        "Linear equations in two variables",
        "Linear functions",
        "Systems of two linear equations",
        "Linear inequalities",
      ],
    },
    {
      name: "Advanced Math",
      skills: [
        "Equivalent expressions",
        "Nonlinear equations in one variable and systems",
        "Nonlinear functions",
      ],
    },
    {
      name: "Problem-Solving and Data Analysis",
      skills: [
        "Ratios, rates, proportional relationships, and units",
        "Percentages",
        "One-variable data: Distributions and measures",
        "Two-variable data: Models and scatterplots",
        "Probability and conditional probability",
        "Inference from sample statistics",
        "Evaluating statistical claims",
      ],
    },
    {
      name: "Geometry and Trigonometry",
      skills: [
        "Area and volume",
        "Lines, angles, and triangles",
        "Right triangles and trigonometry",
        "Circles",
      ],
    },
  ],
} as const;

export function getDomainsForSection(section: SatSection): string[] {
  return SAT_TAXONOMY[section].map((d) => d.name);
}

export function getSkillsForDomains(section: SatSection, domains: string[]): string[] {
  const domainSet = new Set(domains);
  const defs = SAT_TAXONOMY[section];
  if (domainSet.size === 0) {
    return defs.flatMap((d) => [...d.skills]);
  }
  return defs
    .filter((d) => domainSet.has(d.name))
    .flatMap((d) => [...d.skills]);
}
