let pdfEnginePromise;
async function readPdfText(file, asPages = false) {
    if (!pdfEnginePromise) {
        pdfEnginePromise = (async () => {
            let mainUrl = new URL("pdf.min.mjs", document.baseURI).href;
            let workerUrl = new URL("pdf.worker.min.mjs", document.baseURI).href;
            if (window.CET_PDF_EMBED) {
                const moduleUrl = (base64) => {
                    const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
                    return URL.createObjectURL(new Blob([bytes], { type: "text/javascript" }));
                };
                mainUrl = moduleUrl(window.CET_PDF_EMBED.main);
                workerUrl = moduleUrl(window.CET_PDF_EMBED.worker);
            }
            const pdf = await import(mainUrl);
            pdf.GlobalWorkerOptions.workerSrc = workerUrl;
            return pdf;
        })().catch(error => { pdfEnginePromise = undefined; throw error; });
    }
    const pdf = await pdfEnginePromise;
    const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, disableFontFace: true, useSystemFonts: true });
    const doc = await task.promise;
    const pages = [];
    try {
        for (let n = 1; n <= doc.numPages; n++) {
            const page = await doc.getPage(n);
            const { items } = await page.getTextContent();
            const lines = [];
            let line = "", lastY = null;
            for (const item of items) {
                if (typeof item.str !== "string") continue;
                const y = item.transform ? item.transform[5] : null;
                if (line && y !== null && lastY !== null && Math.abs(y - lastY) > Math.max(3, (item.height || 8) * .6)) {
                    lines.push(line.trim()); line = "";
                }
                if (line && /[a-z0-9.)]$/i.test(line) && /^[a-z0-9("]/i.test(item.str)) line += " ";
                line += item.str;
                if (item.hasEOL) { lines.push(line.trim()); line = ""; }
                lastY = y;
            }
            if (line.trim()) lines.push(line.trim());
            pages.push(lines.join("\n"));
            page.cleanup();
        }
    } finally { await doc.destroy(); }
    const result = pages.filter(x => x.trim()).join("\n\n");
    if (!result.trim()) throw new Error("这份 PDF 只有页面图像。可在文字识别后粘贴原文，或改用 Word 版。");
    return asPages ? pages : result;
}
