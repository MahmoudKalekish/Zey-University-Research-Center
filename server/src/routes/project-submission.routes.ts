import {Router} from "express";
import {z} from "zod";
import {prisma} from "../config/db.js";
import {authenticate,authorize} from "../middleware/auth.js";
import {requestLimit} from "../middleware/request-limit.js";
import {asyncHandler,HttpError} from "../utils/http.js";
import {projectSchema} from "../validation/schemas.js";
import {createResearcherProject} from "../services/project.service.js";
export const projectSubmissionRouter=Router();

projectSubmissionRouter.post("/projects",authenticate,authorize("RESEARCHER"),requestLimit(20,60*60_000),asyncHandler(async(req,res)=>{
  const input=projectSchema.omit({researcherIds:true,featured:true}).strict().parse(req.body);
  const result=await createResearcherProject(req.user!.id,String(req.headers["idempotency-key"]||""),{...input,researcherIds:[],featured:false});
  res.status(201).json(result);
}));
export const projectReviewRouter=Router();
projectReviewRouter.use(authenticate,authorize("ADMIN"));
projectReviewRouter.post("/projects/:id/review",asyncHandler(async(req,res)=>{
  const {decision,note}=z.object({decision:z.enum(["APPROVED","REJECTED"]),note:z.string().trim().min(5).max(2000)}).strict().parse(req.body);
  const result=await prisma.project.updateMany({where:{id:String(req.params.id),reviewStatus:"PENDING"},data:{reviewStatus:decision,reviewNote:note}});
  if(!result.count) throw new HttpError(409,"This project has already been reviewed or does not exist.");
  res.json(await prisma.project.findUniqueOrThrow({where:{id:String(req.params.id)}}));
}));
