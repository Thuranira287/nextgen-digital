/**
 * Conservative sanitizer for admin-authored campaign HTML. Admins are
 * trusted, but a pasted snippet or a compromised admin session shouldn't be
 * able to ship active content to every subscriber's mail client. Strips
 * script/style/iframe/object/embed/link/meta, inline on* handlers, and
 * javascript: URLs. It is a safety net, not a full HTML sanitizer — keep
 * campaign bodies to simple formatting (paragraphs, headings, links, lists).
 */
export function sanitizeEmailHtml(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|link|meta)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}
