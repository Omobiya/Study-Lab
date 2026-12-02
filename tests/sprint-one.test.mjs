import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

async function loadTypeScriptModule(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const [resourceFiles, profileValidation] = await Promise.all([
  loadTypeScriptModule("../lib/resource-files.ts"),
  loadTypeScriptModule("../lib/profile-validation.ts"),
]);
const { getResourceUploadFormat, isResourceFileSizeValid, normalizeResourceTags } = resourceFiles;
const { normalizeProfileName } = profileValidation;

test("resource uploads accept supported extensions case-insensitively", () => {
  assert.equal(getResourceUploadFormat("lecture.PDF")?.kind, "PDF");
  assert.equal(getResourceUploadFormat("slides.pptx")?.contentType, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
  assert.equal(getResourceUploadFormat("notes.docx")?.kind, "DOC");
  assert.equal(getResourceUploadFormat("notes.txt")?.contentType, "text/plain");
  assert.equal(getResourceUploadFormat("archive.zip"), null);
});

test("resource tags are normalized and limited", () => {
  assert.deepEqual(normalizeResourceTags([" Lecture ", "Exam", "Lecture", ""]), ["Lecture", "Exam"]);
  assert.equal(normalizeResourceTags(["x".repeat(33)]), null);
  assert.equal(normalizeResourceTags(["one", "two", "three", "four", "five", "six"]), null);
});

test("resource file sizes are validated at both limits", () => {
  assert.equal(isResourceFileSizeValid(1), true);
  assert.equal(isResourceFileSizeValid(25 * 1024 * 1024), true);
  assert.equal(isResourceFileSizeValid(0), false);
  assert.equal(isResourceFileSizeValid(25 * 1024 * 1024 + 1), false);
  assert.equal(isResourceFileSizeValid(1.5), false);
});

test("profile names are trimmed and bounded", () => {
  assert.equal(normalizeProfileName("  Alex Johnson  "), "Alex Johnson");
  assert.equal(normalizeProfileName("   "), null);
  assert.equal(normalizeProfileName("x".repeat(151)), null);
  assert.equal(normalizeProfileName(null), null);
});
