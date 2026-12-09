// Typographic apostrophe for the printed booklet: straight ' becomes ’, both in the
// page code and in names from the data (D'Amour, Comité d'…). Emails and web addresses
// keep theirs, since they have to be typed as printed.

const STRAIGHT_APOSTROPHE = /'/g

// Text that is an email or a web address, or part of one (PrintEmail splits emails at the @)
function isAddress (text) {
  return /@|:\/\/|www\./.test(text)
}

export function curlApostrophes (text) {
  if (!text.includes('\'') || isAddress(text)) {
    return text
  }
  return text.replace(STRAIGHT_APOSTROPHE, '’')
}

// Rewrites the text nodes under root (shown text only: no attributes, no CSS content)
export function curlApostrophesIn (root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const curled = curlApostrophes(node.nodeValue)
    if (curled !== node.nodeValue) {
      node.nodeValue = curled
    }
  }
}
