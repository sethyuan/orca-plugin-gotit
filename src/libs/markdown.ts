import MarkdownIt from "markdown-it";
import texmath from "markdown-it-texmath";
import katex from "katex";

let md: MarkdownIt;

function getMarkdown(): MarkdownIt {
  if (!md) {
    md = new MarkdownIt({
      html: false,
      linkify: true,
      breaks: true,
    });

    // Add KaTeX math support:
    //   $...$ / $$...$$    (dollars)
    //   \(...\) / \[...\]  (brackets)
    //   \begin{...}...\end{...} (beg_end)
    md.use(texmath, {
      engine: katex,
      delimiters: ["dollars", "brackets", "beg_end"],
      katexOptions: { throwOnError: false },
    });
  }
  return md;
}

/**
 * Trim leading/trailing whitespace inside $...$ inline math delimiters
 * so that markdown-it-texmath can recognize expressions like
 * "$\sin^2\theta + \cos^2\theta = $".
 */
function preprocessMath(text: string): string {
  // Handle $...$ (inline math) — trim content, avoid matching $$
  text = text.replace(/(?<!\$)\$([\s\S]*?)\$(?!\$)/g, (_, inner: string) =>
    "$" + inner.trim() + "$",
  );
  return text;
}

export function renderMarkdown(text: string): string {
  // Normalize math delimiters before markdown-it parses them
  text = preprocessMath(text);
  const html = getMarkdown().render(text);
  // Wrap tables in a div for horizontal scrolling
  return html
    .replace(/<table>/g, '<div class="gotit-evaluation-content-table"><table>')
    .replace(/<\/table>/g, '</table></div>');
}
