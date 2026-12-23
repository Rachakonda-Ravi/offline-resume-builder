"use strict";

const CertificateImport = (() => {
  async function readFolder(files, progress) {
    const sources = [];
    const skipped = [];
    let worker;
    let workerUrl;
    const supported = /\.(?:pdf|txt|png|jpe?g|webp|bmp)$/i;
    async function recognize(image) {
      if (!worker) {
        if (!globalThis.OfflineOcrWorker || !globalThis.Tesseract) throw new Error("Offline OCR assets are missing.");
        workerUrl = URL.createObjectURL(new Blob([globalThis.OfflineOcrWorker], { type: "application/javascript" }));
        worker = await Tesseract.createWorker("eng", 1, {
          workerPath: workerUrl,
          workerBlobURL: false,
          langPath: "https://offline.invalid",
          cacheMethod: "none",
        });
      }
      return (await worker.recognize(image)).data.text;
    }
    async function pdfText(file) {
      if (!globalThis.OfflinePdf) throw new Error("Offline PDF assets are missing.");
      const task = OfflinePdf.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        useWorkerFetch: false, useWasm: false, enableXfa: false,
      });
      try {
        const document = await task.promise;
        const pages = [];
        for (let index = 1; index <= document.numPages; index++) {
          const page = await document.getPage(index);
          const content = await page.getTextContent();
          let text = content.items.map(item => item.str !== undefined ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
          if (!text) {
            const canvas = window.document.createElement("canvas");
            const viewport = page.getViewport({ scale: 2 });
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            await page.render({ canvas, viewport }).promise;
            text = await recognize(canvas);
          }
          pages.push(text);
          page.cleanup();
        }
        return pages.join("\n");
      } finally {
        await task.destroy();
      }
    }

    try {
      for (const [index, file] of files.entries()) {
        if (!supported.test(file.name)) continue;
        progress(`Reading ${index + 1} of ${files.length} · ${file.name}`);
        try {
          const text = /\.pdf$/i.test(file.name) ? await pdfText(file)
            : /\.txt$/i.test(file.name) ? await file.text() : await recognize(file);
          if (text.trim()) sources.push(text);
          else skipped.push(file.name);
        } catch {
          skipped.push(file.name);
        }
      }
    } finally {
      if (worker) await worker.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
    }
    return { data: extract(sources), skipped };
  }

  function extract(sources) {
    const result = { name: "", contact: null, github: "", education: [], achievements: [], links: [] };
    const names = new Map();
    const candidates = [];
    const normalize = value => value.replace(/\s+/g, " ").trim().replace(/[.;,]+$/, "");
    function addName(value) {
      const name = normalize(value);
      if (/^[\p{L}\p{M}.'’ -]{3,80}$/u.test(name) && /\s/.test(name)) {
        names.set(name.toLowerCase(), name);
      }
    }
    const validContact = {
      Email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      Phone: /^\+?[\d ()-]{7,22}$/,
      WhatsApp: /^(?:\+?[\d ()-]{7,22}|https?:\/\/wa\.me\/\d+)$/i,
      LinkedIn: /^https?:\/\/(?:[\w-]+\.)?linkedin\.com\/(?:in|pub)\/[^\s]+$/i,
      Other: /\S/,
    };
    for (const text of sources) {
      const compact = normalize(text);
      const recipient = compact.match(
        /(?:certify that|awarded to|presented to)\s+(.+?)\s+(?:has\s+(?:successfully\s+)?(?:completed|earned|obtained|passed)|for\s+(?:successfully\s+)?(?:completing|completion of))/i
      );
      if (recipient) addName(recipient[1]);
      const completion = compact.match(/(?:completed|earned|obtained|passed|completing|completion of)\s+(.+?)(?=(?:\s+on\s+\d|\s+(?:issued|dated|signed)\b|[.;]|$))/i);
      if (recipient && completion && completion[1].length <= 180) result.education.push(normalize(completion[1]));

      for (const line of text.split(/[\r\n]+/)) {
        const field = line.trim().match(
          /^(full name|candidate name|recipient|name|qualifications?|education|degree|course|certification|achievements?|awards?|preferred contact(?: method)?|contact(?: details)?|email|phone|whatsapp|linkedin|github(?: url)?|other links?|links?)\s*[:\u2013-]\s*(.+)$/i
        );
        if (!field) continue;
        const label = field[1].toLowerCase();
        const value = normalize(field[2]);
        if (/^(?:full name|candidate name|recipient|name)$/.test(label)) addName(value);
        else if (/^(qualification|education|degree|course|certification)/.test(label)) result.education.push(value);
        else if (/^(achievement|award)/.test(label)) result.achievements.push(value);
        else if (label.startsWith("github") && /^https?:\/\/(?:www\.)?github\.com\/[\w.-]+/i.test(value)) result.github ||= value;
        else if (label.includes("link") && label !== "linkedin") result.links.push(value);
        else {
          const explicit = value.match(/^(email|phone|whatsapp|linkedin|other)(?:\s*[:\u2013-]\s*|\s+)(.+)$/i);
          const method = Object.keys(validContact).find(key => key.toLowerCase() === (explicit ? explicit[1].toLowerCase() : label));
          const detail = explicit ? normalize(explicit[2]) : value;
          if (method && validContact[method].test(detail)) {
            candidates.push({ method, value: detail, preferred: label.startsWith("preferred contact") });
          }
        }
      }
    }
    if (names.size === 1) {
      result.name = names.values().next().value;
      const preferred = candidates.filter(candidate => candidate.preferred);
      const usable = preferred.length ? preferred : candidates;
      if (new Set(usable.map(candidate => candidate.method + "|" + candidate.value.toLowerCase())).size === 1) {
        result.contact = usable[0];
      }
    } else if (names.size > 1) {
      // Avoid combining credentials from different people into one resume.
      return { name: "", contact: null, github: "", education: [], achievements: [], links: [] };
    }
    for (const key of ["education", "achievements", "links"]) result[key] = [...new Set(result[key])];
    return result;
  }

  return { readFolder };
})();
