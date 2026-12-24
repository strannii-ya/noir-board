// Bundle local source sections in dependency order. No downloads or transpiler.
import { readFileSync, writeFileSync } from "node:fs";
import { Script } from "node:vm";
import { strict as assert } from "node:assert";
const root = new URL("../", import.meta.url);
const read = (file) =>
  readFileSync(new URL(file, root), "utf8").replace(/\r\n?/g, "\n");
const manifest = JSON.parse(read("manifest.json"));
assert.equal(manifest.version, JSON.parse(read("package.json")).version);
assert.equal(
  JSON.parse(read("versions.json"))[manifest.version],
  manifest.minAppVersion,
);
const chunks = [
  "prelude",
  "lamp",
  "wood",
  "smoke",
  "headlights",
  "board",
  "plugin",
];
const source =
  chunks
    .map((section) => read("src/" + section + ".js").trimEnd())
    .join("\n\n") + "\n";
new Script(source, { filename: "main.js" });
writeFileSync(new URL("main.js", root), source);
