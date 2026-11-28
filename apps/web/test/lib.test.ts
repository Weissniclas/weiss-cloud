import { describe, expect, it } from "vitest";
import { parseClientCsv, parseCsv } from "../lib/csv";
import { centsToInput, formatCents, parseEuroToCents, startOfMonthBerlinIso } from "../lib/format";
import { safeNext } from "../lib/safe-next";

describe("parseEuroToCents", () => {
  it.each([
    ["1.234,50", 123450],
    ["1234.5", 123450],
    ["2.500 €", 250000],
    ["99", 9900],
    ["", null],
    ["abc", null],
    ["-5", null],
  ])("%s -> %s", (input, expected) => expect(parseEuroToCents(input)).toBe(expected));

  it("round-trips through the input format", () => {
    expect(parseEuroToCents(centsToInput(123450))).toBe(123450);
    expect(formatCents(250000)).toMatch(/2\.500\s€/);
  });
});

describe("parseCsv", () => {
  it("detects semicolons and handles quotes and CRLF", () => {
    const rows = parseCsv('Name;Notiz\r\n"Müller; GmbH";"sagt ""hallo"""\r\n');
    expect(rows).toEqual([["Name", "Notiz"], ["Müller; GmbH", 'sagt "hallo"']]);
  });
  it("handles commas and a BOM", () => {
    expect(parseCsv("﻿a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("parseClientCsv", () => {
  it("maps German headers and values", () => {
    const { rows, errors } = parseClientCsv(
      "Name;Status;Branche;Ansprechpartner;E-Mail;Retainer;Vertragsbeginn\nBäckerei A;Pausiert;Food;Anna;ANNA@A.DE;1.500,00;01.03.2026\n;Aktiv;;;;;",
    );
    expect(rows).toEqual([{
      name: "Bäckerei A", status: "paused", website: null, industry: "Food", contact_name: "Anna",
      contact_email: "anna@a.de", contact_phone: null, retainer_cents: 150000, contract_start: "2026-03-01",
    }]);
    expect(errors).toEqual(["Zeile 3: kein Name"]);
  });
  it("requires a name column", () => {
    expect(parseClientCsv("Firma X\n1").errors[0]).toMatch(/Name/);
  });
});

describe("safeNext", () => {
  it("only allows relative same-site paths", () => {
    expect(safeNext("/kunden")).toBe("/kunden");
    expect(safeNext("//evil.com")).toBe("/cockpit");
    expect(safeNext("https://evil.com")).toBe("/cockpit");
    expect(safeNext("/\\evil.com")).toBe("/cockpit");
  });
});

describe("startOfMonthBerlinIso", () => {
  it("is midnight in Berlin (22:00 or 23:00 UTC the day before)", () => {
    const iso = startOfMonthBerlinIso();
    expect(iso).toMatch(/T2[23]:00:00\.000Z$/);
  });
});
