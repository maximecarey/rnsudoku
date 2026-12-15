const assert = require("node:assert/strict");
const test = require("node:test");
const lockfile = require("../package-lock.json");

test("locked package tarballs use the public npm registry", () => {
  for (const [name, pkg] of Object.entries(lockfile.packages)) {
    if (pkg.resolved) {
      assert.ok(pkg.resolved.startsWith("https://registry.npmjs.org/"), `${name}: ${pkg.resolved}`);
    }
  }
});
