import {describe,expect,it} from "vitest";
import {datePrecision,dateInputValue,storedPublicationDate,formatPublicationDate} from "./publication-date";
describe("publication date precision",()=>{
 it("fills month inputs while preserving the exact precision supplied by Crossref",()=>{
  expect(datePrecision("2009-01")).toBe("MONTH");
  expect(dateInputValue("2009-01-01T00:00:00.000Z","MONTH")).toBe("2009-01");
  expect(storedPublicationDate("2009-01","MONTH")).toBe("2009-01-01");
  expect(formatPublicationDate("2009-01-01","MONTH")).toBe("January 2009");
 });
 it("displays a year-only record as a year, without an invented month or day",()=>{
  expect(datePrecision("2009")).toBe("YEAR");
  expect(formatPublicationDate(storedPublicationDate("2009","YEAR"),"YEAR")).toBe("2009");
 });
});
