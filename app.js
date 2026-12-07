const A4_W = 794;
const A4_H = 1123;
const SCALE = 2;

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const fileNameEl = document.getElementById("fileName");
const paperStyle = document.getElementById("paperStyle");
const inkColor = document.getElementById("inkColor");
const fontSizeInput = document.getElementById("fontSize");
const sizeVal = document.getElementById("sizeVal");
const textEditor = document.getElementById("textEditor");
const pagesContainer = document.getElementById("pagesContainer");
const pageMeta = document.getElementById("pageMeta");
const downloadPdfBtn = document.getElementById("downloadPdfBtn");

let renderedCanvases = [];

// Deterministic pseudo-random for natural pen jitter
function jitter(seed, amount) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return ((x - Math.floor(x)) - 0.5) * 2 * amount;
}

function drawPaperBackground(ctx, style) {
  ctx.fillStyle = style === "plain" ? "#ffffff" : "#fffdf7";
  ctx.fillRect(0, 0, A4_W, A4_H);

  if (style === "ruled") {
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    for (let y = 76; y < A4_H - 40; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, A4_H);
    ctx.stroke();
  } else if (style === "grid") {
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (let x = 28; x < A4_W; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, A4_H);
      ctx.stroke();
    }
    for (let y = 28; y < A4_H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_W, y);
      ctx.stroke();
    }
  }
}

function createA4Canvas(style) {
  const canvas = document.createElement("canvas");
  canvas.className = "page-canvas";
  canvas.width = A4_W * SCALE;
  canvas.height = A4_H * SCALE;
  canvas.style.width = `${A4_W}px`;
  canvas.style.height = `${A4_H}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  drawPaperBackground(ctx, style);
  return { canvas, ctx };
}

function renderPages() {
  const text = textEditor.value || "Upload a Word (.docx) document or type here to see your Jaga handwriting.";
  const size = Number(fontSizeInput.value);
  sizeVal.textContent = size;

  const scaleFactor = size / 100;
  const lineH = Math.max(34, size * 1.45);
  const marginX = paperStyle.value === "ruled" ? 78 : 54;
  const maxW = A4_W - marginX - 46;
  const startY = 74;
  const maxY = A4_H - 54;

  pagesContainer.innerHTML = "";
  renderedCanvases = [];

  let { canvas, ctx } = createA4Canvas(paperStyle.value);
  renderedCanvases.push(canvas);
  pagesContainer.appendChild(canvas);

  let cursorY = startY;
  let charSeed = 1;

  const paragraphs = text.split(/\r?\n/);

  for (const para of paragraphs) {
    if (para.trim() === "") {
      cursorY += lineH * 0.7;
      if (cursorY > maxY) {
        ({ canvas, ctx } = createA4Canvas(paperStyle.value));
        renderedCanvases.push(canvas);
        pagesContainer.appendChild(canvas);
        cursorY = startY;
      }
      continue;
    }

    const words = para.split(/(\s+)/);
    let cursorX = marginX;

    for (const word of words) {
      let wordW = 0;
      for (const ch of word) {
        const g = JAGA_GLYPHS[ch] || JAGA_GLYPHS[" "];
        wordW += g.w * scaleFactor;
      }

      if (cursorX + wordW > marginX + maxW && cursorX > marginX) {
        cursorX = marginX;
        cursorY += lineH;
        if (cursorY > maxY) {
          ({ canvas, ctx } = createA4Canvas(paperStyle.value));
          renderedCanvases.push(canvas);
          pagesContainer.appendChild(canvas);
          cursorY = startY;
        }
      }

      for (const ch of word) {
        const g = JAGA_GLYPHS[ch] || JAGA_GLYPHS[" "];
        if (g.d) {
          ctx.save();
          const jy = jitter(charSeed++, 1.3);
          const jrot = jitter(charSeed++, 0.025);
          ctx.translate(cursorX, cursorY - 72 * scaleFactor + jy);
          ctx.rotate(jrot);
          ctx.scale(scaleFactor, scaleFactor);
          ctx.strokeStyle = inkColor.value;
          ctx.lineWidth = 4.2;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.stroke(new Path2D(g.d));
          ctx.restore();
        }
        cursorX += g.w * scaleFactor;
      }
    }

    cursorY += lineH;
    if (cursorY > maxY) {
      ({ canvas, ctx } = createA4Canvas(paperStyle.value));
      renderedCanvases.push(canvas);
      pagesContainer.appendChild(canvas);
      cursorY = startY;
    }
  }

  pageMeta.textContent = `${renderedCanvases.length} A4 ${renderedCanvases.length === 1 ? "Page" : "Pages"} (210 × 297 mm)`;
}

async function handleFile(file) {
  if (!file) return;
  fileNameEl.textContent = `Loaded: ${file.name}`;
  if (file.name.toLowerCase().endsWith(".docx")) {
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    textEditor.value = res.value.trim();
    renderPages();
  } else if (file.name.toLowerCase().endsWith(".txt")) {
    textEditor.value = await file.text();
    renderPages();
  }
}

dropZone.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  handleFile(e.dataTransfer.files[0]);
});

[paperStyle, inkColor, fontSizeInput, textEditor].forEach((el) => {
  el.addEventListener("input", renderPages);
  el.addEventListener("change", renderPages);
});

downloadPdfBtn.addEventListener("click", () => {
  if (renderedCanvases.length === 0) return;
  downloadPdfBtn.disabled = true;
  downloadPdfBtn.textContent = "Generating A4 PDF...";

  try {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    renderedCanvases.forEach((canvas, idx) => {
      if (idx > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pdfW, pdfH);
    });

    pdf.save("jaga-handwritten-a4.pdf");
  } finally {
    downloadPdfBtn.disabled = false;
    downloadPdfBtn.textContent = "Download Multi-Page A4 PDF";
  }
});

renderPages();
