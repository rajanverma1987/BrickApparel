const BLOCKED_TAGS =
  /<\/?(?:script|style|iframe|object|embed|link|meta|svg|math|form|input|button|textarea|base|frame|frameset)[^>]*>/gi

const ALLOWED_TAG = /^(p|br|strong|b|em|i|u|ul|ol|li|h2|h3|h4|blockquote|span|div)$/i

export function sanitizeHtml(input) {
  if (!input || typeof input !== 'string') return ''

  const withoutBlocked = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(BLOCKED_TAGS, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:href|src|xlink:href|action|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '')

  return withoutBlocked.replace(/<\/?([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, tag) => {
    if (!ALLOWED_TAG.test(tag)) return ''
    const name = tag.toLowerCase()
    if (match.startsWith('</')) return `</${name}>`
    if (name === 'br') return '<br>'
    return `<${name}>`
  })
}
