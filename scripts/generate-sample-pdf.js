const fs = require('fs');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fetch = require('node-fetch');

async function run() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4-ish
  const { width, height } = page.getSize();

  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Background
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.96, 0.96, 0.97) });

  // Try to fetch Anansi logo from app (fallback to favicon)
  const logoUrl = 'https://cdn.builder.io/api/v1/assets/2d09da496e544a1eab05e596d02031d8/twinternet-logo-b18833?format=webp&width=800';
  try {
    const res = await fetch(logoUrl);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const img = await doc.embedPng(buf).catch(async () => await doc.embedJpg(buf));
      const imgDims = img.scale(0.25);
      page.drawImage(img, { x: (width - imgDims.width) / 2, y: height - 160, width: imgDims.width, height: imgDims.height });
    }
  } catch (e) {
    // ignore
  }

  // Title
  const title = 'Human Wants';
  page.drawText(title, { x: 50, y: height - 240, size: 32, font: helveticaBold, color: rgb(0.07, 0.1, 0.2) });

  // Personalized details
  const student = 'James Mbithi';
  const phone = '0718738015';
  const poweredBy = 'Anansi Academy';

  page.drawText(`Student: ${student}`, { x: 50, y: height - 290, size: 14, font: helvetica, color: rgb(0.1, 0.12, 0.15) });
  page.drawText(`Phone: ${phone}`, { x: 50, y: height - 310, size: 14, font: helvetica, color: rgb(0.1, 0.12, 0.15) });
  page.drawText(`Powered By: ${poweredBy}`, { x: 50, y: height - 330, size: 14, font: helvetica, color: rgb(0.1, 0.12, 0.15) });

  // Small footer
  page.drawText('Generated with AnansiAI', { x: (width / 2) - 60, y: 40, size: 10, font: helvetica, color: rgb(0.2, 0.2, 0.2) });

  // Content sample - second page
  const page2 = doc.addPage([595, 842]);
  const p2 = page2.getSize();
  page2.drawText('Lesson Content (sample):', { x: 50, y: p2.height - 80, size: 16, font: helveticaBold });

  const sampleParagraph = `This is a sample generated PDF book. The real generator will populate this section with the lesson content fetched from the API and render structured sections such as learning objectives, cards, summary and key takeaways.`;
  const wrapped = wrapText(sampleParagraph, 72);
  let y = p2.height - 110;
  for (const line of wrapped) {
    page2.drawText(line, { x: 50, y, size: 12, font: helvetica });
    y -= 16;
  }

  const pdfBytes = await doc.save();
  fs.writeFileSync('public/sample-anansi-book.pdf', pdfBytes);
  console.log('Wrote public/sample-anansi-book.pdf');
}

function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) cur = cur ? cur + ' ' + w : w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

run().catch(e => { console.error(e); process.exit(1); });
