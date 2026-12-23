"use strict";

const sectionLabels = {
  summary: "Profile",
  education: "Qualifications",
  experience: "Experience",
  skills: "Skills",
  achievements: "Achievements",
  links: "Other links",
};
const sectionIds = Object.keys(sectionLabels);
const templates = ["classic", "folio", "modern"];
const methods = ["Email", "Phone", "WhatsApp", "LinkedIn", "Other"];
const fields = ["name", "method", "contact", "github", "template"];
const byId = id => document.getElementById(id);
const blank = () => ({
  name: "", method: "Email", contact: "", github: "", template: "classic",
  order: [...sectionIds], sections: Object.fromEntries(sectionIds.map(id => [id, ""])),
});
let resume = blank();
let dragged = null;
let pending = 0;
let revision = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function reorder(id, target) {
  const index = resume.order.indexOf(id);
  if (index < 0 || target < 0 || target >= resume.order.length || index === target) return;
  resume.order.splice(index, 1);
  resume.order.splice(target, 0, id);
  revision++;
  drawEditor();
  render();
}

function drawEditor() {
  for (const field of fields) byId(field).value = resume[field];
  const editors = byId("sections");
  editors.replaceChildren();
  resume.order.forEach((id, index) => {
    const wrapper = element("div", "section-editor");
    wrapper.dataset.section = id;
    const heading = element("div", "section-heading");
    const handle = element("span", "handle", "⠿");
    handle.draggable = true;
    handle.title = "Drag to reorder";
    handle.setAttribute("aria-hidden", "true");
    handle.addEventListener("dragstart", event => {
      dragged = id;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", id);
    });
    handle.addEventListener("dragend", () => {
      dragged = null;
      document.querySelector(".drag-over")?.classList.remove("drag-over");
    });
    wrapper.addEventListener("dragover", event => {
      if (!dragged || dragged === id) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      document.querySelector(".drag-over")?.classList.remove("drag-over");
      wrapper.classList.add("drag-over");
    });
    wrapper.addEventListener("drop", event => {
      event.preventDefault();
      if (dragged) reorder(dragged, index);
      dragged = null;
    });
    const label = element("label", "", sectionLabels[id]);
    label.htmlFor = "section-" + id;
    heading.append(handle, label);
    for (const [delta, symbol, direction] of [[-1, "↑", "up"], [1, "↓", "down"]]) {
      const button = element("button", "", symbol);
      button.type = "button";
      button.disabled = index + delta < 0 || index + delta >= resume.order.length;
      button.dataset.direction = direction;
      button.setAttribute("aria-label", `Move ${sectionLabels[id]} ${direction}`);
      button.addEventListener("click", () => {
        reorder(id, index + delta);
        const moved = editors.querySelector(`[data-section="${id}"]`);
        (moved.querySelector(`[data-direction="${direction}"]:enabled`) || moved.querySelector("button:enabled")).focus();
      });
      heading.append(button);
    }
    const input = element("textarea");
    input.id = label.htmlFor;
    input.value = resume.sections[id];
    input.addEventListener("input", () => {
      resume.sections[id] = input.value;
      revision++;
      scheduleRender();
    });
    wrapper.append(heading, input);
    editors.append(wrapper);
  });
}

function entryNode(line) {
  const paragraph = element("p", "entry");
  let url;
  try { url = new URL(line); } catch { /* An ordinary text entry. */ }
  if (url && ["https:", "http:"].includes(url.protocol)) {
    const anchor = element("a", "", line);
    anchor.href = url.href;
    anchor.rel = "noopener noreferrer";
    anchor.target = "_blank";
    paragraph.append(anchor);
  } else {
    paragraph.textContent = line;
  }
  return paragraph;
}

function render() {
  cancelAnimationFrame(pending);
  pending = 0;
  const pages = byId("pages");
  pages.replaceChildren();
  function newPage() {
    const page = element("article", "sheet " + resume.template);
    const content = element("div", "sheet-content");
    page.append(content);
    pages.append(page);
    return content;
  }
  let page = newPage();
  const header = element("header", "resume-header");
  header.append(element("h2", "resume-name", resume.name.trim() || "Your name"));
  if (resume.contact.trim()) {
    header.append(element("p", "resume-contact", resume.method + " · " + resume.contact.trim()));
  }
  page.append(header);

  for (const id of resume.order) {
    const lines = resume.sections[id].split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (id === "links" && resume.github.trim()) lines.unshift(resume.github.trim());
    if (!lines.length) continue;
    function section(continued) {
      const box = element("section", "resume-section");
      box.append(element("h3", "", sectionLabels[id] + (continued ? " (continued)" : "")));
      page.append(box);
      return box;
    }
    let box = section(false);
    let added = false;
    for (const line of lines) {
      const entry = entryNode(line);
      box.append(entry);
      if (page.scrollHeight > page.clientHeight) {
        entry.remove();
        if (box.children.length === 1) box.remove();
        page = newPage();
        box = section(added);
        box.append(entry);
      }
      // A long unbroken entry can still be split on a fresh page.
      while (page.scrollHeight > page.clientHeight && entry.textContent.length > 1) {
        const rest = entry.textContent;
        const boundaries = Array.from(rest.matchAll(/\s+/g), match => match.index);
        const positions = boundaries.length ? boundaries : Array.from({ length: rest.length - 1 }, (_, index) => index + 1);
        let low = 0;
        let high = positions.length - 1;
        let fit = 0;
        while (low <= high) {
          const middle = (low + high) >> 1;
          entry.textContent = rest.slice(0, positions[middle]);
          if (page.scrollHeight <= page.clientHeight) {
            fit = positions[middle];
            low = middle + 1;
          } else {
            high = middle - 1;
          }
        }
        if (!fit) {
          entry.remove();
          break;
        }
        entry.replaceWith(element("p", "entry", rest.slice(0, fit)));
        entry.textContent = rest.slice(fit).trimStart();
        page = newPage();
        box = section(true);
        box.append(entry);
      }
      added = true;
    }
  }
  byId("page-count").textContent = `${pages.children.length} ${pages.children.length === 1 ? "page" : "pages"}`;
}

function scheduleRender() {
  if (!pending) pending = requestAnimationFrame(render);
}

function restore(raw) {
  if (!raw || raw.version !== 1 || !raw.resume || typeof raw.resume !== "object") {
    throw new Error("Choose a resume project saved by this app.");
  }
  const saved = raw.resume;
  const result = blank();
  for (const field of fields) {
    if (typeof saved[field] !== "string") throw new Error("The saved project is incomplete.");
    result[field] = saved[field];
  }
  if (!templates.includes(result.template) || !methods.includes(result.method)
      || !Array.isArray(saved.order) || saved.order.length !== sectionIds.length
      || !sectionIds.every(id => saved.order.includes(id) && typeof saved.sections?.[id] === "string")) {
    throw new Error("The saved project contains an invalid template, contact method, or section list.");
  }
  result.order = [...saved.order];
  for (const id of sectionIds) result.sections[id] = saved.sections[id];
  return result;
}

for (const field of fields) {
  byId(field).addEventListener("input", () => {
    resume[field] = byId(field).value;
    revision++;
    scheduleRender();
  });
}
byId("save").addEventListener("click", () => {
  const json = JSON.stringify({ version: 1, resume }, null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const anchor = element("a");
  anchor.href = url;
  anchor.download = "resume-project.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  byId("status").textContent = "Project saved as resume-project.json.";
});
byId("load").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    resume = restore(JSON.parse(await file.text()));
    revision++;
    drawEditor();
    render();
    byId("status").textContent = "Project restored.";
  } catch (error) {
    byId("status").textContent = error.message;
  }
});
byId("export").addEventListener("click", () => {
  render();
  window.print();
});
window.addEventListener("beforeprint", render);

byId("certificates").addEventListener("change", async event => {
  const input = event.target;
  const files = Array.from(input.files);
  input.value = "";
  if (!files.length) return;
  const startingRevision = revision;
  input.disabled = true;
  const output = byId("import-status");
  try {
    const { data, skipped } = await CertificateImport.readFolder(files, progress => {
      output.textContent = progress;
    });
    const untouched = startingRevision === revision;
    if (!resume.name.trim()) resume.name = data.name;
    if (!resume.contact.trim() && data.contact) {
      resume.method = data.contact.method;
      resume.contact = data.contact.value;
    }
    if (!resume.github.trim()) resume.github = data.github;
    for (const id of ["education", "achievements", "links"]) {
      const lines = [...resume.sections[id].split(/\r?\n/).filter(Boolean), ...data[id]];
      resume.sections[id] = [...new Set(lines)].join("\n");
    }
    revision++;
    const missing = [
      !resume.name.trim() && "full name",
      !resume.contact.trim() && "preferred contact details",
      !resume.sections.education.trim() && "qualifications",
    ].filter(Boolean);
    byId("edit-details").open = missing.length > 0 || !untouched;
    drawEditor();
    render();
    const note = missing.length ? `Please add ${missing.join(", ")}.` : "Resume generated. You can review it in the A4 preview.";
    output.textContent = note + (skipped.length ? ` Check these files manually: ${skipped.join(", ")}.` : "");
  } catch (error) {
    output.textContent = error.message;
  } finally {
    input.disabled = false;
  }
});

drawEditor();
render();
