const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const init = '  if (document.readyState === "loading") {';
assert.ok(app.includes(init));

function setup(window) {
  vm.runInNewContext(
    app.replace(init, `  window.quizTest = { buildOptions, quizEntriesForPack, meaningKeys, isPackComplete, packProgress, wordMap }; return;\n${init}`),
    { window, localStorage: { getItem: () => null } },
  );
  return window.quizTest;
}

test("both published annual entries accept the adjective meaning", () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, "listening-data.js"), "utf8"), { window });
  const { buildOptions, quizEntriesForPack, meaningKeys, wordMap } = setup(window);
  const ids = ["a05bc9d77610c6", "6cd43107683e4e"];
  assert.equal(quizEntriesForPack({ wordIds: ids }).length, 1);
  for (const id of ids) {
    const entry = wordMap.get(id);
    assert.equal(entry.term, "annual");
    const options = buildOptions(entry);
    assert.equal(options.length, 4);
    assert.deepEqual(Array.from(options.filter((meaning) => meaningKeys(meaning).includes("每年"))),
      ["每年的；一年一度的"]);
  }
});

test("excludes other senses of the target, equivalent options, and known homophones", () => {
  const entries = [
    ["plain", "平原"],
    ["Plain", "朴素的"],
    ["simple", "朴素"],
    ["plane", "飞机"],
    ["rock", "岩石"],
    ["sand", "沙"],
    ["river", "河"],
  ].map(([term, meaning], index) => ({ id: String(index), term, meaning }));
  const { wordMap, buildOptions } = setup({
    LISTENING_LIBRARY: { sceneCategories: [{ id: "fixture", entries }] },
  });
  assert.deepEqual(Array.from(buildOptions(wordMap.get("0"))).sort(),
    ["平原", "岩石", "沙", "河"].sort());
});

test("a pack with no usable quiz words can still be completed", () => {
  const { isPackComplete, packProgress } = setup({
    LISTENING_LIBRARY: { sceneCategories: [{ id: "fixture", entries: [
      { id: "x", term: "fridge/refrigerator", meaning: "冰箱" },
    ] }] },
  });
  const pack = { wordIds: ["x"], completedWordIds: ["x"] };
  assert.equal(isPackComplete(pack), true);
  assert.equal(packProgress(pack).percent, 100);
});
