import { prisma } from "../src/lib/prisma";

async function normalizeSkills() {
  const mappings: [string, string][] = [
    // MATH
    ["Systems of two linear equations in two variables", "Systems of two linear equations"],
    ["Linear inequalities in one or two variables", "Linear inequalities"],
    ["Nonlinear equations in one variable and systems of equations in two variables", "Nonlinear equations in one variable and systems"],
    ["Nonlinear equations in one variable", "Nonlinear equations in one variable and systems"],
    ["Ratios, rates, propor tional relationships, and units", "Ratios, rates, proportional relationships, and units"],
    ["Ratios, rates, and proportions", "Ratios, rates, proportional relationships, and units"],
    ["One-variable data: Distributions and measures of center and spread", "One-variable data: Distributions and measures"],
    ["One-variable data distributions", "One-variable data: Distributions and measures"],
    ["Two-variable data models", "Two-variable data: Models and scatterplots"],
    ["Inference from sample statistics and margin of error", "Inference from sample statistics"],
    ["Evaluating statistical claims: Observational studies and experiments", "Evaluating statistical claims"],
    ["Exponential functions", "Nonlinear functions"],
    ["Probability", "Probability and conditional probability"],
    // RW
    ["Command of Evidence (Quantitative)", "Command of Evidence"],
    ["Command of Evidence (Textual)", "Command of Evidence"],
    ["Cross-text Connections", "Cross-Text Connections"],
  ];

  for (const [from, to] of mappings) {
    const res = await prisma.question.updateMany({
      where: { skill: from },
      data: { skill: to },
    });
    console.log(`Updated ${res.count} questions from "${from}" -> "${to}"`);
  }
}

normalizeSkills()
  .then(() => {
    console.log("Skill normalization complete!");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
