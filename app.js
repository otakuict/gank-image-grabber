const serviceSampleUrl = "https://ganknow.com/services/89471-yoichi69-260329-belle";
const postSampleUrl = "https://ganknow.com/post/6bca17eb-6b2e-494f-8d44-c3634d49c34d";

const form = document.querySelector("#grab-form");
const urlInput = document.querySelector("#service-url");
const grabButton = document.querySelector("#grab-button");
const serviceSampleButton = document.querySelector("#service-sample-button");
const postSampleButton = document.querySelector("#post-sample-button");
const copyAllButton = document.querySelector("#copy-all-button");
const downloadAllButton = document.querySelector("#download-all-button");
const statusNode = document.querySelector("#status");
const summaryNode = document.querySelector("#summary");
const resultsNode = document.querySelector("#results");
const bulkBoxNode = document.querySelector("#bulk-box");
const bulkOutputNode = document.querySelector("#bulk-output");
let currentImages = [];

serviceSampleButton.addEventListener("click", () => {
  urlInput.value = serviceSampleUrl;
  urlInput.focus();
});

postSampleButton.addEventListener("click", () => {
  urlInput.value = postSampleUrl;
  urlInput.focus();
});

copyAllButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(bulkOutputNode.value);
    setStatus("Copied all original URLs.", false);
  } catch {
    setStatus("Clipboard write failed. You can still copy from the text box.", true);
  }
});

downloadAllButton.addEventListener("click", async () => {
  downloadAllButton.disabled = true;
  try {
    const files = [];
    for (const [index, image] of currentImages.entries()) {
      setStatus(`Downloading image ${index + 1} of ${currentImages.length}...`, false);
      const blob = await fetchImage(image.originalUrl);
      files.push({ name: `image-${String(index + 1).padStart(2, "0")}.${imageExtension(blob.type)}`, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    const zip = createZip(files);
    downloadBlob(zip, "gank-images.zip");
    setStatus(`Downloaded ${files.length} images as a ZIP.`, false);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Image download failed.", true);
  } finally {
    downloadAllButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const value = urlInput.value.trim();
  if (!value) {
    setStatus("Enter a Gank service or post URL first.", true);
    return;
  }

  setLoading(true);
  setStatus("Fetching page and extracting image media...", false);
  clearResults();

  try {
    const response = await fetch(`api/extract?url=${encodeURIComponent(value)}`);
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error ?? "Extraction failed.");
    }

    renderResults(payload);
    setStatus(`Loaded ${payload.imageCount} carousel image${payload.imageCount === 1 ? "" : "s"}.`, false);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Extraction failed.", true);
  } finally {
    setLoading(false);
  }
});

function setLoading(isLoading) {
  grabButton.disabled = isLoading;
  grabButton.textContent = isLoading ? "Working..." : "Grab Images";
}

function setStatus(message, isError) {
  statusNode.textContent = message;
  statusNode.classList.toggle("error", isError);
}

function clearResults() {
  currentImages = [];
  resultsNode.innerHTML = "";
  summaryNode.hidden = true;
  summaryNode.innerHTML = "";
  bulkBoxNode.hidden = true;
  bulkOutputNode.value = "";
}

function renderResults(payload) {
  const { pageType, title, sourceUrl, images } = payload;
  currentImages = images;

  summaryNode.hidden = false;
  summaryNode.innerHTML = [
    `<div class="summary-chip">${escapeHtml(toTitleCase(pageType))}: <strong>${escapeHtml(title)}</strong></div>`,
    `<div class="summary-chip">Images: <strong>${images.length}</strong></div>`,
    `<div class="summary-chip"><a href="${escapeAttribute(sourceUrl)}" target="_blank" rel="noreferrer">Open source page</a></div>`,
  ].join("");

  bulkBoxNode.hidden = false;
  bulkOutputNode.value = images.map((image) => image.originalUrl).join("\n");

  for (const image of images) {
    const article = document.createElement("article");
    article.className = "card";

    article.innerHTML = `
      <img class="thumb" src="${escapeAttribute(image.originalUrl)}" alt="Carousel image ${image.index}">
      <div class="card-body">
        <p class="eyebrow">${image.isPrimary ? "Primary image" : "Carousel image"}</p>
        <div class="title-row">
          <h2>Image ${image.index}</h2>
          <span id="size-${image.index}">Loading size...</span>
        </div>
        <p class="meta">
          <strong>Rendered URL:</strong> ${escapeHtml(shorten(image.renderedUrl))}<br>
          <strong>Original URL:</strong> ${escapeHtml(shorten(image.originalUrl))}
        </p>
        <div class="actions">
          <a href="${escapeAttribute(image.originalUrl)}" target="_blank" rel="noreferrer">Open Original</a>
          <button class="ghost" type="button" data-copy="${escapeAttribute(image.originalUrl)}">Copy URL</button>
          <button class="ghost" type="button" data-copy-image>Copy Image</button>
          <button class="ghost" type="button" data-download-image>Download Image</button>
        </div>
      </div>
    `;

    article.querySelector("[data-copy]")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(image.originalUrl);
        setStatus(`Copied Image ${image.index} original URL.`, false);
      } catch {
        setStatus("Clipboard write failed.", true);
      }
    });

    article.querySelector("[data-copy-image]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        if (!navigator.clipboard?.write || !globalThis.ClipboardItem) {
          throw new Error("Image clipboard is unavailable. Use HTTPS or localhost in a supported browser.");
        }
        await navigator.clipboard.write([new ClipboardItem({
          "image/png": fetchImage(image.originalUrl).then(toPng),
        })]);
        setStatus(`Copied Image ${image.index}. Paste it into Telegram.`, false);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Could not copy image.", true);
      } finally {
        button.disabled = false;
      }
    });

    article.querySelector("[data-download-image]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const blob = await fetchImage(image.originalUrl);
        downloadBlob(blob, `image-${String(image.index).padStart(2, "0")}.${imageExtension(blob.type)}`);
        setStatus(`Downloaded Image ${image.index}.`, false);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Image download failed.", true);
      } finally {
        button.disabled = false;
      }
    });

    resultsNode.append(article);
    hydrateDimensions(image, article.querySelector(`#size-${image.index}`));
  }
}

async function fetchImage(url) {
  const hostname = new URL(url).hostname.toLowerCase();
  const useProxy = hostname === "googleusercontent.com" || hostname.endsWith(".googleusercontent.com") || hostname === "storage.googleapis.com" || hostname === "media.ganknow.com";
  const response = await fetch(useProxy ? `api/image?url=${encodeURIComponent(url)}` : url);
  if (!response.ok) {
    throw new Error(`Could not fetch an image (${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) {
    throw new Error("Image source returned a different file type.");
  }
  return blob;
}

async function toPng(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not convert image to PNG.")), "image/png"));
  } finally {
    bitmap.close();
  }
}

function imageExtension(type) {
  return ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" })[type] ?? "img";
}

function downloadBlob(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function createZip(files) {
  const encoder = new TextEncoder();
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.data);
    const header = new Uint8Array(30 + name.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, file.data.length, true);
    view.setUint32(22, file.data.length, true);
    view.setUint16(26, name.length, true);
    header.set(name, 30);
    parts.push(header, file.data);

    const entry = new Uint8Array(46 + name.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    entryView.setUint16(6, 20, true);
    entryView.setUint32(16, crc, true);
    entryView.setUint32(20, file.data.length, true);
    entryView.setUint32(24, file.data.length, true);
    entryView.setUint16(28, name.length, true);
    entryView.setUint32(42, offset, true);
    entry.set(name, 46);
    directory.push(entry);
    offset += header.length + file.data.length;
  }
  const directorySize = directory.reduce((total, part) => total + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, directorySize, true);
  endView.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function hydrateDimensions(image, node) {
  const dimensions = await getImageSize(image.originalUrl);
  if (!node) {
    return;
  }

  node.textContent = dimensions
    ? `${dimensions.width}x${dimensions.height}`
    : "Size unavailable";
}

function getImageSize(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function shorten(value, max = 64) {
  if (value.length <= max) {
    return value;
  }

  return `${value.slice(0, max - 1)}...`;
}

function toTitleCase(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
