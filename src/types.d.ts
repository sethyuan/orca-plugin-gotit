declare module "markdown-it-texmath" {
  import type MarkdownIt from "markdown-it";

  interface TexMathOptions {
    engine?: Record<string, any>;
    delimiters?: string | string[];
    katexOptions?: Record<string, any>;
    outerSpace?: boolean;
    macros?: Record<string, any>;
  }

  function texmath(md: MarkdownIt, options?: TexMathOptions): void;

  export default texmath;
}
