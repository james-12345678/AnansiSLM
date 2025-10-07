// Utility to generate PDF text-only from lesson content and personalized header
export type LessonSource = any;

// If you want to override logo, update this constant (user-provided Anansi logo)
const ANANSI_LOGO_URL = 'https://cdn.builder.io/api/v1/image/assets%2Ff6bf83c395454ad192e369c11728a6af%2F806a70269364460d94ce479c12d16163?format=webp&width=800';

const ensureScript = (src: string) => new Promise<void>((resolve, reject) => {
  const existing = Array.from(document.scripts).find(s => (s.src || '').includes(src));
  if (existing) return resolve();
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => resolve();
  s.onerror = () => reject(new Error(`Failed to load ${src}`));
  document.head.appendChild(s);
});

// Deep-collect text from arbitrary lesson payload to avoid missing nested fields
const collectText = (node: any, out: string[]) => {
  if (node == null) return;
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (trimmed) out.push(trimmed);
    return;
  }
  if (typeof node === 'number' || typeof node === 'boolean') {
    out.push(String(node));
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item) => collectText(item, out));
    return;
  }
  if (typeof node === 'object') {
    // Known keys to prioritize order
    const keysPriority = ['lessonTitle', 'title', 'sectionTitle', 'introduction', 'lessonOverview', 'summary', 'content', 'body'];
    for (const k of keysPriority) {
      if (k in node) collectText(node[k], out);
    }
    // then iterate remaining keys
    for (const k of Object.keys(node)) {
      if (keysPriority.includes(k)) continue;
      collectText(node[k], out);
    }
  }
};

export const buildPlainTextFromSource = (source: LessonSource, studentName?: string, phoneNumber?: string, poweredBy?: string) => {
  const headerLines: string[] = [];
  if (studentName) headerLines.push(`Student: ${studentName}`);
  if (phoneNumber) headerLines.push(`Phone: ${phoneNumber}`);
  if (poweredBy) headerLines.push(`Powered By: ${poweredBy}`);

  // Helper to build from known schema
  const buildFromKnownSchema = (src: any): string[] | null => {
    if (!src || typeof src !== 'object') return null;
    const base = (src && typeof src === 'object' && src.content && typeof src.content === 'object') ? src.content : src;
    const keys = Object.keys(base || {});
    const expected = ['lessonTitle','prerequisites','introduction','lessonOverview','learningObjectives','keyConcepts','contentOrder','examples','assessment','summary','keyTakeaways'];
    if (!expected.some(k => keys.includes(k))) return null;

    const out: string[] = [];
    const push = (s?: string) => { if (s && String(s).trim()) out.push(String(s).trim()); };

    push(base.lessonTitle || src.lessonTitle || src.title);
    if (Array.isArray(base.prerequisites) && base.prerequisites.length) {
      out.push('Prerequisites:');
      base.prerequisites.forEach((p: any, i: number) => out.push(`${i + 1}. ${String(p)}`));
    }
    push(base.introduction);
    push(base.lessonOverview);
    if (Array.isArray(base.learningObjectives) && base.learningObjectives.length) {
      out.push('Learning Objectives:');
      base.learningObjectives.forEach((o: any, i: number) => out.push(`${i + 1}. ${String(o)}`));
    }
    if (Array.isArray(base.keyConcepts) && base.keyConcepts.length) {
      out.push('Key Concepts:');
      base.keyConcepts.forEach((kc: any, i: number) => {
        const line = kc?.concept ? `${i + 1}. ${String(kc.concept)}` : `${i + 1}. Concept`;
        out.push(line);
        if (kc?.detailedExplanation) out.push(`- Explanation: ${String(kc.detailedExplanation)}`);
        if (kc?.realLifeConnections) out.push(`- Real-life: ${String(kc.realLifeConnections)}`);
      });
    }
    if (Array.isArray(base.contentOrder) && base.contentOrder.length) {
      out.push('Content Order:');
      base.contentOrder.forEach((co: any, i: number) => out.push(`${i + 1}. ${String(co)}`));
    }
    if (Array.isArray(base.examples) && base.examples.length) {
      out.push('Examples:');
      base.examples.forEach((ex: any, i: number) => {
        if (ex?.title) out.push(`${i + 1}. ${String(ex.title)}`);
        if (Array.isArray(ex?.steps)) {
          ex.steps.forEach((st: any, j: number) => {
            out.push(`- Step ${j + 1}: ${String(st)}`);
            // leave space for student to write under each step
            for (let b = 0; b < 3; b++) out.push(' ');
          });
        } else {
          // if no explicit steps, leave some blank lines for the example
          for (let b = 0; b < 3; b++) out.push('__________');
        }
        if (ex?.explanation) out.push(`- Explanation: ${String(ex.explanation)}`);
      });
    }
    if (base.assessment && typeof base.assessment === 'object') {
      const a = base.assessment;
      if (Array.isArray(a.formative) && a.formative.length) {
        out.push('Formative Assessment:');
        a.formative.forEach((q: any, i: number) => {
          if (q?.question) out.push(`${i + 1}. ${String(q.question)}`);
          const qtype = q?.type ? String(q.type).toLowerCase() : '';
          if (qtype === 'mcq' || qtype === 'problem') {
            out.push('- Answer:');
            for (let li = 0; li < 5; li++) out.push(' ');
            out.push('- Reason:');
            for (let li = 0; li < 5; li++) out.push(' ');
          } else if (q?.answerKey) out.push(`- Answer Key: ${String(q.answerKey)}`);
        });
      }
      if (Array.isArray(a.summative) && a.summative.length) {
        out.push('Summative Assessment:');
        a.summative.forEach((q: any, i: number) => {
          if (q?.question) out.push(`${i + 1}. ${String(q.question)}`);
          const qtype = q?.type ? String(q.type).toLowerCase() : '';
          if (qtype === 'mcq' || qtype === 'problem') {
            out.push('- Answer:');
            for (let li = 0; li < 5; li++) out.push(' ');
            out.push('- Reason:');
            for (let li = 0; li < 5; li++) out.push(' ');
          } else if (q?.answerKey) out.push(`- Answer Key: ${String(q.answerKey)}`);
        });
      }
    }
    if (base.summary) {
      out.push('Summary:');
      out.push(String(base.summary));
    }
    if (Array.isArray(base.keyTakeaways) && base.keyTakeaways.length) {
      out.push('Key Takeaways:');
      base.keyTakeaways.forEach((k: any, i: number) => out.push(`${i + 1}. ${String(k)}`));
    }

    return out;
  };

  const structured = buildFromKnownSchema(source) || (typeof source === 'object' && source ? buildFromKnownSchema((source as any).content) : null);
  let bodyLines: string[] = [];
  if (structured && structured.length) {
    bodyLines = structured;
  } else {
    const collected: string[] = [];
    collectText(source, collected);

    // Remove empty and duplicate lines and normalize
    const seen = new Set<string>();
    for (const part of collected) {
      const normalized = String(part).replace(/\s+/g, ' ').trim();
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        bodyLines.push(normalized);
      }
    }
  }

  // Do not include personalized header lines in the content pages — keep them only on the cover
  const plain = [...bodyLines].filter(Boolean).join('\n\n');
  return plain;
};

export const generateTextPdf = async (params: { source: LessonSource; filenameBase: string; studentName?: string; phoneNumber?: string; subject?: string; poweredBy?: string; }) => {
  const { source, filenameBase, studentName, phoneNumber, subject, poweredBy } = params;
  const plain = buildPlainTextFromSource(source, studentName, phoneNumber, poweredBy);
  console.log('pdfGenerator: plain preview', plain ? plain.slice(0, 500) : '<empty>');

  if (!plain || !plain.trim()) return false;

  // Try to use existing jsPDF if available
  let jsPDFCtor: any = (window as any).jsPDF || (window as any).jspdf?.jsPDF || (window as any).jspdf;
  if (!jsPDFCtor) {
    try {
      await ensureScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      jsPDFCtor = (window as any).jsPDF || (window as any).jspdf?.jsPDF || (window as any).jspdf;
    } catch (e) {
      console.warn('pdfGenerator: failed to load jsPDF', e);
      return false;
    }
  }

  const jsPDF = jsPDFCtor && (jsPDFCtor.jsPDF || jsPDFCtor) ? (jsPDFCtor.jsPDF || jsPDFCtor) : null;
  if (!jsPDF) return false;

  try {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
    const margin = 40;
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const contentWidth = pageW - margin * 2;

    // Cover page using AnansiAI theme colors (teal blue and green)
    // Teal blue: #0EA5A4 -> (14,165,164)
    // Green: #10B981 -> (16,185,129)
    try {
      // top stripe
      pdf.setFillColor(14, 165, 164);
      pdf.rect(0, pageH * 0.55, pageW, pageH * 0.45, 'F');
      // bottom stripe
      pdf.setFillColor(16, 185, 129);
      pdf.rect(0, 0, pageW, pageH * 0.35, 'F');
      // central white area for title
      pdf.setFillColor(255, 255, 255);
      const whiteH = pageH * 0.3;
      pdf.rect(pageW * 0.06, pageH * 0.36, pageW * 0.88, whiteH, 'F');
    } catch (e) {
      // fallback to neutral background
      pdf.setFillColor(245, 245, 247);
      pdf.rect(0, 0, pageW, pageH, 'F');
    }

    // Try to load Anansi logo from DOM or public assets
    const safeOrigin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : '';
    const defaultLogoUrl = safeOrigin ? `${safeOrigin}/favicon.svg` : '/favicon.svg';
    const findLogoUrl = () => {
      try {
        // Prefer explicit Anansi logo provided
        if (ANANSI_LOGO_URL) return ANANSI_LOGO_URL;
        const img = document.querySelector('img[alt*="Anansi"]') as HTMLImageElement | null;
        if (img && img.src) return img.src;
        const logo = document.querySelector('img[alt*="logo"]') as HTMLImageElement | null;
        if (logo && logo.src) return logo.src;
      } catch (e) {}
      return defaultLogoUrl;
    };

    const loadImageAsDataUrl = async (url: string) => {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) return null;
        const blob = await res.blob();

        // Prefer using createImageBitmap to avoid image onload/cors issues
        if (typeof createImageBitmap === 'function') {
          try {
            const bitmap = await createImageBitmap(blob);
            const canvas = document.createElement('canvas');
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;
            ctx.drawImage(bitmap, 0, 0);
            return canvas.toDataURL('image/png');
          } catch (e) {
            // fallback to ArrayBuffer->base64
          }
        }

        // Fallback: convert arrayBuffer to base64 data URL
        const buffer = await res.arrayBuffer();
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const b64 = btoa(binary);
        const mime = blob.type || 'image/png';
        return `data:${mime};base64,${b64}`;
      } catch (e) {
        console.warn('loadImageAsDataUrl error', e);
        return null;
      }
    };

    let logoDataUrl: string | null = null;
    try {
      const logoUrl = findLogoUrl();
      if (logoUrl && typeof fetch === 'function') {
        logoDataUrl = await loadImageAsDataUrl(logoUrl);
      }
    } catch (e) {
      console.warn('logo load failed', e);
      logoDataUrl = null;
    }

    // Place logo centered near top
    let y = pageH / 6;
    if (logoDataUrl) {
      try {
        const imgProps = (pdf as any).getImageProperties ? (pdf as any).getImageProperties(logoDataUrl) : null;
        const imgW = 120;
        const imgH = imgProps ? (imgProps.height * imgW) / imgProps.width : 40;
        pdf.addImage(logoDataUrl, 'PNG', (pageW - imgW) / 2, y - 20, imgW, imgH);
        y += imgH + 10;
      } catch (e) {
        // ignore logo placement errors
      }
    }

    // Cover page typography: use Georgia-like (times fallback)
    // Note: embedding Georgia proper requires a custom font file; using 'times' as a stable cross-platform fallback
    pdf.setFont('times', 'normal');
    pdf.setFontSize(28);

    const title = (source && (source.lessonTitle || source.title)) ? String(source.lessonTitle || source.title) : 'Lesson';
    // centered title
    const titleLines = (pdf as any).splitTextToSize ? (pdf as any).splitTextToSize(title, contentWidth) : [title];
    titleLines.forEach((ln: string) => {
      pdf.text(ln, pageW / 2, y, { align: 'center' });
      y += 34;
    });

    // Add italicized "Personalized Text Book" below title (Georgia-like italic) and nudge down
    pdf.setFont('times', 'italic');
    pdf.setFontSize(20);
    pdf.text('Personalized Text Book', pageW / 2, y + 20, { align: 'center' });
    y += 60;

    // Student details on cover (kept on cover only) - render in stacked centered blocks similar to template
    pdf.setFont('times', 'bold');
    pdf.setFontSize(20);
    if (studentName) pdf.text(String(studentName).toUpperCase(), pageW / 2, y, { align: 'center' });
    y += 30;

    pdf.setFont('times', 'normal');
    pdf.setFontSize(18);
    if (subject) pdf.text(String(subject).toUpperCase(), pageW / 2, y, { align: 'center' });
    y += 28;

    pdf.setFont('times', 'normal');
    pdf.setFontSize(16);
    if (phoneNumber) pdf.text(String(phoneNumber), pageW / 2, y, { align: 'center' });
    y += 24;

    // Small footer - change per request (handwriting-like not possible without custom font)
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Powered by Anansi AI', pageW / 2, pageH - 60, { align: 'center' });

    // Start body on next page
    pdf.addPage();

    // Render content with headings styled
    const lines = plain.split('\n\n');
    // Use Times New Roman for book-like appearance
    pdf.setFont('times', 'normal');
    const baseFontSize = 12;
    const headingFontSize = 14;
    pdf.setFontSize(baseFontSize);

    let cursorY = margin + 10;
    const lineHeight = Math.round(baseFontSize * 1.6); // increased spacing

    for (let i = 0; i < lines.length; i++) {
      const block = (lines[i] || '').trim();
      if (!block) { cursorY += 8; continue; }

      const firstLine = block.split('\n')[0].trim();
      // treat headings: short lines ending with ':' or explicit section headers
      const isExplicitHeading = /^(Learning Objectives:|Content:|Key Takeaways:|Summary:|Introduction|Lesson Overview|Prerequisites:|Key Concepts:|Content Order:|Examples:|Assessment:|Formative Assessment:|Summative Assessment:)$/i.test(firstLine);
      const isShort = firstLine.length <= 80 && /^[A-Z0-9\s\-]+$/.test(firstLine);

      if (isExplicitHeading || isShort) {
        pdf.setFont('times', 'bold');
        pdf.setFontSize(headingFontSize);
        const hLines = (pdf as any).splitTextToSize(firstLine, contentWidth);
        for (const hl of hLines) {
          if (cursorY + lineHeight > pageH - margin) { pdf.addPage(); cursorY = margin + 10; }
          pdf.text(hl, margin, cursorY);
          cursorY += lineHeight;
        }
        // render rest of block
        const rest = block.split('\n').slice(1).join('\n') || '';
        if (rest.trim()) {
          pdf.setFont('times', 'normal');
          pdf.setFontSize(baseFontSize);
          const pLines = (pdf as any).splitTextToSize(rest, contentWidth);
          for (const pl of pLines) {
            if (cursorY + lineHeight > pageH - margin) { pdf.addPage(); cursorY = margin + 10; }
            const trimmed = pl.trim();
            if (/^[\-\u2022]\s+/.test(trimmed)) {
              pdf.text('\u2022', margin + 6, cursorY);
              pdf.text(trimmed.replace(/^[\-\u2022]\s+/, ''), margin + 18, cursorY);
            } else {
              pdf.text(pl, margin, cursorY);
            }
            if (trimmed.endsWith('?')) cursorY += lineHeight + 28; else cursorY += lineHeight;
          }
        }
        cursorY += 10;
        continue;
      }

      // Regular paragraph/list block
      pdf.setFont('times', 'normal');
      pdf.setFontSize(baseFontSize);
      const pLines = (pdf as any).splitTextToSize(block, contentWidth);
      for (const pl of pLines) {
        if (cursorY + lineHeight > pageH - margin) { pdf.addPage(); cursorY = margin + 10; }
        const trimmed = pl.trim();
        if (/^[\-]\s+/.test(trimmed)) {
          pdf.text('\u2022', margin + 6, cursorY);
          pdf.text(trimmed.replace(/^[\-]\s+/, ''), margin + 18, cursorY);
        } else {
          pdf.text(pl, margin, cursorY);
        }
        if (trimmed.endsWith('?')) cursorY += lineHeight + 28; else cursorY += lineHeight;
      }
      cursorY += 12;
    }

    pdf.save(`${filenameBase}.pdf`);
    return true;
  } catch (e) {
    console.warn('pdfGenerator: jsPDF generation failed', e);
    return false;
  }
};
