import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "./app.js";
import { prisma } from "./config/db.js";
import { env } from "./config/env.js";

const enabled = process.env.ZURC_IDENTITY_ACCEPTANCE === "1";
if (enabled && !/^\/zurc_publication_test_[a-z0-9_]+$/.test(new URL(env.DATABASE_URL).pathname)) {
  throw new Error("Identity acceptance requires a dedicated zurc_publication_test_* database.");
}

describe.skipIf(!enabled)("identity, classifications and project database/HTTP acceptance", () => {
  const suffix = randomUUID();
  const password = "Acceptance123!";
  const emails = ["register", "concurrent", "author", "outsider", "admin", "visitor"].map(kind => `${kind}-${suffix}@zurc.test`);
  const server = createServer(app);
  const http = request(server);
  const userIds: string[] = [];
  const optionIds: string[] = [];
  const publicationIds: string[] = [];
  const eventIds: string[] = [];
  let areaId: string;
  let authorId: string;
  let authorNumber: string;
  let authorToken: string;
  let outsiderToken: string;
  let adminToken: string;
  let visitorToken: string;
  let institution: { id: string; value: string };
  let otherInstitution: { id: string; value: string };
  let department: { id: string; value: string };
  let position: { id: string; value: string };

  const login = (identifier: string, suppliedPassword = password) => http.post("/api/auth/login").send({ identifier, password: suppliedPassword });
  beforeAll(async () => {
    await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const passwordHash = await bcrypt.hash(password, 4);
    areaId = (await prisma.researchArea.create({ data: { name: `Acceptance ${suffix}`, slug: `acceptance-${suffix}`, description: "Dedicated acceptance research area", icon: "AI", objectives: [] } })).id;
    for (const [index, role] of [[2,"RESEARCHER"],[3,"RESEARCHER"],[4,"ADMIN"],[5,"VISITOR"]] as const) {
      const user = await prisma.user.create({ data: { email: emails[index]!, firstName: "Acceptance", lastName: `${role}-${suffix}`, passwordHash, role, emailVerifiedAt: new Date() } });
      userIds.push(user.id);
      if (role === "RESEARCHER") {
        const profile = await prisma.researcher.create({ data: { userId: user.id, name: `Acceptance ${index} ${suffix}`, slug: `acceptance-researcher-${index}-${suffix}`, email: user.email, biography: "Original acceptance biography for ownership checks", affiliation: "Acceptance institution", position: "Researcher", interests: [] } });
        if (index === 2) { authorId = profile.id; authorNumber = profile.researcherNumber; }
      }
      const session = await login(user.email).expect(200);
      expect(session.body.token).toEqual(expect.any(String));
      if (index === 2) authorToken = session.body.token;
      if (index === 3) outsiderToken = session.body.token;
      if (role === "ADMIN") adminToken = session.body.token;
      if (role === "VISITOR") visitorToken = session.body.token;
    }
    for (const [kind, label] of [["INSTITUTION","One"],["INSTITUTION","Two"],["POSITION","Researcher"]] as const) {
      const option = await prisma.catalogOption.create({ data: { kind, value: `${label} ${suffix}` } });
      optionIds.push(option.id);
      if (label === "One") institution = option;
      else if (label === "Two") otherInstitution = option;
      else position = option;
    }
    department = await prisma.catalogOption.create({ data: { kind: "DEPARTMENT", value: `Computing ${suffix}`, parentId: institution.id } });
    optionIds.push(department.id);
  }, 30_000);

  afterAll(async () => {
    try {
    // Every selector is restricted to this run's UUID emails or returned IDs.
    await prisma.publication.deleteMany({ where: { id: { in: publicationIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    const createdUsers = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = [...new Set([...userIds, ...createdUsers.map(user => user.id)])];
    await prisma.project.deleteMany({ where: { submitterId: { in: ids } } });
    await prisma.researcherApplication.deleteMany({ where: { userId: { in: ids } } });
    await prisma.researcher.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.mailMessage.deleteMany({ where: { to: { in: emails } } });
    await prisma.catalogOption.deleteMany({ where: { id: department?.id ?? `not-created-${suffix}` } });
    await prisma.catalogOption.deleteMany({ where: { id: { in: optionIds } } });
    if (areaId) await prisma.researchArea.deleteMany({ where: { id: areaId } });
    } finally {
      if (server.listening) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      await prisma.$disconnect();
    }
  });

  it("normalizes duplicate registration, preserves credentials, verifies once and then grants login", async () => {
    const email = emails[0]!;
    const registered = await http.post("/api/auth/register").send({ email: ` ${email.toUpperCase()} `, firstName: "Original", lastName: "Owner", password }).expect(201);
    expect(registered.body).toMatchObject({ verificationRequired: true });
    expect(registered.body).not.toHaveProperty("token");
    const original = await prisma.user.findUniqueOrThrow({ where: { email } });
    await http.post("/api/auth/register").send({ email: ` ${email.toUpperCase()} `, firstName: "Replacement", lastName: "Attacker", password: "OtherPassword456!" }).expect(409);
    const retained = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(retained).toMatchObject({ id: original.id, firstName: "Original", lastName: "Owner", passwordHash: original.passwordHash, emailVerifiedAt: null });
    await login(email).expect(403);
    const queued = await prisma.mailMessage.findFirstOrThrow({ where: { to: email }, orderBy: { createdAt: "desc" } });
    const token = queued.text.match(/[?&]token=([a-f0-9]{64})/)?.[1];
    expect(token).toEqual(expect.any(String));
    await http.post("/api/auth/verify-email").send({ token }).expect(200);
    await http.post("/api/auth/verify-email").send({ token }).expect(400);
    expect(await prisma.emailVerification.count({ where: { userId: original.id, consumedAt: { not: null } } })).toBe(1);
    const session = await login(` ${email.toUpperCase()} `).expect(200);
    expect(session.body.token).toEqual(expect.any(String));
    await login(email, "OtherPassword456!").expect(401);
  });

  it("concurrent normalized registrations create one account and preserve the winning name and password", async () => {
    const email = emails[1]!;
    const submissions = [
      { email, firstName: "First", lastName: "Owner", password },
      { email: ` ${email.toUpperCase()} `, firstName: "Second", lastName: "Owner", password: "SecondPassword456!" },
    ];
    const results = await Promise.all(submissions.map(body => http.post("/api/auth/register").send(body)));
    expect(results.map(result => result.status).sort()).toEqual([201,409]);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    const winner = submissions[results.findIndex(result => result.status === 201)]!;
    expect(stored.firstName).toBe(winner.firstName);
    expect(await bcrypt.compare(winner.password, stored.passwordHash)).toBe(true);
    const loser = submissions.find(candidate => candidate !== winner)!;
    expect(await bcrypt.compare(loser.password, stored.passwordHash)).toBe(false);
  });

  it("uses the permanent researcher number with a password and rejects identity injection", async () => {
    expect(authorNumber).toMatch(/^ZURC-R-\d{6,}$/);
    const session = await login(authorNumber).expect(200);
    expect(session.body.user.researcherNumber).toBe(authorNumber);
    await login(authorNumber, "IncorrectPassword123!").expect(401);
    await http.put("/api/researcher/me").auth(authorToken, { type: "bearer" }).send({ email: emails[3], active: false }).expect(422);
    expect(await prisma.researcher.findUniqueOrThrow({ where: { id: authorId } })).toMatchObject({ email: emails[2], active: true, researcherNumber: authorNumber });
    await http.put(`/api/admin/researchers/${authorId}`).auth(outsiderToken, { type: "bearer" }).send({ biography: "Unauthorized replacement biography" }).expect(403);
  });

  it("rejects unknown, retired and mismatched managed classifications through HTTP", async () => {
    await http.put("/api/researcher/me").auth(authorToken, { type: "bearer" }).send({ position: `Unknown ${suffix}` }).expect(422);
    await http.put(`/api/admin/catalog-options/${position.id}`).auth(adminToken, { type: "bearer" }).send({ active: false }).expect(200);
    await http.put("/api/researcher/me").auth(authorToken, { type: "bearer" }).send({ position: position.value }).expect(422);
    const application = { category: "FACULTY", institution: otherInstitution.value, department: department.value, institutionalEmail: emails[5], areaId, consent: true };
    await http.post("/api/researcher-applications").auth(visitorToken, { type: "bearer" }).send(application).expect(422);
    expect(await prisma.researcherApplication.count({ where: { userId: { in: userIds } } })).toBe(0);
  });

  it("publishes administrator DOI-only catalogue records with month precision and no invented abstract or PDF", async () => {
    const created = await http.post("/api/admin/publications").auth(adminToken, {type:"bearer"}).send({
      title:`DOI-only catalogue ${suffix}`, abstract:"", doi:`10.5555/catalogue-${suffix}`,
      publicationDate:"2009-01-01", publicationDatePrecision:"MONTH", venue:"Acceptance journal",
      type:"JOURNAL_ARTICLE", contributorNames:["Source Author"], areaIds:[areaId], authorIds:[],
    }).expect(201);
    publicationIds.push(created.body.id);
    await http.post(`/api/admin/publications/${created.body.id}/publish`).auth(adminToken,{type:"bearer"}).send({confirmed:true}).expect(200);
    const visible = await http.get(`/api/publications/${created.body.slug}`).expect(200);
    expect(visible.body).toMatchObject({abstract:"",publicationDatePrecision:"MONTH",workflowStatus:"PUBLISHED",contributorNames:["Source Author"]});
    expect(visible.body.documentCapabilities.canRead).toBe(false);
    expect(visible.body.documentCapabilities.canSummarize).toBe(false);
  });

  it("makes project submissions retry-safe, private until review, and protects publication ownership", async () => {
    const key = randomUUID();
    const payload = { title: `Acceptance sensors ${suffix}`, description: "Documented campus sensor comparison study", abstract: "This project compares sensor placements using reproducible observations and documented evaluation methods.", objectives: ["Compare sensor placements"], startDate: "2026-12-01", status: "PLANNED", areaIds: [areaId] };
    const submit = (requestKey: string) => http.post("/api/researcher/projects").auth(authorToken, { type: "bearer" }).set("Idempotency-Key", requestKey).send(payload);
    const created = await submit(key).expect(201);
    const replay = await submit(key).expect(201);
    expect(replay.body.id).toBe(created.body.id);
    expect(created.body.projectNumber).toMatch(/^ZURC-P-\d{6,}$/);
    expect(created.body.reviewStatus).toBe("PENDING");
    await submit(randomUUID()).expect(409);
    expect(await prisma.project.count({ where: { submitterId: userIds[0], title: payload.title } })).toBe(1);
    const publicPath = `/api/projects/${created.body.slug}`;
    await http.get(publicPath).expect(404);
    const list = await http.get("/api/projects").query({ q: suffix }).expect(200);
    expect(list.body.items.some((row: { id: string }) => row.id === created.body.id)).toBe(false);
    const hiddenSearch = await http.get("/api/search").query({ q: suffix }).expect(200);
    expect(hiddenSearch.body.projects.some((row: { id: string }) => row.id === created.body.id)).toBe(false);
    await http.post(`/api/admin/projects/${created.body.id}/review`).auth(outsiderToken, { type: "bearer" }).send({ decision: "APPROVED", note: "Unauthorized review" }).expect(403);
    await http.post(`/api/admin/projects/${created.body.id}/review`).auth(adminToken, { type: "bearer" }).send({ decision: "APPROVED", note: "Acceptance review confirms this project" }).expect(200);
    await http.get(publicPath).expect(200);
    const visibleList = await http.get("/api/projects").query({ q: suffix }).expect(200);
    expect(visibleList.body.items.some((row: { id: string }) => row.id === created.body.id)).toBe(true);
    const visibleSearch = await http.get("/api/search").query({ q: suffix }).expect(200);
    expect(visibleSearch.body.projects.some((row: { id: string }) => row.id === created.body.id)).toBe(true);
    const paper = await prisma.publication.create({ data: { title: `Ownership ${suffix}`, slug: `ownership-${suffix}`, abstract: "An acceptance draft for publication ownership checks", venue: "Acceptance only", publicationDate: new Date("2026-12-01"), keywords: [], type: "REPORT", authors: { create: { researcherId: authorId, authorOrder: 0 } } } });
    publicationIds.push(paper.id);
    await http.put(`/api/researcher/publications/${paper.id}`).auth(outsiderToken, { type: "bearer" }).send({ title: "Unauthorized edit" }).expect(403);
    expect((await prisma.publication.findUniqueOrThrow({ where: { id: paper.id } })).title).toBe(`Ownership ${suffix}`);
  });
  it("revokes stale researcher sessions immediately when the linked profile is deactivated", async () => {
    const paper = await prisma.publication.create({ data: { title: `Inactive ownership ${suffix}`, slug: `inactive-ownership-${suffix}`, abstract: "An acceptance draft for profile deactivation checks", venue: "Acceptance only", publicationDate: new Date("2026-12-01"), keywords: [], type: "REPORT", authors: { create: { researcherId: authorId, authorOrder: 0 } } } });
    publicationIds.push(paper.id);
    await prisma.researcher.update({ where: { id: authorId }, data: { active: false } });
    try {
      await http.put("/api/researcher/me").auth(authorToken, { type: "bearer" }).send({ biography: "This stale session must not modify a disabled profile" }).expect(403);
      await http.put(`/api/researcher/publications/${paper.id}`).auth(authorToken, { type: "bearer" }).send({ title: "Stale session edit" }).expect(403);
      expect((await prisma.publication.findUniqueOrThrow({ where: { id: paper.id } })).title).toBe(`Inactive ownership ${suffix}`);
    } finally {
      await prisma.researcher.update({ where: { id: authorId }, data: { active: true } });
    }
  });

  it("rejects reverse event dates on both creation and a partial update", async () => {
    const payload = { title: `Event chronology ${suffix}`, description: "Dedicated acceptance event chronology check", startDate: "2026-12-02T12:00:00.000Z", endDate: "2026-12-01T12:00:00.000Z", location: "Acceptance room" };
    const invalid = await http.post("/api/admin/events").auth(adminToken, { type: "bearer" }).send(payload);
    if (invalid.body.id) eventIds.push(invalid.body.id);
    expect(invalid.status).toBe(422);
    const valid = await http.post("/api/admin/events").auth(adminToken, { type: "bearer" }).send({ ...payload, endDate: "2026-12-03T12:00:00.000Z" });
    if (valid.body.id) eventIds.push(valid.body.id);
    expect(valid.status).toBe(201);
    await http.put(`/api/admin/events/${valid.body.id}`).auth(adminToken, { type: "bearer" }).send({ endDate: "2026-12-01T12:00:00.000Z" }).expect(422);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: valid.body.id } })).endDate?.toISOString()).toBe("2026-12-03T12:00:00.000Z");
  });

  it("enforces canonical DOI and ORCID representations at the database boundary", async () => {
    const canonicalDoi = `10.9999/identity-${suffix}`;
    const paper = await prisma.publication.create({ data: { title: `Canonical identifiers ${suffix}`, slug: `canonical-identifiers-${suffix}`, abstract: "An acceptance draft for canonical identifier database checks", venue: "Acceptance only", publicationDate: new Date("2026-12-01"), keywords: [], type: "REPORT", doi: canonicalDoi } });
    publicationIds.push(paper.id);
    await expect(prisma.publication.update({ where: { id: paper.id }, data: { doi: canonicalDoi.toUpperCase() } })).rejects.toThrow();
    await expect(prisma.publication.update({ where: { id: paper.id }, data: { doi: `https://doi.org/${canonicalDoi}` } })).rejects.toThrow();
    expect((await prisma.publication.findUniqueOrThrow({ where: { id: paper.id } })).doi).toBe(canonicalDoi);
    await prisma.researcher.update({ where: { id: authorId }, data: { orcid: "0000-0002-1825-0097" } });
    await expect(prisma.researcher.update({ where: { id: authorId }, data: { orcid: "https://orcid.org/0000-0002-1825-0097" } })).rejects.toThrow();
    expect((await prisma.researcher.findUniqueOrThrow({ where: { id: authorId } })).orcid).toBe("0000-0002-1825-0097");
  });

});
