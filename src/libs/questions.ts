import type { Question } from "./ai";

let pluginName: string;

export function initQuestions(name: string) {
  pluginName = name;
}

function getFilePath(domain: string): string {
  return `questions/${encodeURIComponent(domain)}.jsonl`;
}

export async function getQuestionHistory(domain: string): Promise<Question[]> {
  const filePath = getFilePath(domain);
  try {
    const data = await orca.plugins.readFile(pluginName, filePath);
    if (!data) return [];
    const lines = (data as string).trim().split("\n").filter(Boolean);
    return lines.map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

export async function saveQuestion(
  domain: string,
  question: Question,
): Promise<void> {
  const filePath = getFilePath(domain);
  // Strip id before saving — it will be regenerated on retrieval
  const { id: _id, ...rest } = question;
  const line = JSON.stringify(rest) + "\n";
  const existing = (await orca.plugins.readFile(pluginName, filePath)) || "";
  await orca.plugins.writeFile(
    pluginName,
    filePath,
    (existing as string) + line,
  );
}

export async function saveQuestions(
  domain: string,
  questions: Question[],
): Promise<void> {
  for (const q of questions) {
    await saveQuestion(domain, q);
  }
}

export async function getRandomQuestions(
  domain: string,
  count: number,
): Promise<Question[]> {
  const filePath = getFilePath(domain);
  try {
    const data = await orca.plugins.readFile(pluginName, filePath);
    if (!data) return [];
    const lines = (data as string).trim().split("\n").filter(Boolean);
    const allQuestions: Question[] = lines.map((line) => JSON.parse(line));
    // Simple random shuffle
    const shuffled = [...allQuestions].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(count, shuffled.length)).map(
      (q, i) => ({ ...q, id: `q${i}` }),
    );
  } catch {
    return [];
  }
}
