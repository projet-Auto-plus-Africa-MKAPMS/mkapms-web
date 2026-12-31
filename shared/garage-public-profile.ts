/** Public garage text only. Stored owner records remain untouched. */
export function publicGarageText(value?: string | null): string {
  return String(value ?? "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu, "[contact via la plateforme]")
    .replace(/(?:https?:\/\/|www\.|mailto:|tel:)[^\s<>"*]+/giu, "[contact via la plateforme]")
    .replace(/\b(?:t[eé]l(?:[eé]phone)?|mobile|whatsapp|contact)\s*[:.]?\s*(?:\+|00)?[\d() .-]{7,}/giu, "[contact via la plateforme]")
    // International or local telephone numbers with at least 8 digits.
    // Avoid matching common dates, quantities and isolated reference numbers.
    .replace(/(?<![\p{L}\p{N}])(?:\+|00)?(?:\(?\d[\d(). -]*\d)(?![\p{L}\p{N}])/gu, (candidate) => {
      const digits = candidate.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15 && (/^[+0]/.test(candidate) || /[ ().-]/.test(candidate)) && !/^\d{4}-\d{2}-\d{2}$/.test(candidate)
        ? "[contact via la plateforme]" : candidate;
    })
    .trim();
}

export type GarageDescriptionBlock = { kind: "paragraph" | "heading"; text: string } | { kind: "list"; items: string[] };

/** Recover paragraph/list structure from existing plain text or light Markdown.
 * Keep content as text, never inject supplied HTML or manufacture services. */
export function garageDescriptionBlocks(value?: string | null): GarageDescriptionBlock[] {
  const clean = publicGarageText(value)
    .replace(/\r\n?/g, "\n")
    .replace(/\s+(?=\*\*[^*\n]+\*\*\s*:)/g, "\n")
    .replace(/\s+(?=\*(?!\*)\s+)/g, "\n")
    .replace(/\s+(?=•\s*)/g, "\n");
  const blocks: GarageDescriptionBlock[] = [];
  for (const raw of clean.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(?:#{1,6}\s+(.+)|\*\*([^*]+)\*\*\s*:?\s*)$/.exec(line);
    if (heading) { blocks.push({kind:"heading", text: (heading[1] || heading[2]).trim()}); continue; }
    const bullet = /^(?:[-*•]\s+|\d+[.)]\s+)(.+)$/.exec(line);
    const text = (bullet?.[1] || line).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").trim();
    if (!text) continue;
    if (bullet) {
      const last = blocks[blocks.length-1];
      if (last?.kind === "list") last.items.push(text);
      else blocks.push({kind:"list", items:[text]});
    } else blocks.push({kind:"paragraph", text});
  }
  return blocks;
}

export function declaredGarageServices(...values: (string | null | undefined)[]): string[] {
  const unique = new Map<string,string>();
  for (const value of values) {
    for (const item of publicGarageText(value).split(/[,;\n•]+/)) {
      const clean = item.replace(/^[-*]\s*/, "").replace(/\*\*([^*]+)\*\*/g, "$1").trim();
      if (clean && clean !== "[contact via la plateforme]") unique.set(clean.toLocaleLowerCase(), clean);
    }
  }
  return [...unique.values()];
}
