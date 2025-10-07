import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ChevronDown, Play, BookOpen, CheckSquare } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import axiosClient from "@/services/axiosClient";
import { generateTextPdf } from "@/lib/pdfGenerator";

interface LessonContentProps {
  content: unknown;
  lessonId?: number | string;
}

function normalizeContent(input: unknown): any | null {
  if (!input) return null;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return { introduction: input };
      }
    }
    return { introduction: input };
  }
  return input as any;
}

type CardVariant = "default" | "assessment" | "example" | "key-takeaway";

type LessonCard = {
  id?: string;
  title: string;
  content: string | string[];
  order?: number;
  type?: string;
  quizLink?: string;
};

export const StructuredLessonContent: React.FC<LessonContentProps> = ({ content, lessonId }) => {
  const data = normalizeContent(content);
  if (!data || typeof data !== "object") return null;

  const c = data as any;

  const [answers, setAnswers] = useState<Record<string, { answer?: string; reason?: string }>>({});
  const [generalAnswer, setGeneralAnswer] = useState<string>("");
  const [submitted, setSubmitted] = useState<boolean>(false);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const handleSubmit = () => {
    const payload = { answers, generalAnswer };
    console.log("Submitted assessment answers:", payload);
    setSubmitted(true);
  };

  const toggleExpanded = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const openQuiz = (card: LessonCard) => {
    if (card.quizLink) {
      // Prefer real navigation when link provided
      window.open(card.quizLink, "_blank");
      return;
    }
    // Fallback: emit an event or open simple modal / alert
    // Keep behaviour minimal and accessible
    window.alert(`Open quiz for: ${card.title}`);
  };




  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  // Personalized Book dialog state
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [poweredBy, setPoweredBy] = useState('');
  const [personalizeLoading, setPersonalizeLoading] = useState(false);

  const generatePersonalizedPdf = async () => {
    setPersonalizeLoading(true);
    const filenameBase = (String(c.lessonTitle || 'lesson') || 'lesson').replace(/[\\/:*?"<>|]/g, '').slice(0, 120);

    const sections: string[] = [];

    // If lessonId provided, try fetching latest lesson data from API
    let source: any = c;
    if (lessonId) {
      try {
        const resp = await axiosClient.get(`/api/lessons/${lessonId}`);
        if (resp && resp.data) {
          const payload = resp.data && (resp.data.data ?? resp.data);
          source = normalizeContent(payload) || payload;
          console.log('Fetched lesson payload for PDF:', payload);
        }
      } catch (e) {
        console.warn('Failed to fetch lesson from API, falling back to provided content', e);
      }
    }

    // Support multiple backend content shapes:
    // - structured: lessonTitle, introduction, cards[], etc.
    // - raw HTML in source.content
    // - plain text in source.content
    try {
      if (source.lessonTitle) sections.push(`<h1 class=\"pdf-h1\">${escapeHtml(String(source.lessonTitle))}</h1>`);

      // If backend returned a raw content field (HTML or text), prefer that for fidelity
      if (source.content) {
        const raw = source.content;
        if (typeof raw === 'string') {
          const trimmed = raw.trim();
          if (trimmed.startsWith('<')) {
            // Assume HTML string — inject directly (sanitize minimal by wrapping)
            sections.push(`<div class=\"pdf-html-content\">${trimmed}</div>`);
          } else {
            // Plain text — keep paragraphs
            sections.push(`<div class=\"pdf-plain-content\"><p class=\"pdf-p\">${escapeHtml(String(trimmed))}</p></div>`);
          }
        } else if (typeof raw === 'object') {
          // If content is JSON structure, merge into source for existing mapping
          try { source = { ...source, ...(raw as any) }; } catch {}
        }
      }

      if (source.introduction) sections.push(`<h2 class=\"pdf-h2\">Introduction</h2><p class=\"pdf-p\">${escapeHtml(String(source.introduction))}</p>`);
      if (source.lessonOverview) sections.push(`<h2 class=\"pdf-h2\">Lesson Overview</h2><p class=\"pdf-p\">${escapeHtml(String(source.lessonOverview))}</p>`);
      if (Array.isArray(source.prerequisites) && source.prerequisites.length) sections.push(`<h2 class=\"pdf-h2\">Prerequisites</h2><ul class=\"pdf-ul\">${source.prerequisites.map((p: any) => `<li>${escapeHtml(String(p))}</li>`).join('')}</ul>`);
      if (Array.isArray(source.learningObjectives) && source.learningObjectives.length) sections.push(`<h2 class=\"pdf-h2\">Learning Objectives</h2><ul class=\"pdf-ul\">${source.learningObjectives.map((o: any) => `<li>${escapeHtml(String(o))}</li>`).join('')}</ul>`);

      if (Array.isArray(source.keyConcepts) && source.keyConcepts.length) {
        sections.push(`<h2 class=\"pdf-h2\">Key Concepts</h2>`);
        source.keyConcepts.forEach((kc: any, idx: number) => {
          const title = escapeHtml(String(kc.concept || `Concept ${idx + 1}`));
          const parts: string[] = [];
          if (kc.detailedExplanation) parts.push(`<p class=\"pdf-p\"><strong>Explanation:</strong> ${escapeHtml(String(kc.detailedExplanation))}</p>`);
          if (kc.realLifeConnections) parts.push(`<p class=\"pdf-p\"><strong>Real-life:</strong> ${escapeHtml(String(kc.realLifeConnections))}</p>`);
          sections.push(`<div class=\"pdf-card\"><h3 class=\"pdf-h3\">${title}</h3>${parts.join('')}</div>`);
        });
      }

      if (Array.isArray(source.contentOrder) && source.contentOrder.length) sections.push(`<h2 class=\"pdf-h2\">Content Order</h2><ol class=\"pdf-ul\">${source.contentOrder.map((it: any) => `<li>${escapeHtml(String(it))}</li>`).join('')}</ol>`);

      if (Array.isArray(source.examples) && source.examples.length) {
        sections.push(`<h2 class=\"pdf-h2\">Examples</h2>`);
        source.examples.forEach((ex: any, idx: number) => {
          const title = escapeHtml(String(ex.title || `Example ${idx + 1}`));
          const items: string[] = [];
          if (Array.isArray(ex.steps)) items.push(`<ol class=\"pdf-ul\">${ex.steps.map((s: any) => `<li>${escapeHtml(String(s))}</li>`).join('')}</ol>`);
          if (ex.explanation) items.push(`<p class=\"pdf-p\"><strong>Explanation:</strong> ${escapeHtml(String(ex.explanation))}</p>`);

          // Add blank underline spaces under each point for student to write answers (3 lines per step)
          const blanks: string[] = [];
          if (Array.isArray(ex.steps) && ex.steps.length) {
            ex.steps.forEach(() => {
              for (let b = 0; b < 3; b++) blanks.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
            });
          } else {
            for (let b = 0; b < 3; b++) blanks.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
          }

          sections.push(`<div class=\"pdf-card\"><h3 class=\"pdf-h3\">${title}</h3>${items.join('')}${blanks.join('')}</div>`);
        });
      }

      if (source.assessment && typeof source.assessment === 'object') {
        const a = source.assessment;
        if (Array.isArray(a.formative) && a.formative.length) {
          sections.push(`<h2 class=\"pdf-h2\">Formative Assessment</h2>`);
          a.formative.forEach((q: any, i: number) => {
            const lines: string[] = [];
            if (q.question) lines.push(`<p class=\"pdf-p\"><strong>Q${i+1}:</strong> ${escapeHtml(String(q.question))}</p>`);
            const qtype = q.type ? String(q.type).toLowerCase() : '';
            if (q.type) lines.push(`<p class=\"pdf-p\"><em>Type:</em> ${escapeHtml(String(q.type))}</p>`);

            // For MCQ and problem types render ruled lines (5 answer + 5 reason)
            if (qtype === 'mcq' || qtype === 'problem') {
              lines.push(`<div class=\"pdf-blank-block\"><div class=\"pdf-label\">Answer:</div>`);
              for (let li = 0; li < 5; li++) {
                lines.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
              }
              lines.push(`<div class=\"pdf-label\">Reason:</div>`);
              for (let li = 0; li < 5; li++) {
                lines.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
              }
              lines.push(`</div>`);
            } else {
              if (q.answerKey) lines.push(`<p class=\"pdf-p\"><em>Answer Key:</em> ${escapeHtml(String(q.answerKey))}</p>`);
            }

            sections.push(lines.join(''));
          });
        }
        if (Array.isArray(a.summative) && a.summative.length) {
          sections.push(`<h2 class=\"pdf-h2\">Summative Assessment</h2>`);
          a.summative.forEach((q: any, i: number) => {
            const lines: string[] = [];
            if (q.question) lines.push(`<p class=\"pdf-p\"><strong>Q${i+1}:</strong> ${escapeHtml(String(q.question))}</p>`);
            const qtype = q.type ? String(q.type).toLowerCase() : '';
            if (q.type) lines.push(`<p class=\"pdf-p\"><em>Type:</em> ${escapeHtml(String(q.type))}</p>`);

            if (qtype === 'mcq' || qtype === 'problem') {
              lines.push(`<div class=\"pdf-blank-block\"><div class=\"pdf-label\">Answer:</div>`);
              for (let li = 0; li < 5; li++) {
                lines.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
              }
              lines.push(`<div class=\"pdf-label\">Reason:</div>`);
              for (let li = 0; li < 5; li++) {
                lines.push(`<div class=\"pdf-line\" aria-hidden=\"true\"></div>`);
              }
              lines.push(`</div>`);
            } else {
              if (q.answerKey) lines.push(`<p class=\"pdf-p\"><em>Answer Key:</em> ${escapeHtml(String(q.answerKey))}</p>`);
            }

            sections.push(lines.join(''));
          });
        }
      }

      if (source.summary) sections.push(`<h2 class=\"pdf-h2\">Summary</h2><p class=\"pdf-p\">${escapeHtml(String(source.summary))}</p>`);
      if (Array.isArray(source.keyTakeaways) && source.keyTakeaways.length) sections.push(`<h2 class=\"pdf-h2\">Key Takeaways</h2><ul class=\"pdf-ul\">${source.keyTakeaways.map((k: any) => `<li>${escapeHtml(String(k))}</li>`).join('')}</ul>`);
    } catch (mapErr) {
      console.warn('Error mapping lesson content for PDF, will attempt raw content fallback', mapErr);
    }

    const css = `
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
      .pdf-root{font-family:Inter, Arial, Helvetica, sans-serif;color:#111827;padding:28px;}
      .pdf-h1{font-size:22px;font-weight:700;margin:0 0 12px 0}
      .pdf-h2{font-size:16px;font-weight:700;margin:18px 0 8px 0}
      .pdf-h3{font-size:14px;font-weight:600;margin:8px 0 6px 0}
      .pdf-p{margin:0 0 10px 0;line-height:1.45}
      .pdf-ul{margin:6px 0 12px 18px}
      .pdf-card{margin-bottom:12px}
      .pdf-blank-block{margin:12px 0}
      .pdf-label{font-weight:600;margin-top:8px;margin-bottom:6px}
      .pdf-line{border-bottom:1px solid #e5e7eb;height:18px;margin:6px 0}
      .pdf-space{height:110px}
      .pdf-space.small{height:54px}
      /* Book-like layout */
      .pdf-root { max-width: 794pt; margin: 0 auto; }
      .pdf-page-break { page-break-after: always; }
    `;

    const htmlString = `<div class="pdf-root">${sections.join('\n')}</div>`;

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    // Match A4 width at 96dpi for reliable rendering
    container.style.width = '794px';
    container.style.background = '#fff';
    container.style.color = '#111827';
    container.style.boxSizing = 'border-box';
    container.style.padding = '0';
    container.innerHTML = `<style>${css}</style>${htmlString}`;
    // Sanitize generated HTML: remove any explicit Type labels and replace small ruled lines with reserved space blocks
    container.innerHTML = container.innerHTML.replace(/<p class=\"pdf-p\"><em>Type:[\s\S]*?<\/p>/g, '');
    container.innerHTML = container.innerHTML.replace(/<div class=\"pdf-line\"[^>]*><\/div>/g, '<div class=\"pdf-space\"></div>');
    // Also replace any remaining groups of multiple small lines inside a blank-block with a single space block
    container.innerHTML = container.innerHTML.replace(/<div class=\"pdf-blank-block\">[\s\S]*?<\/div>/g, function(m){
      // keep labels but replace lines with one space
      const labelReplaced = m.replace(/<div class=\"pdf-line\"[^>]*><\/div>/g, '<div class=\"pdf-space\"></div>');
      return labelReplaced;
    });
    document.body.appendChild(container);

    const ensureScript = (src: string) => new Promise<void>((resolve, reject) => {
      const existing = Array.from(document.scripts).find(s => (s.src || '').includes(src));
      if (existing) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });

    // Short path: generate text-based PDF directly from fetched content (no DOM capture).
    const tryTextPdf = async (): Promise<boolean> => {
      try {
        // Build readable plain text from structured source and ensure personalized header is present
        const headerLines: string[] = [];
        if (studentName) headerLines.push(`Student: ${studentName}`);
        if (subjectName) headerLines.push(`Subject: ${subjectName}`);
        if (phoneNumber) headerLines.push(`Phone: ${phoneNumber}`);
        if (poweredBy) headerLines.push(`Powered By: ${poweredBy}`);

        const bodyLines: string[] = [];
        const push = (s: string | undefined) => { if (s && String(s).trim()) bodyLines.push(String(s).trim()); };

        if (source && typeof source === 'object') {
          push(source.lessonTitle);
          push(source.introduction);
          push(source.lessonOverview);
          if (Array.isArray(source.learningObjectives)) {
            bodyLines.push('Learning Objectives:');
            source.learningObjectives.forEach((o: any, i: number) => bodyLines.push(`${i+1}. ${String(o)}`));
          }

          if (Array.isArray(source.cards) && source.cards.length) {
            bodyLines.push('Content:');
            source.cards.forEach((card: any, idx: number) => {
              const t = card.title || `Card ${idx+1}`;
              bodyLines.push(`- ${t}`);
              if (Array.isArray(card.content)) {
                card.content.forEach((it: any) => bodyLines.push(`  • ${String(it)}`));
              } else if (card.content) {
                // strip HTML if needed
                if (typeof card.content === 'string' && card.content.trim().startsWith('<')) {
                  const tmp = document.createElement('div'); tmp.innerHTML = card.content; bodyLines.push(tmp.textContent || tmp.innerText || card.content);
                } else {
                  bodyLines.push(String(card.content));
                }
              }
            });
          }

          push(source.summary);
          if (Array.isArray(source.keyTakeaways)) {
            bodyLines.push('Key Takeaways:');
            source.keyTakeaways.forEach((k: any, i: number) => bodyLines.push(`${i+1}. ${String(k)}`));
          }

          // If backend included a raw content string, append its text fallback
          if (source.content && typeof source.content === 'string') {
            const tmp = document.createElement('div'); tmp.innerHTML = source.content; const text = tmp.textContent || tmp.innerText || source.content;
            if (text && text.trim()) bodyLines.push(text.trim());
          }
        } else {
          // Fallback: use assembled HTML sections converted to text
          const tmp = document.createElement('div'); tmp.innerHTML = sections.join('\n\n');
          const text = tmp.textContent || tmp.innerText || '';
          if (text) bodyLines.push(text.trim());
        }

        const plain = [...headerLines, '', ...bodyLines].filter(Boolean).join('\n\n');
        if (!plain || plain.trim().length === 0) return false;

        await ensureScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        const jspdfLib = (window as any).jspdf || (window as any).jsPDF || (window as any).jspdf;
        const jsPDF = jspdfLib && (jspdfLib.jsPDF || jspdfLib) ? (jspdfLib.jsPDF || jspdfLib) : null;
        if (!jsPDF) return false;

        const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
        const margin = 40;
        const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
        pdf.setFontSize(12);

        // splitTextToSize may be on prototype or instance
        const splitText = (pdf as any).splitTextToSize ? (text: string) => (pdf as any).splitTextToSize(text, pageWidth) : (text: string) => [text];
        const lines: string[] = splitText(plain);

        let cursorY = margin + 12;
        const lineHeight = 14;
        for (let i = 0; i < lines.length; i++) {
          if (cursorY + lineHeight > pdf.internal.pageSize.getHeight() - margin) {
            pdf.addPage();
            cursorY = margin + 12;
          }
          pdf.text(String(lines[i]), margin, cursorY);
          cursorY += lineHeight;
        }

        pdf.save(`${filenameBase}.pdf`);
        return true;
      } catch (e) {
        console.warn('text-pdf failed', e);
        return false;
      }
    };

    let didSave = false;

    // Try the extracted pdf generator first (internal unit-tested path)
    try {
      const ok = await generateTextPdf({ source, filenameBase, studentName, phoneNumber, subject: subjectName, poweredBy });
      if (ok) {
        didSave = true;
      } else {
        // fallback to inline tryTextPdf as secondary option
        const ok2 = await tryTextPdf();
        if (ok2) didSave = true;
      }
    } catch (e) {
      console.warn('generateTextPdf failed', e);
    }

    try {
      // Primary: html2pdf (only if text-only didn't succeed)
      if (!didSave) {
        if (!(window as any).html2pdf) {
          await ensureScript('https://unpkg.com/html2pdf.js@0.9.3/dist/html2pdf.bundle.min.js');
        }
        const html2pdf = (window as any).html2pdf;
        if (html2pdf) {
          await new Promise<void>((resolve, reject) => {
            try {
              html2pdf()
                .set({
                  margin: [16, 12],
                  filename: `${filenameBase}.pdf`,
                  image: { type: 'jpeg', quality: 0.98 },
                  html2canvas: { scale: 2, useCORS: true, logging: false },
                  jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' },
                })
                .from(container)
                .save()
                .then(() => resolve())
                .catch((err: any) => reject(err));
            } catch (err) {
              reject(err);
            }
          });
          didSave = true;
        }
      }
    } catch (primaryErr) {
      console.warn('html2pdf primary attempt failed', primaryErr);
    }

    // Fallback: jsPDF + html2canvas slicing to A4 pages
    if (!didSave) {
      try {
        if (!(window as any).html2canvas) await ensureScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
        if (!(window as any).jspdf) await ensureScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');

        const html2canvas = (window as any).html2canvas;
        const jspdfLib = (window as any).jspdf || (window as any).jsPDF;
        const { jsPDF } = jspdfLib || {};
        if (!html2canvas || !jsPDF) throw new Error('Fallback libraries not available');

        const canvas: HTMLCanvasElement = await html2canvas(container, { scale: 2, useCORS: true, logging: false });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);

        const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = imgWidth / pdfWidth;
        const renderedImgHeight = imgHeight / ratio;

        if (renderedImgHeight <= pdfHeight) {
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, renderedImgHeight);
          pdf.save(`${filenameBase}.pdf`);
        } else {
          const pageCanvas = document.createElement('canvas');
          const pageCtx = pageCanvas.getContext('2d')!;
          const sliceHeight = Math.floor((pdfHeight * canvas.width) / pdfWidth);
          pageCanvas.width = canvas.width;
          pageCanvas.height = sliceHeight;

          let position = 0;
          let pageIndex = 0;
          while (position < canvas.height) {
            pageCtx.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
            pageCtx.drawImage(canvas, 0, position, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
            const pageData = pageCanvas.toDataURL('image/jpeg', 0.95);
            if (pageIndex > 0) pdf.addPage();
            pdf.addImage(pageData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            position += sliceHeight;
            pageIndex++;
          }
          pdf.save(`${filenameBase}.pdf`);
        }

        didSave = true;
      } catch (fallbackErr) {
        console.warn('Fallback generation failed', fallbackErr);
      }
    }

    if (!didSave) {
      console.error('All PDF generation methods failed');
      window.alert('Failed to generate personalized PDF.');
    }

    try { if (container && container.parentNode) document.body.removeChild(container); } catch {}
    setPersonalizeLoading(false);
    setPersonalizeOpen(false);
  };

  const inferVariant = (card: LessonCard): CardVariant => {
    if (card.type) {
      const t = card.type.toLowerCase();
      if (t.includes("assess") || t.includes("quiz")) return "assessment";
      if (t.includes("example") || t.includes("example")) return "example";
      if (t.includes("takeaway") || t.includes("key")) return "key-takeaway";
    }
    const title = (card.title || "").toLowerCase();
    if (title.includes("assessment") || title.includes("quiz")) return "assessment";
    if (title.includes("example")) return "example";
    if (title.includes("takeaway") || title.includes("key")) return "key-takeaway";
    return "default";
  };

  const renderCardContent = (card: LessonCard, isExpanded: boolean) => {
    if (Array.isArray(card.content)) {
      const items = card.content as string[];
      const visible = isExpanded ? items : items.slice(0, 3);
      return (
        <ul className="list-disc pl-5 space-y-1 text-[13px]">
          {visible.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
          {!isExpanded && items.length > 3 && <li className="text-sm text-muted-foreground">...and {items.length - 3} more</li>}
        </ul>
      );
    }

    const text = (card.content ?? "").toString();
    if (isExpanded) {
      return <p className="text-[13px] whitespace-pre-line">{text}</p>;
    }
    const snippet = text.length > 240 ? text.slice(0, 240).trimEnd() + "..." : text;
    return <p className="text-[13px] whitespace-pre-line">{snippet}</p>;
  };

  // Render cards in grid when provided
  if (Array.isArray(c.cards) && c.cards.length > 0) {
    const cards: LessonCard[] = c.cards.map((raw: any, i: number) => ({
      id: raw.id ?? `${i}`,
      title: raw.title ?? `Card ${i + 1}`,
      content: raw.content ?? "",
      order: raw.order,
      type: raw.type,
      quizLink: raw.quizLink,
    }));

    cards.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return (
      <section aria-labelledby="lesson-title" className="space-y-6">
        {c.lessonTitle && (
          <h1 id="lesson-title" className="text-2xl font-bold">{c.lessonTitle}</h1>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const id = card.id ?? card.title;
            const isExpanded = !!expanded[id];
            const variant = inferVariant(card);

            return (
              <Card key={id} className={cn("relative overflow-hidden")}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-[15px]">{card.title}</CardTitle>
                      <div className="text-xs text-muted-foreground mt-1">
                        {variant === "assessment" && (
                          <span className="inline-flex items-center gap-1"><CheckSquare size={14} /> Assessment</span>
                        )}
                        {variant === "example" && (
                          <span className="inline-flex items-center gap-1"><BookOpen size={14} /> Example</span>
                        )}
                        {variant === "key-takeaway" && (
                          <span className="inline-flex items-center gap-1"><Play size={14} /> Key takeaway</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {variant === "assessment" && (
                        <Button size="sm" onClick={() => openQuiz(card)}>
                          Take Quiz
                        </Button>
                      )}

                      <button
                        aria-expanded={isExpanded}
                        aria-controls={`card-content-${id}`}
                        onClick={() => toggleExpanded(id)}
                        className="p-2 rounded hover:bg-gray-100"
                      >
                        <ChevronDown className={cn("transition-transform", isExpanded && "rotate-180")} />
                      </button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent id={`card-content-${id}`}>{renderCardContent(card, isExpanded)}</CardContent>

                {/* Inline actions and quick links */}
                <div className="flex items-center justify-end p-4 pt-0 gap-2">
                  {variant === "key-takeaway" && (
                    <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(card.title)}>
                      Copy takeaways
                    </Button>
                  )}

                  {/* Quick expand to full lesson (scroll) */}
                  <Button size="sm" variant="link" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                    Go to top
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Personalized Book trigger */}
        <div className="flex items-center justify-end gap-2 pt-4">
          <Dialog open={personalizeOpen} onOpenChange={setPersonalizeOpen}>
            <DialogTrigger asChild>
              <Button variant="link" className="text-sm">Personalized Text Book</Button>
            </DialogTrigger>

            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Personalize your book</DialogTitle>
                <DialogDescription>Enter student details to include on the exported PDF.</DialogDescription>
              </DialogHeader>

              <div className="space-y-3 mt-2">
                <label className="block text-sm font-medium">Student Name</label>
                <input className="w-full p-2 border rounded" value={studentName} onChange={(e) => setStudentName(e.target.value)} />

                <label className="block text-sm font-medium">Phone Number</label>
                <input className="w-full p-2 border rounded" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />

                <label className="block text-sm font-medium">Subject</label>
                <input className="w-full p-2 border rounded" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />

                <label className="block text-sm font-medium">Powered By (Institution)</label>
                <input className="w-full p-2 border rounded" value={poweredBy} onChange={(e) => setPoweredBy(e.target.value)} />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setPersonalizeOpen(false)}>Cancel</Button>
                <Button onClick={generatePersonalizedPdf} disabled={personalizeLoading}>
                  {personalizeLoading ? 'Generating...' : 'Download'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

      </section>
    );
  }

  // Fallback to original structured rendering for other keys
  return (
    <div className="space-y-8 lesson-content text-[12pt]" style={{ fontFamily: '"Times New Roman", serif' }}>
      {/* Title */}
      {c.lessonTitle && <h1 className="text-[14pt] font-bold">{c.lessonTitle}</h1>}

      {/* Introduction */}
      {c.introduction && (
        <section>
          <h2 className="text-[14pt] font-semibold">Introduction</h2>
          <p className="text-[12pt] text-gray-700 whitespace-pre-line">{c.introduction}</p>
        </section>
      )}

      {/* ... keep the rest of the existing structured rendering... */}

      {/* Prerequisites */}
      {Array.isArray(c.prerequisites) && c.prerequisites.length > 0 && (
        <section>
          <h2 className="text-[14pt] font-semibold">Prerequisites</h2>
          <ul className="list-disc pl-6">
            {c.prerequisites.map((p: string, i: number) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Lesson Overview */}
      {c.lessonOverview && (
        <section>
          <h2 className="text-[14pt] font-semibold">Lesson Overview</h2>
          <p className="text-[12pt] text-gray-700 whitespace-pre-line">{c.lessonOverview}</p>
        </section>
      )}

      {/* Learning Objectives */}
      {Array.isArray(c.learningObjectives) && c.learningObjectives.length > 0 && (
        <section>
          <h2 className="text-[14pt] font-semibold">Learning Objectives</h2>
          <ul className="list-disc pl-6">
            {c.learningObjectives.map((o: string, i: number) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Key Concepts (simplified) */}
      {Array.isArray(c.keyConcepts) && c.keyConcepts.length > 0 && (
        <section>
          <h2 className="text-[14pt] font-semibold">Key Concepts</h2>
          <div className="grid gap-4">
            {c.keyConcepts.map((kc: any, i: number) => (
              <div key={i} className="p-4 border rounded-lg shadow bg-white">
                {kc.concept && <h3 className="font-bold text-[14pt]">{kc.concept}</h3>}
                {kc.detailedExplanation && <p className="mt-1 text-[12pt]">{kc.detailedExplanation}</p>}
                {kc.realLifeConnections && (
                  <p className="italic text-gray-600 mt-1 text-[12pt]">{kc.realLifeConnections}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Assessment (existing form) */}
      {c.assessment && (
        <section>
          <h2 className="text-[14pt] font-semibold">Assessment</h2>

          {Array.isArray(c.assessment.formative) && (
            <>
              <h3 className="font-medium mt-2 text-[14pt]">Formative</h3>
              <div className="space-y-4 mt-2">
                {c.assessment.formative.map((q: any, i: number) => {
                  const key = `formative-${i}`;
                  return (
                    <div key={i} className="p-3 border rounded-md bg-gray-50">
                      <p className="text-[12pt] mb-3">{q.question}</p>

                      <label className="block text-sm mb-1">Answer</label>
                      <input
                        className="w-full p-2 border rounded mb-2 text-[12pt]"
                        value={answers[key]?.answer ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [key]: { ...prev[key], answer: e.target.value },
                          }))
                        }
                      />

                      <label className="block text-sm mb-1">Reason</label>
                      <textarea
                        className="w-full p-2 border rounded text-[12pt]"
                        rows={3}
                        value={answers[key]?.reason ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [key]: { ...prev[key], reason: e.target.value },
                          }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {Array.isArray(c.assessment.summative) && (
            <>
              <h3 className="font-medium mt-4 text-[14pt]">Summative</h3>
              <div className="space-y-4 mt-2">
                {c.assessment.summative.map((q: any, i: number) => {
                  const key = `summative-${i}`;
                  return (
                    <div key={i} className="p-3 border rounded-md bg-gray-50">
                      <p className="text-[12pt] mb-3">{q.question}</p>

                      <label className="block text-sm mb-1">Answer</label>
                      <input
                        className="w-full p-2 border rounded mb-2 text-[12pt]"
                        value={answers[key]?.answer ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [key]: { ...prev[key], answer: e.target.value },
                          }))
                        }
                      />

                      <label className="block text-sm mb-1">Reason</label>
                      <textarea
                        className="w-full p-2 border rounded text-[12pt]"
                        rows={3}
                        value={answers[key]?.reason ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [key]: { ...prev[key], reason: e.target.value },
                          }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Type answer and give reason</label>
            <textarea
              className="w-full p-3 border rounded text-[12pt]"
              rows={5}
              value={generalAnswer}
              onChange={(e) => setGeneralAnswer(e.target.value)}
            />

            <div className="flex justify-end mt-2">
              <button
                className="inline-flex items-center px-4 py-2 bg-primary-600 text-white rounded"
                onClick={(e) => {
                  e.preventDefault();
                  handleSubmit();
                }}
              >
                Submit
              </button>
            </div>

            {submitted && <div className="text-green-700 mt-2">Your answers have been submitted.</div>}
          </div>
        </section>
      )}

      {/* Summary */}
      {c.summary && (
        <section>
          <h2 className="text-[14pt] font-semibold">Summary</h2>
          <p className="whitespace-pre-line text-[12pt]">{c.summary}</p>
        </section>
      )}

      {/* Key Takeaways */}
      {Array.isArray(c.keyTakeaways) && c.keyTakeaways.length > 0 && (
        <section>
          <h2 className="text-[14pt] font-semibold">Key Takeaways</h2>
          <ul className="list-disc pl-6">
            {c.keyTakeaways.map((k: string, i: number) => (
              <li key={i}>{k}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Personalized Book trigger at end of structured content */}
      <div className="flex items-center justify-end gap-2 pt-4">
        <Dialog open={personalizeOpen} onOpenChange={setPersonalizeOpen}>
          <DialogTrigger asChild>
            <Button variant="link" className="text-sm">Personalized Text Book</Button>
          </DialogTrigger>

          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Personalize your book</DialogTitle>
              <DialogDescription>Enter student details to include on the exported PDF.</DialogDescription>
            </DialogHeader>

            <div className="space-y-3 mt-2">
              <label className="block text-sm font-medium">Student Name</label>
              <input className="w-full p-2 border rounded" value={studentName} onChange={(e) => setStudentName(e.target.value)} />

              <label className="block text-sm font-medium">Phone Number</label>
                <input className="w-full p-2 border rounded" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />

                <label className="block text-sm font-medium">Subject</label>
                <input className="w-full p-2 border rounded" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />

                <label className="block text-sm font-medium">Powered By (Institution)</label>
                <input className="w-full p-2 border rounded" value={poweredBy} onChange={(e) => setPoweredBy(e.target.value)} />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setPersonalizeOpen(false)}>Cancel</Button>
              <Button onClick={generatePersonalizedPdf} disabled={personalizeLoading}>
                {personalizeLoading ? 'Generating...' : 'Download'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default StructuredLessonContent;
