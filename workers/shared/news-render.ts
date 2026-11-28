// HTML rendering helpers for the public news worker. Posts are plain markdown
// (headings, paragraphs, bold/italic, links, images, lists, blockquote, hr,
// code) — enough to render the existing 21 posts without a heavy MDX pipeline.

export const LANGS = ['en', 'fr', 'de', 'es', 'pt', 'ar', 'it', 'ru', 'pl', 'nl', 'sv', 'no', 'el', 'fi', 'da'];

// Hero heading + subtitle per locale (mirrors src/i18n/generated/pages/news.ts).
export const NEWS_UI: Record<string, { title: string; subtitle: string }> = {
  en: {
    title: 'News',
    subtitle: 'The latest from Workvigor — product launches, company updates, and workwear guides',
  },
  fr: {
    title: 'Actualités',
    subtitle:
      'Les dernières nouvelles de Workvigor — lancements de produits, actualités et guides de vêtements de travail',
  },
  de: {
    title: 'Neuigkeiten',
    subtitle: 'Aktuelles von Workvigor – Produkteinführungen, Unternehmensupdates und Ratgeber zu Arbeitskleidung',
  },
  es: {
    title: 'Noticias',
    subtitle: 'Las últimas novedades de Workvigor — lanzamientos, actualizaciones y guías de ropa de trabajo',
  },
  pt: {
    title: 'Notícias',
    subtitle:
      'O mais recente da Workvigor — lançamentos de produtos, atualizações e guias de vestuário de trabalho',
  },
  ar: {
    title: 'الأخبار',
    subtitle: 'آخر المستجدات من Workvigor — إطلاق المنتجات، تحديثات الشركة، وأدلة ملابس العمل',
  },
  it: {
    title: 'Novità',
    subtitle: 'Ultime notizie da Workvigor – lanci prodotto, aggiornamenti aziendali e guide sul vestiario da lavoro',
  },
  ja: { title: 'ニュース', subtitle: 'Workvigorからの最新情報 — 製品発表、会社情報、作業服ガイド' },
  ko: { title: '뉴스', subtitle: 'Workvigor의 최신 소식 — 제품 출시, 회사 업데이트, 작업복 가이드' },
  ru: {
    title: 'Новости',
    subtitle: 'Последние новости Workvigor — запуски продуктов, обновления компании и руководства по рабочей одежде',
  },
  pl: {
    title: 'Aktualności',
    subtitle: 'Najnowsze wiadomości od Workvigor – premiery produktów, aktualizacje firmy i poradniki dotyczące odzieży roboczej',
  },
  nl: {
    title: 'Nieuws',
    subtitle:
      'Het laatste nieuws van Workvigor – productlanceringen, bedrijfsupdates en gidsen over werkkleding',
  },
  sv: {
    title: 'Nyheter',
    subtitle:
      'Senaste nyheterna från Workvigor – produktlanseringar, företagsuppdateringar och guider om arbetskläder',
  },
  no: {
    title: 'Nyheter',
    subtitle:
      'Siste nytt fra Workvigor – produktlanseringer, bedriftsoppdateringer og guider om arbeidsklær',
  },
  el: {
    title: 'Νέα',
    subtitle:
      'Τα τελευταία νέα από την Workvigor – κυκλοφορίες προϊόντων, εταιρικές ενημερώσεις και οδηγοί για ρούχα εργασίας',
  },
  tr: {
    title: 'Haberler',
    subtitle: "Workvigor'dan en son haberler – ürün lansmanları, şirket güncellemeleri ve iş kıyafeti rehberleri",
  },
  fi: {
    title: 'Uutiset',
    subtitle: 'Uusimmat Workvigorilta — tuotelanseeraukset, yrityspäivitykset ja työpuku-oppaat',
  },
  cs: {
    title: 'Novinky',
    subtitle: 'Nejnovější ze Workvigor — uvedení produktů, aktualizace společnosti a průvodci pracovním oblečením',
  },
  da: {
    title: 'Nyheder',
    subtitle: 'Det seneste fra Workvigor — produktlanceringer, virksomhedsopdateringer og guides om arbejdstøj',
  },
  ro: {
    title: 'Noutăți',
    subtitle:
      'Cele mai recente de la Workvigor — lansări de produse, actualizări ale companiei și ghiduri de echipament de lucru',
  },
  th: {
    title: 'ข่าวสาร',
    subtitle: 'ข่าวสารล่าสุดจาก Workvigor — การเปิดตัวสินค้า อัปเดตบริษัท และคู่มือเสื้อผ้าทำงาน',
  },
};

export function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

function inline(text: string): string {
  return text
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, '<a href="$2">$1</a>')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '');
}

export interface MarkdownResult {
  html: string;
  safeLinks: { href: string; text: string }[];
}

// NOTE: links are intentionally returned for the llms/`markdown`-flavored
// endpoints; `renderMarkdown` itself just produces HTML.
export function renderMarkdown(md: string): MarkdownResult {
  const safeLinks: { href: string; text: string }[] = [];
  const lines = String(md ?? '').split(/\r?\n/);
  const out: string[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let listTag = 'ul';
  let code: string[] | null = null;

  const flushPara = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join(' '))}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      out.push(`<${listTag}>${list.map((li) => `<li>${li}</li>`).join('')}</${listTag}>`);
      list = [];
    }
  };

  for (const raw of lines) {
    if (code !== null) {
      if (raw.trim().startsWith('```')) {
        out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
        code = null;
      } else code.push(raw);
      continue;
    }
    const line = raw.trim();

    if (line.startsWith('```')) {
      flushPara();
      flushList();
      code = [];
      continue;
    }
    if (/^#{1,6}\s/.test(line)) {
      flushPara();
      flushList();
      const level = line.match(/^#+/)![0].length;
      out.push(`<h${level}>${inline(line.replace(/^#+\s*/, ''))}</h${level}>`);
      continue;
    }
    if (/^(>+\s?)/.test(line)) {
      flushPara();
      flushList();
      out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }
    if (line === '---' || line === '***' || line === '___') {
      flushPara();
      flushList();
      out.push('<hr />');
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      flushPara();
      if (listTag !== 'ul') {
        flushList();
        listTag = 'ul';
      }
      list.push(inline(line.replace(/^[-*+]\s+/, '')));
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      flushPara();
      if (listTag !== 'ol') {
        flushList();
        listTag = 'ol';
      }
      list.push(inline(line.replace(/^\d+\.\s+/, '')));
      continue;
    }
    if (line === '') {
      flushPara();
      flushList();
      continue;
    }
    para.push(raw.trim());
  }
  flushPara();
  flushList();
  if (code !== null) out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);

  return { html: out.join('\n'), safeLinks };
}

export function sanitizeUrl(u: string): string {
  const s = String(u ?? '').trim();
  if (/^(https?:|mailto:|tel:)/.test(s) || s.startsWith('/')) return s;
  return '';
}

export function toSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export const categorySlug = toSlug;
export const tagSlug = toSlug;

export function readingTime(body: string): number {
  const words = (body || '').trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.round(words / 200));
}

export function excerptFromBody(body: string, len = 200): string {
  const text = (body || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*`_>[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > len ? text.slice(0, len).trimEnd() + '…' : text;
}

export function formatDate(d: Date, lang = 'en'): string {
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : lang, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function isoDate(d: Date): string {
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}
