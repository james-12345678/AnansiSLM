import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateTextPdf, buildPlainTextFromSource } from './pdfGenerator';

// Simple mock for jsPDF to capture saved filename
class MockPDF {
  internal: any;
  saved: string | null = null;
  constructor() {
    this.internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
  }
  setFontSize() {}
  setFont(_name?: string, _style?: string) {}
  setFillColor() {}
  rect() {}
  splitTextToSize(text: string, maxWidth: number) {
    // naive split: break by approx characters per line
    const approxChars = Math.max(20, Math.floor(maxWidth / 6));
    const words = String(text).split(/\s+/);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= approxChars) {
        cur = cur ? cur + ' ' + w : w;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  text() {}
  addPage() {}
  save(filename: string) {
    this.saved = filename;
  }
}

describe('pdfGenerator', () => {
  let originalJsPDF: any;

  beforeEach(() => {
    // ensure window exists in test environment
    (globalThis as any).window = (globalThis as any).window || {};
    originalJsPDF = (globalThis as any).window.jsPDF;
    (globalThis as any).window.jsPDF = vi.fn(() => new MockPDF());
    // also provide jspdf namespace
    (globalThis as any).window.jspdf = { jsPDF: (globalThis as any).window.jsPDF };
  });

  afterEach(() => {
    (globalThis as any).window.jsPDF = originalJsPDF;
    delete (globalThis as any).window.jspdf;
    vi.resetAllMocks();
  });

  it('buildPlainTextFromSource produces readable text including header', () => {
    const source = {
      lessonTitle: 'My Lesson',
      introduction: 'Intro text',
      cards: [{ title: 'Card 1', content: ['A', 'B'] }],
    };
    const text = buildPlainTextFromSource(source, 'Alice', '071100', 'Test School');
    expect(text).toContain('Student: Alice');
    expect(text).toContain('My Lesson');
    expect(text).toContain('Card 1');
  });

  it('generateTextPdf calls jsPDF and saves file', async () => {
    const source = {
      lessonTitle: 'My Lesson',
      introduction: 'Intro text',
      cards: [{ title: 'Card 1', content: ['A', 'B'] }],
    };

    const ok = await generateTextPdf({ source, filenameBase: 'test-lesson', studentName: 'Bob', phoneNumber: '071111', poweredBy: 'School' });
    expect(ok).toBe(true);
    // Ensure jsPDF constructor was called
    expect((window as any).jsPDF).toHaveBeenCalled();
  });
});
