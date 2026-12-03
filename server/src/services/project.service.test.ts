import {beforeEach,describe,expect,it,vi} from "vitest";
const db=vi.hoisted(()=>({researcher:{findUnique:vi.fn()},project:{findUnique:vi.fn(),create:vi.fn()},$transaction:vi.fn()}));
vi.mock("../config/db.js",()=>({prisma:db}));
vi.mock("./catalog.service.js",()=>({assertCatalogSelections:vi.fn()}));
import { createResearcherProject, assertDateRange } from "./project.service.js";
const data={title:"Sensor project",description:"Study of reliable sensors",abstract:"A research study of reliable water sensing.",objectives:["Evaluate accuracy"],startDate:new Date("2026-01-01"),status:"PLANNED" as const,areaIds:["area"],researcherIds:[],featured:false};
beforeEach(()=>{vi.resetAllMocks();db.researcher.findUnique.mockResolvedValue({id:"profile",active:true});db.project.findUnique.mockResolvedValue(null);db.project.create.mockResolvedValue({id:"project",projectNumber:"ZURC-P-000001",reviewStatus:"PENDING"});db.$transaction.mockImplementation(fn=>fn(db));});
describe("researcher projects",()=>{
 it("assigns the caller and keeps new submissions pending review",async()=>{const project=await createResearcherProject("user","a".repeat(36),data);expect(project.reviewStatus).toBe("PENDING");expect(db.project.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({submitterId:"user",reviewStatus:"PENDING",featured:false,researchers:{create:[{researcherId:"profile"}]}})}));});
 it("retries the same request without another project",async()=>{await createResearcherProject("user","a".repeat(36),data);const saved=db.project.create.mock.calls[0]![0].data;db.project.findUnique.mockResolvedValue({id:"existing",...saved});expect((await createResearcherProject("user","a".repeat(36),data)).id).toBe("existing");expect(db.project.create).toHaveBeenCalledOnce();});
 it("rejects a reused request key with different content",async()=>{db.project.findUnique.mockResolvedValue({id:"existing",submissionFingerprint:"other"});await expect(createResearcherProject("user","a".repeat(36),data)).rejects.toMatchObject({status:409});});
 it("does not silently discard changed description on a reused request key",async()=>{await createResearcherProject("user","a".repeat(36),data);db.project.findUnique.mockResolvedValue({id:"existing",...db.project.create.mock.calls[0]![0].data});await expect(createResearcherProject("user","a".repeat(36),{...data,description:"Another valid description"})).rejects.toMatchObject({status:409});});
 it("does not let inactive researchers submit",async()=>{db.researcher.findUnique.mockResolvedValue({id:"profile",active:false});await expect(createResearcherProject("user","a".repeat(36),data)).rejects.toMatchObject({status:403});});
 it("rejects dates in reverse order",()=>{expect(()=>assertDateRange(new Date("2026-02-01"),new Date("2026-01-01"))).toThrow();});
});
