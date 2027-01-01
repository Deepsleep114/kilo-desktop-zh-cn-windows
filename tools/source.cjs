"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sha = (data) => crypto.createHash("sha256").update(data).digest("hex");
const official = () => {
  const cached = path.join(__dirname, "../.cache/x64/lib/net45");
  return path.resolve(
    process.env.KILO_SOURCE ||
      (fs.existsSync(cached)
        ? cached
        : path.join(process.env.LOCALAPPDATA, "KiloDesktop", "app-1.0.4")),
  );
};
function list(root) {
  const result = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      const name = dir + "/" + ent.name;
      if (ent.isSymbolicLink())
        throw Error("Unexpected linked resource: " + name);
      if (ent.isDirectory()) walk(name);
      else if (ent.isFile() && name !== "resources/app.asar") result.push(name);
    }
  }
  walk("resources");
  return (
    result
      .sort()
      .map((name) => sha(fs.readFileSync(path.join(root, name))) + "\t" + name)
      .join("\n") + "\n"
  );
}
if (require.main === module) {
  const rows = list(official());
  console.log(sha(rows), rows.split("\n").length - 1);
}
module.exports = { sha, list, official };
