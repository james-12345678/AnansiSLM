const fs = require('fs');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fetch = require('node-fetch');

// Use the provided lesson content payload
const CONTENT = {
  lessonTitle: 'Introduction to React.js Programming',
  prerequisites: [
    'Basic understanding of HTML/CSS',
    'Familiarity with JavaScript fundamentals',
    'Knowledge of programming concepts like variables and functions'
  ],
  introduction: 'React.js is a popular JavaScript library for building user interfaces, especially for single-page applications. This lesson will introduce students to the foundational concepts of React and its core features, providing them with the necessary skills to create modern web applications.',
  lessonOverview: 'In this lesson, students will explore the key principles of React.js, including components, state, and props. They will learn how to create dynamic web applications using React and understand the lifecycle of React components, alongside practical applications of these concepts through hands-on exercises.',
  learningObjectives: [
    'Identify and explain the core features of React.js, enhancing theoretical understanding.',
    'Create functional and class components in React to practice development skills.',
    'Manage component state and props effectively to foster a clear understanding of data flow.',
    'Implement lifecycle methods in React components, providing insights into component behavior.',
    'Build a simple React application that demonstrates learned concepts, solidifying skills through a practical project.'
  ],
  keyConcepts: [
    { concept: 'Components', detailedExplanation: 'Components are the building blocks...', realLifeConnections: 'Think of components like LEGO bricks;' },
    { concept: 'State', detailedExplanation: 'State is an object that stores dynamic information...', realLifeConnections: 'Consider state like a car\'s fuel level;' },
    { concept: 'Props', detailedExplanation: 'Props, short for properties, are utilized to pass information...', realLifeConnections: 'Think of props like letters exchanged between friends;' },
    { concept: 'Lifecycle Methods', detailedExplanation: 'Lifecycle methods are special functions...', realLifeConnections: 'Imagine lifecycle methods as scenes in a movie;' },
    { concept: 'JSX', detailedExplanation: 'JSX (JavaScript XML) is a syntax extension...', realLifeConnections: 'Think of JSX as a recipe that mixes ingredients (HTML) with culinary techniques (JavaScript);' }
  ],
  workedExamples: [
    { title: 'Creating a Simple Component', steps: ['Define a function that returns JSX.', 'Export the component to use in other parts of the application.'], explanation: 'This example illustrates how to create a basic reusable component.' },
    { title: 'Updating State on User Interaction', steps: ['Initialize state using the useState hook.', 'Create a function that updates the state when a button is clicked.'], explanation: 'This demonstrates state management.' },
    { title: 'Passing Props to Child Component', steps: ['Define a parent component that holds state.', 'Pass the state as props to a child component.'], explanation: 'This showcases how props facilitate communication.' }
  ],
  classroomActivities: [
    { title: 'Component Building Challenge', activityType: 'group', instructions: 'In small groups, use LEGO bricks to build a structure...' },
    { title: 'Props Roleplay', activityType: 'roleplay', instructions: 'In pairs, one student acts as a parent component and the other as a child component...' }
  ],
  realWorldApplications: ['Components: Creating modular designs for websites to enhance user experience.', 'State: Developing dynamic applications like to-do lists that change as users interact with them.'],
  differentiation: { easierTasks: ['Identify and label different components in a simple application.'], challengingTasks: ['Create a custom component that takes multiple props and dynamically renders based on user input.'] },
  assessment: {
    formative: [
      { question: 'What are components in a React application?', type: 'shortAnswer' },
      { question: 'Which React hook is used to manage state?', type: 'MCQ' },
      { question: 'Explain the purpose of props in React and give an example.', type: 'shortAnswer' }
    ],
    summative: [
      { question: 'Describe the role of lifecycle methods in React components and provide an example of when to use one.', type: 'essay' }
    ]
  },
  summary: 'This assessment evaluates students\' understanding of React components, state management, props, lifecycle methods, and JSX.',
  keyTakeaways: ['Understanding components is crucial for building modular React applications.', 'State helps components respond dynamically to user actions.']
};

async function run() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4
  const { width, height } = page.getSize();

  const times = await doc.embedFont(StandardFonts.TimesRoman);
  const timesBold = await doc.embedFont(StandardFonts.TimesRomanBold);

  // Cover background: teal and green bands
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1,1,1) });
  page.drawRectangle({ x: 0, y: height * 0.55, width, height: height * 0.45, color: rgb(14/255,165/255,164/255), opacity: 0.95 });
  page.drawRectangle({ x: 0, y: 0, width, height: height * 0.35, color: rgb(16/255,185/255,129/255), opacity: 0.95 });

  // central white box
  const whiteW = width * 0.82;
  const whiteX = (width - whiteW) / 2;
  const whiteY = height * 0.36;
  const whiteH = height * 0.28;
  page.drawRectangle({ x: whiteX, y: whiteY, width: whiteW, height: whiteH, color: rgb(1,1,1) });

  // Logo with white background
  const logoUrl = 'https://cdn.builder.io/api/v1/image/assets%2Fc2c5019c866b4e0b9c0c21dbc2733b59%2F0a10c05df9a2492087756b783d564a01?format=png&width=800';
  try {
    const res = await fetch(logoUrl);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      let img = null;
      try { img = await doc.embedPng(buf); } catch { img = await doc.embedJpg(buf); }
      if (img) {
        const logoW = 140; const logoH = 80;
        const lx = (width - logoW) / 2; const ly = whiteY + whiteH - logoH - 16;
        // white backdrop rounded rectangle (approx)
        page.drawRectangle({ x: lx - 8, y: ly - 8, width: logoW + 16, height: logoH + 16, color: rgb(1,1,1) });
        page.drawImage(img, { x: lx, y: ly, width: logoW, height: logoH });
      }
    }
  } catch (e) {}

  // Title
  const title = CONTENT.lessonTitle || 'Lesson';
  page.drawText(title, { x: width/2 - 180, y: whiteY + whiteH/2 + 10, size: 18, font: timesBold, color: rgb(0.05,0.07,0.1) });

  // Student info sample
  page.drawText('Student: James Mbithi', { x: width/2 - 180, y: whiteY + 36, size: 12, font: times });
  page.drawText('Phone: 0718738015', { x: width/2 - 180, y: whiteY + 18, size: 12, font: times });

  // footer
  page.drawText('AnansiAI', { x: width/2 - 18, y: 24, size: 9, font: times });

  // Body pages
  let curPage = doc.addPage([595, 842]);
  let cursorY = 780;
  const margin = 50;
  const maxWidth = width - margin * 2;
  const baseSize = 12;
  const headingSize = 14;

  const drawWrapped = (text, font, size) => {
    const approxChars = Math.floor(maxWidth / (size * 0.6));
    const words = text.split(/\s+/);
    let line = '';
    const lines = [];
    for (const w of words) {
      if ((line + ' ' + w).trim().length <= approxChars) line = line ? line + ' ' + w : w;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);
    for (const ln of lines) {
      if (cursorY < 60) { curPage = doc.addPage([595,842]); cursorY = 780; }
      curPage.drawText(ln, { x: margin, y: cursorY, size, font });
      cursorY -= size * 1.6;
    }
  };

  // Introduction
  curPage.drawText('Introduction', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  drawWrapped(CONTENT.introduction || '', times, baseSize);
  cursorY -= 8;

  // Prerequisites
  curPage.drawText('Prerequisites', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  (CONTENT.prerequisites || []).forEach((p) => { drawWrapped('• ' + p, times, baseSize); cursorY -= 4; });
  cursorY -= 8;

  // Learning objectives
  curPage.drawText('Learning Objectives', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  (CONTENT.learningObjectives || []).forEach((o, i) => { drawWrapped((i+1) + '. ' + o, times, baseSize); cursorY -= 4; });
  cursorY -= 8;

  // Key Concepts
  curPage.drawText('Key Concepts', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  (CONTENT.keyConcepts || []).forEach(k => {
    drawWrapped(k.concept, timesBold, 13);
    drawWrapped(k.detailedExplanation, times, baseSize);
    drawWrapped('Real-life connection: ' + k.realLifeConnections, times, baseSize);
    cursorY -= 6;
  });

  // Worked examples
  curPage.drawText('Worked Examples', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  (CONTENT.workedExamples || []).forEach(ex => {
    drawWrapped(ex.title, timesBold, 13);
    (ex.steps || []).forEach(s => drawWrapped('• ' + s, times, baseSize));
    drawWrapped('Explanation: ' + (ex.explanation || ''), times, baseSize);
    cursorY -= 6;
  });

  // Classroom Activities
  curPage.drawText('Classroom Activities', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  (CONTENT.classroomActivities || []).forEach(a => {
    drawWrapped(a.title + ' (' + a.activityType + ')', timesBold, 13);
    drawWrapped(a.instructions, times, baseSize);
    cursorY -= 6;
  });

  // Assessment
  curPage.drawText('Assessment', { x: margin, y: cursorY, size: headingSize, font: timesBold }); cursorY -= headingSize * 1.8;
  curPage.drawText('Formative', { x: margin, y: cursorY, size: 13, font: timesBold }); cursorY -= 18;
  (CONTENT.assessment.formative || []).forEach(q => {
    drawWrapped('Q: ' + q.question, times, baseSize);
    // space for answer
    cursorY -= 30;
  });

  // Save
  const pdfBytes = await doc.save();
  fs.writeFileSync('public/sample-anansi-book.pdf', pdfBytes);
  console.log('Wrote public/sample-anansi-book.pdf');
}

run().catch(e => { console.error(e); process.exit(1); });
