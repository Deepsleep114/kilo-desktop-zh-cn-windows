"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { status, download } = require("../tools/upstream.cjs");
const { candidates } = require("../tools/extract.cjs");
const version = require("../tools/version.cjs");
test("Changes to upstream versions, URL or package hashes never advance compatibility", () => {
  const tag_name = "v" + version.version;
  const x64 = {
    name: version.package,
    digest: "sha256:" + version.packageSHA256,
    browser_download_url: download,
  };
  assert.equal(status({ tag_name, assets: [x64] }).verifiedAsset, true);
  for (const input of [
    { tag_name: "v1.0.5", assets: [x64] },
    { tag_name, assets: [] },
    { tag_name, assets: [{ ...x64, digest: "sha256:invalid" }] },
    {
      tag_name,
      assets: [{ ...x64, browser_download_url: "https://example.com" }],
    },
  ])
    assert.equal(status(input).verifiedAsset, false);
});
test("Translation candidate list leaves identifiers, user prompts and known labels alone", () => {
  const result = candidates(
    "({title:`New sample label`,placeholder:`Go to ${project} now`,prompt:`Private example`,method:`Run me`,label:`New session`})",
    "test",
  );
  assert.deepEqual(
    result.map((x) => x.text),
    ["New sample label", "Go to ${…} now"],
  );
});
