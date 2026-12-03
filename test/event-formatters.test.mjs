import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_EVENT_FORMAT_SETTINGS,
  buildEventListBlocks,
  buildSingleEventBlocks,
  formatEventListText,
  formatSingleEventText,
} from "../src/app/event_formatters.mjs";

const sampleEvent = {
  id: "ev-1",
  title: "Adventtimessu",
  date_display: "Su 6.12.2026",
  time_display: "klo 10:00",
  venue: "Keskuskirkko",
  venue_address: "Hämeenkatu 5",
  description_clean: "Tervetuloa kirkkoon.",
  _tenantName: "Riihimäen seurakunta",
};

test("formatSingleEventText formats multiline, compact, and custom templates with hidden fields", () => {
  const multi = formatSingleEventText(sampleEvent, DEFAULT_EVENT_FORMAT_SETTINGS);
  assert.equal(
    multi,
    "Adventtimessu\nSu 6.12.2026 klo 10:00 • Keskuskirkko (Hämeenkatu 5)\nTervetuloa kirkkoon.",
  );

  const hiddenPlaceAndText = formatSingleEventText(sampleEvent, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    showPlace: false,
    showText: false,
  });
  assert.equal(hiddenPlaceAndText, "Adventtimessu\nSu 6.12.2026 klo 10:00");

  const compact = formatSingleEventText(sampleEvent, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    preset: "compact",
    showText: false,
  });
  assert.equal(compact, "Su 6.12.2026 klo 10:00 — Adventtimessu (Keskuskirkko (Hämeenkatu 5))");

  const custom = formatSingleEventText(sampleEvent, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    preset: "custom",
    customTemplate: "{name} | {date}\n{place}",
    showPlace: false,
  });
  assert.equal(custom, "Adventtimessu | Su 6.12.2026 klo 10:00");
});

test("buildSingleEventBlocks returns separate objects only for visible fields", () => {
  const blocks = buildSingleEventBlocks(sampleEvent, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    showDate: false,
    showParish: true,
  });
  assert.deepEqual(
    blocks.map((b) => b.key),
    ["name", "place", "parish", "text"],
  );
  assert.equal(blocks[0].bold, true);
});

test("formatEventListText and buildEventListBlocks handle single and separate modes", () => {
  const list = [
    sampleEvent,
    { ...sampleEvent, id: "ev-2", title: "Joululaulut", description_clean: "" },
  ];
  const singleBlocks = buildEventListBlocks(list, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    insertMode: "single",
    showText: false,
  });
  assert.equal(singleBlocks.length, 1);
  assert.equal(
    formatEventListText(list, { ...DEFAULT_EVENT_FORMAT_SETTINGS, showText: false }),
    "Adventtimessu\nSu 6.12.2026 klo 10:00 • Keskuskirkko (Hämeenkatu 5)\n\nJoululaulut\nSu 6.12.2026 klo 10:00 • Keskuskirkko (Hämeenkatu 5)",
  );

  const separateBlocks = buildEventListBlocks(list, {
    ...DEFAULT_EVENT_FORMAT_SETTINGS,
    insertMode: "separate",
    showText: false,
  });
  assert.equal(separateBlocks.length, 2);
});
