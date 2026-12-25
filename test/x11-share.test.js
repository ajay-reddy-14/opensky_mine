const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createShare, WorkScreen } = require("../app/share");

// The IDs reported in #776: one EDID ID ends in the other display's
// exact ID, and Electron's other capture source has no matching ID.
const primary = {
  id: 20534479160344640,
  bounds: { x: 0, y: 0, width: 1024, height: 768 },
};
const secondary = {
  id: 64,
  bounds: { ...primary.bounds, x: 1024 },
};
const first = { id: "screen:370:0", display_id: "65", name: "Screen 1" };
const second = { id: "screen:369:0", display_id: "64", name: "Screen 2" };

test("X11 refuses a source claimed by an exact ID and a truncated EDID ID", async () => {
  const desktop = new WorkScreen(
    {
      getPrimaryDisplay: () => primary,
      getAllDisplays: () => [primary, secondary],
    },
    { x11: true },
  );
  for (const sources of [
    [first, second],
    [second, first],
  ]) {
    desktop.choose("auto");
    const answers = [];
    const share = createShare(async () => desktop.source(sources));
    await share.answer((answer) => answers.push(answer));
    assert.equal(desktop.follow(secondary.id), true);
    await share.answer((answer) => answers.push(answer));
    for (const display of [primary, secondary]) {
      desktop.choose(display.id);
      await share.answer((answer) => answers.push(answer));
    }
    assert.deepEqual(answers, [null, null, null, null]);
  }
});

test("X11 requires a new choice after the explicitly selected display is removed", async () => {
  let displays = [primary, secondary];
  let main = primary;
  let sources = [first, second];
  const desktop = new WorkScreen(
    {
      getPrimaryDisplay: () => main,
      getAllDisplays: () => displays,
    },
    { x11: true },
  );
  desktop.choose(primary.id);
  const answers = [];
  const share = createShare(async () => desktop.source(sources));
  await share.answer((answer) => answers.push(answer));

  // A fresh, unambiguous enumeration still cannot replace a chosen display.
  desktop.removed(primary.id);
  main = secondary;
  displays = [secondary];
  sources = [second];
  await share.answer((answer) => answers.push(answer));
  desktop.choose("auto");
  await share.answer((answer) => answers.push(answer));
  assert.deepEqual(answers, [null, null, { video: second }]);
});
