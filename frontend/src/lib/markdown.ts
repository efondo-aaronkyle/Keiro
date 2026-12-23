import DOMPurify from 'dompurify'
import { marked } from 'marked'

type ShikiHighlighter = {
  codeToHtml: (code: string, options: { lang: string; theme: string }) => string
}

let highlighterPromise: Promise<ShikiHighlighter | null> | null = null

const LANG_ALIASES: Record<string, string> = {
  php: 'php',
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
  vue: 'vue',
  sql: 'sql',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  json: 'json',
  html: 'html',
  css: 'css',
}

async function getHighlighter(): Promise<ShikiHighlighter | null> {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('@shikijs/themes/github-dark-default'),
      import('@shikijs/langs/php'),
      import('@shikijs/langs/typescript'),
      import('@shikijs/langs/javascript'),
      import('@shikijs/langs/vue'),
      import('@shikijs/langs/sql'),
      import('@shikijs/langs/bash'),
      import('@shikijs/langs/json'),
      import('@shikijs/langs/html'),
      import('@shikijs/langs/css'),
    ])
      .then(([core, engine, theme, php, ts, js, vue, sql, bash, json, html, css]) =>
        core.createHighlighterCore({
          themes: [theme.default],
          langs: [
            php.default,
            ts.default,
            js.default,
            vue.default,
            sql.default,
            bash.default,
            json.default,
            html.default,
            css.default,
          ],
          engine: engine.createJavaScriptRegexEngine(),
        }),
      )
      .catch(() => null)
  }

  return highlighterPromise
}

/**
 * Renders Markdown to strictly DOMPurify-sanitized HTML with fine-grained Shiki syntax highlighting
 * for fenced code blocks. Never renders unsanitized v-html.
 */
export async function renderSafeMarkdown(markdown: string): Promise<string> {
  const highlighter = await getHighlighter()

  const processed = markdown.replace(
    /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g,
    (_match, rawLang: string, code: string) => {
      const normalized = LANG_ALIASES[rawLang.trim().toLowerCase()]

      if (highlighter && normalized) {
        try {
          return highlighter.codeToHtml(code.replace(/\n$/, ''), {
            lang: normalized,
            theme: 'github-dark-default',
          })
        } catch {
          // Fall back to standard marked code block
        }
      }

      return `\n\`\`\`${rawLang}\n${code}\`\`\`\n`
    },
  )

  const rawHtml = await marked.parse(processed, { gfm: true, breaks: true })

  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['style', 'class'],
  })
}
