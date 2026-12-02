import { expect, it } from "vitest";
import { csvPeso, toCsv } from "./csv";

it("quotes what needs quoting and defuses spreadsheet formulas", () => {
  expect(toCsv(["Name", "Total"], [["Bea, Jr.", 1], ['Say "hi"', 2], ["=HYPERLINK(1)", null], ["-5", -5]])).toBe(
    'Name,Total\r\n"Bea, Jr.",1\r\n"Say ""hi""",2\r\n\'=HYPERLINK(1),\r\n\'-5,-5\r\n',
  );
  expect(csvPeso(12345)).toBe("123.45");
});
