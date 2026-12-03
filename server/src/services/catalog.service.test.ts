import { beforeEach, describe, expect, it, vi } from "vitest";
const db=vi.hoisted(()=>({catalogOption:{findMany:vi.fn()},researchArea:{count:vi.fn()}}));
vi.mock("../config/db.js",()=>({prisma:db}));
import { assertCatalogSelections } from "./catalog.service.js";
beforeEach(()=>{vi.resetAllMocks();db.catalogOption.findMany.mockResolvedValue([{id:"inst",kind:"INSTITUTION",value:"Lebanese University",parentId:null,active:true},{id:"dep",kind:"DEPARTMENT",value:"Computing",parentId:"inst",active:true},{id:"pos",kind:"POSITION",value:"Researcher",active:true},{id:"topic",kind:"TOPIC",value:"Artificial Intelligence",active:true}]);db.researchArea.count.mockResolvedValue(1);});
describe("controlled selections",()=>{
 it("accepts approved options and the institution's own department",async()=>{await expect(assertCatalogSelections({institution:"Lebanese University",department:"Computing",position:"Researcher",keywords:["Artificial Intelligence"],areaIds:["area"]})).resolves.toBeUndefined();});
 it("rejects arbitrary keywords through the API",async()=>{await expect(assertCatalogSelections({keywords:["basketball"]})).rejects.toMatchObject({status:422});});
 it("rejects departments from another institution",async()=>{await expect(assertCatalogSelections({institution:"Another University",department:"Computing"})).rejects.toMatchObject({status:422});});
 it("rejects retired options",async()=>{db.catalogOption.findMany.mockResolvedValue([{id:"pos",kind:"POSITION",value:"Researcher",active:false}]);await expect(assertCatalogSelections({position:"Researcher"})).rejects.toMatchObject({status:422});});
 it("rejects unknown research area IDs",async()=>{db.researchArea.count.mockResolvedValue(0);await expect(assertCatalogSelections({areaIds:["fake"]})).rejects.toMatchObject({status:422});});
});

describe("departments with the same name at different institutions", () => {
 it("validates the matching parent instead of the first department with that name",async()=>{
  db.catalogOption.findMany.mockResolvedValue([
   {id:"center",kind:"INSTITUTION",value:"Zey University Research Center",active:true,parentId:null},
   {id:"lu",kind:"INSTITUTION",value:"Lebanese University",active:true,parentId:null},
   {id:"center-cs",kind:"DEPARTMENT",value:"Computer Science",active:true,parentId:"center"},
   {id:"lu-cs",kind:"DEPARTMENT",value:"Computer Science",active:true,parentId:"lu"},
  ]);
  await expect(assertCatalogSelections({institution:"Lebanese University",department:"Computer Science"})).resolves.toBeUndefined();
 });
});
