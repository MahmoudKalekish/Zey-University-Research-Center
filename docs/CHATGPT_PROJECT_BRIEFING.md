# Zey University Research Center — complete project briefing for ChatGPT

Verified: 24 November 2026. Repository snapshot: `d052c77` (`master`). This file is self-contained: upload it directly to ChatGPT or add it to a ChatGPT Project. It describes the inspected implementation, not a proposed system. It contains no actual user records, private documents, or environment secrets. Demo credentials below are public fictional seed credentials.

## How ChatGPT should use this briefing

Use this briefing as the source for explanations, feature walkthroughs, requirements, diagrams, presentation scripts, and questions about this project. Answer in simple language unless technical detail is requested. For usage questions give the required role, page/menu, exact steps, and expected result. Distinguish current features from future improvements. Never invent a feature, deployment status, security certification, test result, or academic validation. Say when this document does not establish an answer. It describes source code, not the current running database or the contents of a user's PDF. If newer code or this briefing is supplied, prefer the newer verified evidence.

Important corrections to older project documentation:

- Public registration creates a VISITOR. Researcher privileges require an administrator-approved application.
- Visitors and guests can browse public metadata, but cannot access stored publication PDFs, document summaries, or document questions.
- Institutional ID/reference input was removed. The legacy database column remains but new applications store an empty value.
- The summary interface has one standard summary action, not three length buttons.
- Recognized CVs receive a deterministic overview rather than an academic research summary.
- Submission needs a title of at least 3 characters, a description of at least 20 characters, and at least one keyword; the older 8/80/three-keyword rule no longer applies to publications.
- Admins can link a published paper to a project without archiving or republishing it.
- Current storage has 20 application tables, including ResearcherApplication. Older 19-table diagrams predate that feature.

## 1. Project purpose, scope, and business vocabulary

**One-sentence description:** Zey University Research Center (ZURC) is a university research portal where visitors discover research, approved researchers submit publications, administrators review them, and authorized readers explore uploaded PDFs with local AI and page references.

The business problem is fragmented research information: people, research areas, projects, papers, and announcements need a central catalogue, controlled submission workflow, and a way to find evidence inside documents. The portal supports discovery, administration, and document exploration. It does not replace a journal's peer review or certify the truth of uploaded work.

| Term | Meaning and example |
| --- | --- |
| Research area | A topic that groups researchers, projects, and publications, such as Artificial Intelligence or Digital Health. |
| Researcher profile | Public information about a person, separate from their login account. Some profiles can exist without an account. |
| Project | A research effort with objectives, a team, dates, funding text, and a progress status; e.g. Campus Water Monitoring. |
| Publication | A research output, such as a journal article, conference paper, thesis, report, dataset, or book chapter. |
| Journal / conference / publishing institution | The venue name, not the paper title. For an internal report it can be Zey University Research Center. |
| PDF document | The actual uploaded file associated with a publication. Its contents can differ from the metadata entered in the form. |
| Chunk | A smaller passage of extracted PDF text with page references, used for analysis and retrieval. |
| Migration | A versioned database structure change. It is not a transfer of records between PCs. |
| Seed | A script that replaces development records and stored PDFs with fictional demonstration data. |

Functional requirements implemented: browse/search catalogues; register/login; restrict actions by role and ownership; apply for researcher access; review applications; manage profiles and project teams; create/upload/submit/review/publish/archive papers; process text PDFs; summarize/ask about documents; show evidence; manage news/events/resources; receive contact messages. Nonfunctional concerns include responsive UI, input validation, relational integrity, controlled file access, understandable errors and fallback, persistent records, and reproducible development commands. Performance and AI quality depend on the host and document; no formal production SLA is established.

## 2. Roles and access policy

| Capability | Guest (not signed in) | Signed-in VISITOR | RESEARCHER | ADMIN |
| --- | --- | --- | --- | --- |
| Browse published titles/abstracts and public catalogues | Yes | Yes | Yes | Yes |
| Use main catalogue assistant and search | Yes | Yes | Yes | Yes |
| Send Contact message | Yes | Yes | Yes | Yes |
| Apply for researcher access / see own status | Must sign in | Yes | Already elevated | Already elevated |
| Read stored published PDF / summary / document Q&A | No | No | Yes, with active linked profile | Yes |
| Access unpublished document | No | No | Only authored publication | All |
| Edit researcher profile | No | No | Own profile | Manage profiles |
| Create researcher publication draft | No | No | Yes, self assigned as author | Admin publication creation available |
| Edit/upload authored draft and submit for review | No | No | Yes | Admin controls |
| Publish, return, archive publications | No | No | No | Yes |
| Create projects / assign project members / link publications | No | No | No | Yes |
| Manage users, areas, public content, messages, applications | No | No | No | Yes |

Guests and visitors see similar public content. The visitor account exists to identify the applicant and track their request. Registration alone does not unlock PDFs. A researcher's project membership does not automatically link their publications to that project. An approved researcher may read all published stored PDFs, not just their own. Authorized users can save PDFs they can read; this is access control, not DRM or a guarantee against copying.

Authentication uses JWT. The backend looks up the account's current role and active status rather than trusting a stale role inside a token. The frontend refreshes account identity when the tab regains focus/visibility or about every 15 seconds while visible. Inactive accounts are blocked. Account approval is manual; there is no automated proof of identity, institution-domain ownership, or email-delivery verification.

## 3. Pages and feature locations

Local frontend origin: `http://localhost:5173`. These are browser paths; `/api/...` is the backend, not a page users should navigate to.

| Page/path | What is there |
| --- | --- |
| `/` | Home, overview statistics, featured projects, recent publications, researchers, events/news. |
| `/about` | Center introduction and mission. Some organizational copy is demonstration content. |
| `/research-areas` | Area overview cards and counts. Abbreviations include AI, DH, SC, SE, etc. |
| `/researchers`, `/researchers/:slug` | Researcher catalogue and profile. |
| `/projects`, `/projects/:slug` | Project catalogue/details, research team, objectives, related published papers. |
| `/publications`, `/publications/:slug` | Catalogue and metadata; authorized PDF reading, summary, questions. |
| `/assistant` | Main assistant for the center's public research records. |
| `/assistant?publication=:slug` | Questions and analysis for the selected PDF, with document access required. |
| `/search` | Global search. |
| `/events`, `/news`, `/resources` | Published center content. Resource URLs and event registration URLs are external links, not internal file permissions. |
| `/contact` | General contact form. |
| `/register`, `/login` | Account creation and sign-in; show/hide password control. |
| `/researcher-application` | Visitor application form or own decision status. |
| `/researcher` | Researcher workspace: profile, assigned projects, publications grouped by status. |
| `/researcher/publications/new` | New publication draft form. |
| `/researcher/publications/:id` | Draft metadata and Document and review panel. |
| `/admin` | Admin dashboard with Users, Researchers, Research areas, Projects, Publications, Events, News, Resources, Messages, Researcher applications. |

Known navigation limitation: area cards link to `/research-areas?area=<slug>`, but the Areas page does not consume that selection to display an area detail/filter. Do not claim that clicking an area opens a full area-detail page. The page's introductory count text can differ from the seeded number of areas.

## 4. Exact user workflows

### 4.1 Become a researcher

1. Register with the institution-issued email that will be used in the application. The new account is a VISITOR.
2. Sign in and choose Researcher access / Apply for researcher access, or open `/researcher-application`.
3. Select Student, Faculty/doctor, Research staff, or External collaborator.
4. Enter institution, department/program, primary research area, research proposal, current work/experience, expected benefit, and 3–8 distinct keywords. The institutional email is the account email. No student ID, staff number, government ID, or ID scan is requested.
5. Confirm accuracy and consent to institutional verification, then Submit application.
6. Status becomes PENDING. Each account can submit only one application; rejected applications currently have no edit/resubmit flow. The status page directs users to Contact if they need help.
7. Admin signs in, opens Admin → Researcher applications, finds the Pending application (search by name/email/institution/topic/area), and reviews it.
8. Admin independently checks the person's affiliation using an official institutional contact/directory. Choose Approve or Reject, enter a note (at least 10 characters), and Save decision. Approval also requires the verification checkbox.
9. Approval changes the existing account to RESEARCHER in the same transaction, links or creates a profile, fills affiliation if empty, activates the profile, and links its primary research area. Same login/password, no second account.
10. Researcher opens `/researcher` and fills their profile. Biography needs at least 20 characters; position/affiliation need at least 2. Name, email, and other profile fields remain available to admin management.

Application validation: institution 3–150 characters; department 2–150; proposal 80–2000; experience 40–1600; benefit 40–1600; keywords 3–8, 2–60 characters each. These application requirements are separate from the much shorter publication description requirement. Directly promoting a VISITOR to RESEARCHER in Admin → Users is rejected: use the application approval queue. Saving an existing RESEARCHER can repair a missing profile. The legacy `institutionalReference` column remains for migration compatibility, is not shown in the forms/admin queue, and is empty for new applications.

### 4.2 Create a project and assign its team

Admin → Projects → Add record: fill title, description, abstract, objectives, dates, status, optional funding, research areas, and Research team. Save. To add a researcher later, Edit → Research team → select profile → Save. The multi-select may need Ctrl on Windows / Cmd on Mac to preserve other selections. The assigned researcher sees the project under My projects after refreshing the workspace.

Researchers cannot create projects or add themselves to teams. Project statuses are PLANNED, ACTIVE, COMPLETED, SUSPENDED. Completed projects remain on the Projects page; completion does not publish their papers automatically.

### 4.3 Create, upload, summarize, and submit a publication

1. Researcher → Researcher workspace → New publication draft.
2. Enter title (minimum 3 characters), Short description (minimum 20), venue/publishing institution (minimum 2), keywords, research area, date, and type. Click Create draft. Author assignment is done by the server, not a selectable login ID.
3. Under Document and review, choose a text-based `.pdf` and Upload PDF. Default maximum is 25 MiB. `.doc` and `.docx` are rejected: export Word to PDF first. Image-only scans need OCR done outside the app.
4. Wait for document status READY. It is extraction readiness, not approval/publication.
5. Read PDF or Preview analysis. Use Generate summary or Ask this publication. Draft document access is limited to its author(s) and admin.
6. Before submission provide at least one nonblank keyword, at least one research area, at least one author, and a READY PDF. Tick the author declaration about attribution, consent, permissions, and confidential/personal information. These declarations are human attestations, not automatic plagiarism/ethics verification.
7. Click Submit for review. Success returns the researcher to `/researcher` with a confirmation; the item appears under Under review. Validation failure keeps the draft page open with an error.
8. Metadata and researcher PDF replacements lock after submission. Ask admin to return the item for changes.

A metadata-only draft can be saved before uploading its PDF. Creating a draft is different from submitting it. An external URL or title/abstract alone does not give the AI the full paper. A CV uploaded under a research title produces a CV overview: the original PDF, not the form title, is the source.

### 4.4 Administrator review and publication

Admin → Publications → Edit paper → Document and review. If READY_FOR_REVIEW, read the PDF, inspect author/area/metadata, and optionally Preview analysis. Confirm the admin review checkbox and Publish; or enter a note and Return for changes. Publication requires processed PDF, valid metadata, and a saved author declaration. It becomes publicly listed only after PUBLISHED. The public gets title/abstract/keywords; approved researchers/admin get the stored PDF and analysis.

Workflow: DRAFT → READY_FOR_REVIEW → PUBLISHED → ARCHIVED. Admin can return READY_FOR_REVIEW or ARCHIVED to DRAFT. An ordinary metadata edit of a published item needs a draft/review cycle. Replacing a submitted/published PDF through admin resets it to DRAFT, removes old chunk/summary records, and requires review again. Only the current PDF is retained by this model, not a version history.

### 4.5 Link a paper to a project directly

Admin → Publications → Edit → Link to project (shown when ordinary metadata is locked) → select project → Save project link. This changes only `Publication.projectId` and does not unpublish the paper or require re-upload/review. Choose No project to unlink. Drafts can select Project in ordinary admin metadata. Refresh the project detail page: only PUBLISHED papers linked through `projectId` appear under Related publications. Similar keywords, the same research area, or membership of the author in the team do not create that relationship.

### 4.6 Contact messages versus applications

Anyone can fill Contact with name, email, subject, and message → Send message. Admin → Messages reads them and can mark NEW, READ, REPLIED, ARCHIVED. Reply by email opens a mail link; the backend does not automatically deliver email. A general contact message never grants researcher access. Use the application form and queue for that.

## 5. Technologies and component responsibilities

| Layer | Technology | Actual responsibility |
| --- | --- | --- |
| Frontend | React 19, TypeScript, custom CSS | Components, forms, pages, responsive layout. No Tailwind requirement. |
| Browser routing/build | React Router 7, Vite 6 | Client navigation, dev server, production build. |
| Icons | Lucide React | Interface icons; area badges use abbreviations. |
| Backend | Node.js, Express 5, TypeScript | REST API, authentication, authorization, validation, uploads, workflow, local AI requests. |
| Database | PostgreSQL 16 | Persistent relational records, keys, enums, arrays, JSONB, constraints. |
| ORM | Prisma 6 | TypeScript database access, generated client, schema, migrations. |
| Authentication | jsonwebtoken (JWT), bcryptjs | Token signing/verification and one-way password hashes. Passwords are not encrypted recoverable plaintext. |
| Validation | Zod, zod-to-json-schema | Input validation and structured local AI output schemas. |
| Upload/extraction | Multer, PDF.js (`pdfjs-dist`) | Receive bounded PDF upload and extract text/page information. |
| AI | Ollama + `qwen2.5:0.5b` | Local model serving and pretrained language model. No model training/fine-tuning was implemented. |
| Middleware | Helmet, CORS, Morgan, dotenv | Security headers, allowed browser origins, request logs, environment settings. CORS is not authorization. |
| Development | npm workspaces, concurrently, tsx | Shared dependency installation; concurrent frontend/API dev processes; TypeScript execution. |
| Code checks | ESLint, Prettier, TypeScript | Static checks, formatting, type checking. |
| Tests | Vitest, Supertest, React Testing Library, jsdom | Service/API/UI regression checks; separate opt-in PostgreSQL acceptance tests. |
| Services | Docker Desktop, Docker Compose | Containers for PostgreSQL and Ollama; named volumes persist database/model data. |
| Source control | Git / GitHub | Repository and code history; not a database/PDF synchronization service. |

Typical local request flow:

```text
Browser / React (5173)
  → Express REST API (4000/api)
      → Prisma → PostgreSQL (5432): records, text chunks, summaries, chat exchanges
      → Private file storage: original PDFs
      → Ollama HTTP API (11434) → Qwen: generation when requested
```

PostgreSQL is the database engine that stores data and enforces PK/FK/unique constraints. Prisma is the backend's access library; React never connects directly to PostgreSQL. Ollama is the model runner/server, not the model. Qwen is the pretrained model; “0.5b” refers approximately to its parameter count, not guaranteed runtime RAM consumption. Docker isolates/runs services; issuing Docker commands from a terminal still uses Docker Desktop's engine/VM on the Windows setup.

## 6. How the AI actually works

### Center-wide assistant

`/assistant` sends the user's question and a session identifier to `POST /api/ai/ask`. Three frontend starter suggestions are hardcoded: active projects, cybersecurity researchers, smart-city publications. The user can type other questions. Suggested text is not a fixed answer bank.

The backend recognizes short greetings such as hello/hi/hey and returns a direct greeting without calling Qwen. Broad count/statistics phrases have database-based handling. Other questions use normalized words, abbreviation expansion (e.g. AI/ML/IoT), and searches across published publication metadata, researchers, projects, research areas, and their relationships. Matching records form bounded context sent to Ollama's `/api/generate` endpoint. Qwen is instructed to answer from that context. Responses include clickable record sources. If no information matches, the assistant says it could not find it; it does not browse the internet or intentionally answer arbitrary general-knowledge questions. Broad count handling and keyword retrieval are heuristics, not a general semantic reasoning engine.

### PDF questions

1. Multer receives the PDF; the backend checks ownership, type/signature/size and stores bytes privately with a generated storage key/hash.
2. A worker extracts text from every page via PDF.js, checks whether usable embedded text exists, and splits it into bounded, page-aware chunks. Chunks are stored in PostgreSQL.
3. A question searches normalized chunk text using word/phrase and heading matches; nearby chunks can be added for context. This is lexical retrieval, not embeddings or vector similarity.
4. The backend sends question plus selected passages to local Qwen, requests structured output, and validates supplied chunk IDs/page ranges.
5. The interface shows the answer with expandable Supporting passages and Page buttons. If no evidence matches, it says the answer cannot be determined. If generation fails, it can show actual excerpts.

This is a retrieval-augmented generation (RAG) pattern: retrieve evidence first, then generate. There is no pgvector, vector database, external web retrieval, paid cloud AI requirement, or training on uploaded PDFs. Uploading a PDF supplies context at request time; it does not change Qwen's model weights.

### Summaries and CV previews

The UI has one standard summary button. Research-paper summarization processes all extracted chunks in bounded batches, gathers evidence for objectives/methods/findings/conclusions/limitations, reduces evidence if needed, and requests a structured synthesis. The backend checks quotations/provenance and may replace unsupported paraphrases with source excerpts. Exact-source recovery for explicit headings helps the small model retain evidence. Missing sections are hidden rather than cluttering the UI. This is a hybrid model-assisted and extractive process, not a guarantee of fluent prose or factual completeness.

Cached summaries appear immediately on later visits. Refresh summary regenerates an old AI result; Retry summary retries degraded/failed generation. A worker processes pending jobs. Successful caches do not require re-upload. SHORT/STANDARD/DETAILED remain internal enum/API choices, but users are not presented three length buttons.

A heading-based heuristic recognizes CVs with multiple familiar sections such as Experience, Education, Skills, Projects, Certifications, Profile. Recognized CVs get a **CV overview · drawn from the PDF**, made from exact document lines with page references; this path deliberately does not call Qwen or label career experience as experimental results. The heuristic can miss unusual formats or misclassify a document. It takes a limited number of lines per section; PDF line wrapping can still affect readability. A CV preview is not proof that the upload is an appropriate research publication.

`OLLAMA` means model-assisted summary/answer; `FALLBACK` means degraded evidence output, or in a CV summary the intentional deterministic overview. Frontend wording distinguishes them. Ollama downtime, timeout, invalid JSON, or unsupported generated structure can trigger fallback. A fallback is not falsely presented as a generated full-paper synthesis. A cached fallback can be retried after fixing the service.

### Conversation storage and limits

AiConversation groups a session; AiMessage stores USER questions and ASSISTANT responses/sources. Anonymous main-assistant conversations can have no user. Persistence does not mean full conversation history is loaded as model context: PDF questions are independent and do not resolve follow-up pronouns from previous turns. The frontend displays the current conversation; there is no implemented chat-history management page, general cross-session memory, streaming response, or web search.

The answer renderer supports paragraphs, headings, bold text, inline code, bullet and numbered lists as a small safe text subset. It does not interpret arbitrary model HTML/URLs as active content or promise full ChatGPT-style Markdown tables. Sources are distinct from the generated answer. Page citations establish a reference, not formal proof that every statement is supported. Small-model hallucinations, omissions, and poor synthesis remain possible; check the PDF.

## 7. Security and privacy: actual controls and limits

Implemented: bcrypt hashes, signed JWTs, current database identity/active-role checks, author checks for unpublished/editable work, admin-only approval, transaction-based approval, direct PDF/summary/Q&A authorization, private file storage, no-store headers on sensitive endpoints, bounded uploads, randomized storage keys, input/JSON validation, HTTP middleware, and per-process IP request limits on selected endpoints. Public metadata responses omit legacy private PDF URLs and internal review/declaration fields; several public researcher responses omit account IDs and email. Public pages and content remain intentionally public.

Limits: there is no automated institutional email confirmation or identity proofing, institutional domain allowlist, malware scanning, OCR, plagiarism detector, automatic reference verification, MFA, comprehensive audit trail, document DRM, or demonstrated production penetration test. Admin confirmation is a human assertion, not cryptographic verification. JWTs are stored in browser localStorage (not HttpOnly cookies). Limits are in-memory per API process and reset on restart, not shared across multiple servers; reverse-proxy/IP configuration matters. Approved readers can copy downloaded documents. Admins can create/manage privileged accounts: the admin role is trusted. Before real deployment, use HTTPS and strong secrets, replace demo passwords/content, restrict service ports, establish backups and a real institutional review/privacy process.

## 8. Database model and field dictionary

The actual Prisma schema has **20 application tables, 187 stored fields, 20 foreign keys, 5 composite-key pivot tables, and 13 enums**. `_prisma_migrations` is internal bookkeeping, excluded. Relation navigation properties (e.g. `authors`, `document`, `user`) are not extra columns. Scalar lists are PostgreSQL arrays, not separate pivot tables. PK = primary key; FK = foreign key; UK = single-field unique key. A `?` marks an optional scalar in Prisma. Some scalar array SQL columns are nullable in the migrations despite not using `?` in Prisma.

### 8.1 All relationship cardinalities

Read “A → B” as how many B rows one A row can have. The FK always lives on the dependent table.

| Parent → dependent | Dependents per parent | Parent per dependent | FK |
| --- | --- | --- | --- |
| User → Researcher | 0..1 | 0..1 | Researcher.userId (unique, nullable) |
| User → AiConversation | 0..N | 0..1 | AiConversation.userId |
| AiConversation → AiMessage | 0..N | 1 | AiMessage.conversationId |
| Researcher → ResearcherArea | 0..N | 1 | ResearcherArea.researcherId |
| ResearchArea → ResearcherArea | 0..N | 1 | ResearcherArea.areaId |
| Project → ProjectArea | 0..N | 1 | ProjectArea.projectId |
| ResearchArea → ProjectArea | 0..N | 1 | ProjectArea.areaId |
| Project → ProjectResearcher | 0..N | 1 | ProjectResearcher.projectId |
| Researcher → ProjectResearcher | 0..N | 1 | ProjectResearcher.researcherId |
| Project → Publication | 0..N | 0..1 | Publication.projectId |
| Publication → PublicationAuthor | 0..N | 1 | PublicationAuthor.publicationId |
| Researcher → PublicationAuthor | 0..N | 1 | PublicationAuthor.researcherId |
| Publication → PublicationArea | 0..N | 1 | PublicationArea.publicationId |
| ResearchArea → PublicationArea | 0..N | 1 | PublicationArea.areaId |
| Publication → PublicationDocument | 0..1 | 1 | PublicationDocument.publicationId (unique) |
| PublicationDocument → DocumentChunk | 0..N | 1 | DocumentChunk.documentId |
| PublicationDocument → PublicationSummary | 0..3 | 1 | PublicationSummary.documentId |
| User (applicant) → ResearcherApplication | 0..1 | 1 | ResearcherApplication.userId (unique) |
| User (reviewer) → ResearcherApplication | 0..N | 0..1 | ResearcherApplication.reviewedById |
| ResearchArea → ResearcherApplication | 0..N | 1 | ResearcherApplication.areaId |

PublicationSummary is one-to-many with a maximum of three enum detail levels because `(documentId, detailLevel)` is unique. User's role is an attribute, not separate Visitor/Admin tables. Drafts may have zero authors at the raw-schema level, but application submission validation requires authors. One-to-one means at most one where optional, not that every account must have a researcher.

Five many-to-many associations use explicit pivots:

- Researcher ↔ ResearchArea through ResearcherArea (researcherId + areaId).
- Project ↔ ResearchArea through ProjectArea (projectId + areaId).
- Project ↔ Researcher through ProjectResearcher (projectId + researcherId), with optional role.
- Publication ↔ Researcher through PublicationAuthor (publicationId + researcherId), with authorOrder and corresponding.
- Publication ↔ ResearchArea through PublicationArea (publicationId + areaId).

Both FK columns together form each pivot's composite PK. PublicationAuthor also uniquely constrains `(publicationId, authorOrder)`.

**16 tables form one FK-connected group.** Event, News, Resource, ContactMessage are used but standalone, so do not invent connecting lines. In particular, ContactMessage.email is not a FK. AiConversation has no publicationId: document references in message source JSON are not relational FKs. Deleting a user sets profile/conversation/reviewer FKs to NULL, deletes their researcher application, and does not automatically delete the researcher's publications. Project deletion sets Publication.projectId to NULL. Document children and pivot links cascade appropriately; deleting an area referenced by a researcher application is restricted.

### 8.2 All tables and stored fields

The following dictionary is derived from the actual schema. PK/FK/UK tags are beside each field; optional scalar fields use `?`. String IDs are CUID-generated values, not auto-increment integers. Unique slug values are URL identifiers, not PKs.

#### User

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| email | String | UK | — |
| passwordHash | String | — | — |
| firstName | String | — | — |
| lastName | String | — | — |
| role | Role | — | Default: RESEARCHER.  |
| active | Boolean | — | Default: true.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([role, active])`.

#### Researcher

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| userId | String? | FK → User.id; UK | — |
| name | String | — | — |
| slug | String | UK | — |
| biography | String | — | — |
| position | String | — | — |
| email | String | UK | — |
| photoUrl | String? | — | — |
| affiliation | String | — | — |
| orcid | String? | UK | — |
| linkedInUrl | String? | — | — |
| scholarUrl | String? | — | — |
| interests | String[] | — | — |
| active | Boolean | — | Default: true.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([name])`.

#### ResearchArea

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| name | String | UK | — |
| slug | String | UK | — |
| description | String | — | — |
| icon | String | — | — |
| imageUrl | String? | — | — |
| objectives | String[] | — | — |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

#### ResearcherArea

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| researcherId | String | PK; FK → Researcher.id | — |
| areaId | String | PK; FK → ResearchArea.id | — |

Composite keys / unique constraints / indexes: `@@id([researcherId, areaId])`.

#### Project

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| title | String | — | — |
| slug | String | UK | — |
| description | String | — | — |
| abstract | String | — | — |
| objectives | String[] | — | — |
| startDate | DateTime | — | — |
| endDate | DateTime? | — | — |
| status | ProjectStatus | — | Default: PLANNED.  |
| funding | String? | — | — |
| featured | Boolean | — | Default: false.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([status, startDate])`; `@@index([title])`.

#### ProjectArea

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| projectId | String | PK; FK → Project.id | — |
| areaId | String | PK; FK → ResearchArea.id | — |

Composite keys / unique constraints / indexes: `@@id([projectId, areaId])`.

#### ProjectResearcher

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| projectId | String | PK; FK → Project.id | — |
| researcherId | String | PK; FK → Researcher.id | — |
| role | String? | — | — |

Composite keys / unique constraints / indexes: `@@id([projectId, researcherId])`.

#### Publication

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| title | String | — | — |
| slug | String | UK | — |
| abstract | String | — | — |
| publicationDate | DateTime | — | — |
| doi | String? | UK | — |
| venue | String | — | — |
| keywords | String[] | — | — |
| type | PublicationType | — | — |
| pdfUrl | String? | — | — |
| externalUrl | String? | — | — |
| featured | Boolean | — | Default: false.  |
| projectId | String? | FK → Project.id | — |
| workflowStatus | PublicationWorkflowStatus | — | Default: DRAFT.  |
| submittedAt | DateTime? | — | — |
| authorAttestedAt | DateTime? | — | — |
| publishedAt | DateTime? | — | — |
| archivedAt | DateTime? | — | — |
| reviewedAt | DateTime? | — | — |
| reviewNote | String? | — | — |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([publicationDate])`; `@@index([type])`; `@@index([title])`.

#### PublicationDocument

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| publicationId | String | FK → Publication.id; UK | — |
| originalName | String | — | — |
| storageKey | String | UK | — |
| mimeType | String | — | — |
| sizeBytes | Int | — | — |
| sha256 | String | — | — |
| pageCount | Int? | — | — |
| characterCount | Int? | — | — |
| status | DocumentProcessingStatus | — | Default: PENDING.  |
| failureCode | String? | — | — |
| failureMessage | String? | — | — |
| processedAt | DateTime? | — | — |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([status, createdAt])`.

#### DocumentChunk

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| documentId | String | FK → PublicationDocument.id | — |
| chunkIndex | Int | — | — |
| pageStart | Int | — | — |
| pageEnd | Int | — | — |
| sectionTitle | String? | — | — |
| content | String | — | — |
| normalizedText | String | — | — |
| tokenEstimate | Int | — | — |
| createdAt | DateTime | — | Default: now().  |

Composite keys / unique constraints / indexes: `@@unique([documentId, chunkIndex])`; `@@index([documentId, pageStart])`.

#### PublicationSummary

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| documentId | String | FK → PublicationDocument.id | — |
| detailLevel | SummaryDetailLevel | — | — |
| status | SummaryProcessingStatus | — | Default: PENDING.  |
| model | String? | — | — |
| mode | SummaryMode? | — | — |
| content | Json? | — | — |
| sourcePages | Int[] | — | — |
| failureCode | String? | — | — |
| failureMessage | String? | — | — |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@unique([documentId, detailLevel])`; `@@index([status, createdAt])`.

#### PublicationAuthor

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| publicationId | String | PK; FK → Publication.id | — |
| researcherId | String | PK; FK → Researcher.id | — |
| authorOrder | Int | — | — |
| corresponding | Boolean | — | Default: false.  |

Composite keys / unique constraints / indexes: `@@id([publicationId, researcherId])`; `@@unique([publicationId, authorOrder])`.

#### PublicationArea

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| publicationId | String | PK; FK → Publication.id | — |
| areaId | String | PK; FK → ResearchArea.id | — |

Composite keys / unique constraints / indexes: `@@id([publicationId, areaId])`.

#### Event

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| title | String | — | — |
| slug | String | UK | — |
| description | String | — | — |
| startDate | DateTime | — | — |
| endDate | DateTime? | — | — |
| location | String | — | — |
| imageUrl | String? | — | — |
| registrationUrl | String? | — | — |
| published | Boolean | — | Default: true.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([startDate, published])`.

#### News

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| title | String | — | — |
| slug | String | UK | — |
| excerpt | String | — | — |
| content | String | — | — |
| imageUrl | String? | — | — |
| publishedAt | DateTime? | — | — |
| published | Boolean | — | Default: false.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([published, publishedAt])`.

#### Resource

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| title | String | — | — |
| description | String | — | — |
| type | ResourceType | — | — |
| url | String | — | — |
| published | Boolean | — | Default: true.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

#### ContactMessage

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| name | String | — | — |
| email | String | — | — |
| subject | String | — | — |
| message | String | — | — |
| status | MessageStatus | — | Default: NEW.  |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([status, createdAt])`.

#### AiConversation

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| userId | String? | FK → User.id | — |
| sessionId | String | — | — |
| title | String? | — | — |
| createdAt | DateTime | — | Default: now().  |
| updatedAt | DateTime | — | Updated automatically by Prisma. |

Composite keys / unique constraints / indexes: `@@index([sessionId])`.

#### AiMessage

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| conversationId | String | FK → AiConversation.id | — |
| role | AiRole | — | — |
| content | String | — | — |
| sources | Json? | — | — |
| createdAt | DateTime | — | Default: now().  |

Composite keys / unique constraints / indexes: `@@index([conversationId, createdAt])`.

#### ResearcherApplication

| Field | Prisma type | Key / reference | Notes |
| --- | --- | --- | --- |
| id | String | PK | Default: cuid().  |
| userId | String | FK → User.id; UK | — |
| applicantEmail | String | — | — |
| category | ApplicantCategory | — | — |
| institution | String | — | — |
| department | String | — | — |
| institutionalEmail | String | — | — |
| institutionalReference | String | — | Legacy compatibility column; not requested in UI; new applications store empty text. |
| areaId | String | FK → ResearchArea.id | — |
| proposal | String | — | — |
| experience | String | — | — |
| benefit | String | — | — |
| keywords | String[] | — | — |
| status | ResearcherApplicationStatus | — | Default: PENDING.  |
| reviewNote | String? | — | — |
| reviewedAt | DateTime? | — | — |
| reviewedById | String? | FK → User.id | — |
| createdAt | DateTime | — | Default: now().  |

Composite keys / unique constraints / indexes: `@@index([status, createdAt])`; `@@index([areaId])`.

### 8.3 Enum values

| Enum | Values |
| --- | --- |
| Role | VISITOR, RESEARCHER, ADMIN |
| ProjectStatus | PLANNED, ACTIVE, COMPLETED, SUSPENDED |
| PublicationType | JOURNAL_ARTICLE, CONFERENCE_PAPER, BOOK_CHAPTER, THESIS, REPORT, DATASET |
| PublicationWorkflowStatus | DRAFT, READY_FOR_REVIEW, PUBLISHED, ARCHIVED |
| DocumentProcessingStatus | PENDING, PROCESSING, READY, FAILED |
| SummaryProcessingStatus | PENDING, PROCESSING, READY, FAILED |
| SummaryDetailLevel | SHORT, STANDARD, DETAILED |
| SummaryMode | OLLAMA, FALLBACK |
| ResourceType | DOCUMENT, DATASET, SOFTWARE, LINK |
| MessageStatus | NEW, READ, REPLIED, ARCHIVED |
| AiRole | USER, ASSISTANT |
| ApplicantCategory | STUDENT, FACULTY, RESEARCH_STAFF, EXTERNAL_COLLABORATOR |
| ResearcherApplicationStatus | PENDING, APPROVED, REJECTED |

## 9. Setup and update commands (Windows PowerShell)

Install Git, Node 22.3+ with npm, and Docker Desktop using Linux containers. The server declares Node >=20.16; PDF.js also declares specific compatible Node ranges. The following commands assume the local Docker setup. Keep Docker Desktop running. React and Express run on Windows; PostgreSQL and Ollama run in containers.

### Update an existing clone without erasing records

Stop the app with Ctrl+C, open PowerShell in the project root, then run:

```powershell
git pull --ff-only origin master
npm ci
docker compose up -d --wait postgres
npm run db:generate
cd server
npx prisma migrate deploy
npx prisma migrate status
cd ..
docker start zurc-ollama
npm run dev
```

Retain the existing server/.env. Do not reseed as part of an ordinary update. Git fetch/pull retrieves code and migrations, not users, applications, or PDFs from another laptop. Prisma generation creates a TypeScript database client; migration creates/changes tables; seed creates fictional demo data. These are three separate operations.

### Fresh clone

```powershell
git clone https://github.com/MahmoudKalekish/Zey-University-Research-Center.git
cd Zey-University-Research-Center
npm ci
Copy-Item .env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into JWT_SECRET in server/.env. Do not overwrite an existing configured .env. Example local settings (local demo database password only):

```dotenv
DATABASE_URL="postgresql://research:research@localhost:5432/research_center?schema=public"
JWT_SECRET="PASTE_THE_GENERATED_RANDOM_SECRET"
JWT_EXPIRES_IN="8h"
PORT=4000
CLIENT_URL="http://localhost:5173"
OLLAMA_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:0.5b"
OLLAMA_TIMEOUT_MS=60000
DOCUMENT_SUMMARY_BATCH_CHARS=8000
PUBLICATION_STORAGE_DIR="storage/publications"
MAX_PUBLICATION_PDF_MB=25
```

For a custom browser API origin, create client/.env:

```dotenv
VITE_API_URL="http://localhost:4000/api"
```

Vite does not read server/.env for browser configuration. Restart the API/frontend after environment changes. JWT_SECRET requires at least 32 characters. Never commit filled .env files.

Start PostgreSQL and apply the committed migrations:

```powershell
docker compose up -d --wait postgres
npm run db:generate
cd server
npx prisma migrate deploy
npx prisma migrate status
cd ..
```

Create the Ollama container only once and download Qwen:

```powershell
docker run -d --name zurc-ollama --restart unless-stopped -p 127.0.0.1:11434:11434 -v zurc_ollama:/root/.ollama ollama/ollama
docker exec zurc-ollama ollama pull qwen2.5:0.5b
docker exec zurc-ollama ollama list
```

No separate Windows Ollama installation is required. If the container already exists, use docker start zurc-ollama instead of docker run. The model is stored in Ollama's named volume, not in PostgreSQL or as a separate container image.

### Optional demo seed — destructive

Only run on a fresh/disposable demo database:

```powershell
$env:ALLOW_DESTRUCTIVE_SEED = "1"
npm run db:seed
Remove-Item Env:ALLOW_DESTRUCTIVE_SEED
npm run dev
```

The seed deletes existing records and stored publication PDFs before creating fictional teaching data. It is not a migration/update command. It creates 8 users, 12 researchers, 8 research areas, 10 projects, 34 publications, 8 events, 8 news items, 8 resources, and 5 contact messages. It does not precompute Qwen summaries or prove actual institutional affiliation.

| Demo role | Email | Password |
| --- | --- | --- |
| Admin | admin@zurc-demo.edu | Admin123! |
| Main researcher | researcher@zurc-demo.edu | Research123! |
| Other researchers | leila.nassar@zurc-demo.edu, youssef.amari@zurc-demo.edu, sarah.khoury@zurc-demo.edu | Research123! |
| Visitor | visitor@zurc-demo.edu | Research123! |
| Student visitor | student@zurc-demo.edu | Research123! |
| Inactive negative-test account | inactive@zurc-demo.edu | Research123! (sign-in blocked) |

These public fictional credentials work only after seeding and only while unchanged. They are not verified current credentials or appropriate passwords for real hosting.

### Daily operation and verification

```powershell
docker compose up -d --wait postgres
docker start zurc-ollama
npm run dev
```

Keep the dev terminal open. Website: http://localhost:5173. API: http://localhost:4000/api. Basic health: http://localhost:4000/api/health. Health alone does not test migrations or generation. Stop app with Ctrl+C. Optionally stop containers without deleting volumes:

```powershell
docker compose stop postgres
docker stop zurc-ollama
```

Do not use docker compose down -v unless deliberately erasing database data. To move real records to another PC, transfer a database backup and the matching PDF storage together. Never seed over restored records. Models, .env files, and uploaded documents do not follow a Git clone.

Code checks:

```powershell
npm test
npm run lint
npm run build
```

The default suite skips opt-in database acceptance tests. Those require a dedicated zurc_publication_test_* database and ZURC_DOCUMENT_ACCEPTANCE=1; do not run them against real records. Historical passing-test statements are not evidence that the other laptop's current environment works. No new tests were executed just to write this briefing.

### Hosting configuration

The repository includes netlify.toml, server/Dockerfile, docker-compose.server.yml, deploy/.env.example, and deploy/Caddyfile. The prepared deployment is a Netlify static frontend plus Ubuntu API/PostgreSQL/Ollama services behind Caddy HTTPS, with persistent volumes. This is optional and separate from local development. The source does not establish that a real public URL, VPS, domain, certificate, or remote deployment currently exists.

## 10. Troubleshooting reference

| Symptom | Explanation / next step |
| --- | --- |
| Researcher application status returns HTTP 500 | Apply pending migrations, generate Prisma Client, restart API, and inspect the API terminal. A missing ResearcherApplication table/client was a prior cause, not the only possible cause. |
| Visitor sees Researcher access | Expected: this means apply for approval, not granted researcher permissions. |
| No researcher profile linked | Use the application approval queue. An already-RESEARCHER account can be repaired by saving it again; visitor promotion must use verified application approval. |
| Institutional email is read-only | It uses the account email. The workflow expects an institutional address, but does not verify mail delivery or institutional domain ownership automatically. |
| Application rejected / cannot resubmit | One application per user, including reviewed records. No self-service edit/resubmit/reopen feature is implemented. Contact center for follow-up. |
| Paper absent from catalogue | It must be PUBLISHED, not DRAFT, READY_FOR_REVIEW, or ARCHIVED. |
| Project has no related papers | Admin must select the publication's project. Membership or matching topics do not link it. Only linked published papers appear. |
| Published metadata locked | General metadata needs a draft/review cycle; the dedicated project-link action is an exception. |
| Visitor cannot open PDF or summary | Expected restriction: apply and receive researcher approval. Direct API links do not bypass authorization. |
| CV overview under a research title | The actual PDF is a CV. Replace it with the correct paper and complete processing/review. Form metadata does not transform document contents. |
| Old summary immediately visible | The result is cached. Use Refresh summary for an old model result; replacing a PDF removes old document analyses. |
| Fallback summary | Model may be stopped, missing, slow, or return invalid structured output. Test local Ollama and retry. Excerpts remain labeled. |
| Answer missing information | Ask about the selected PDF; lexical matching and a small model can miss relevant evidence. Main mode searches metadata rather than every PDF. |
| Word file / scanned paper rejected | Export Word as a selectable-text PDF or perform OCR externally. |
| Prisma P1001 | PostgreSQL unavailable: check Docker, postgres health, and DATABASE_URL. |
| PostgreSQL password mismatch | An existing named volume keeps its original credentials. Changing Compose environment values does not reset them. |
| Frontend cannot reach API | Check API output, ports, client/.env, and restart Vite. Use localhost consistently; changed frontend origin can affect CORS. |
| Seed login fails | The seed may not have run or the password changed. Do not erase records by seeding just to regain access. |
| Docker uses RAM | Using terminal commands still uses Docker Desktop. Stop Ollama when not needed; inspect running model memory. Image size is not runtime RAM. |

Useful PowerShell checks:

```powershell
docker compose ps
docker stats --no-stream
docker exec zurc-ollama ollama ps
Invoke-RestMethod http://localhost:11434/api/tags
$body = @{
    model = "qwen2.5:0.5b"
    prompt = "Explain a digital twin in two sentences."
    stream = $false
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:11434/api/generate -ContentType "application/json" -Body $body
```

A successful direct model request proves availability, not full paper summarization quality. OLLAMA_TIMEOUT_MS can be raised to 120000 (maximum allowed) if CPU generation is slow; restart API. Unload Qwen with docker exec zurc-ollama ollama stop qwen2.5:0.5b; the next AI request loads it again.

## 11. Presentation guide

### Thirty-second opening

“Our project is a university research portal. It brings researchers, projects, and publications into one place. Researchers submit papers, administrators review them, and approved readers can explore PDFs with local AI and page references. Public visitors can discover the center's work without access to restricted documents.”

### Suggested slide outline

1. Problem: fragmented research information and difficulty finding evidence in papers.
2. Objectives: central catalogue, controlled submission, local document assistance.
3. Users and business workflow: guest, visitor, application approval, researcher, admin.
4. Architecture: React → Express → PostgreSQL, file storage, Ollama.
5. Data model: separate account/profile, authorship pivot, optional project link, applicant/reviewer.
6. AI pipeline: extraction, chunks, retrieval/evidence, local Qwen, output checks, citations.
7. Live demonstration: publication workflow and paper questions.
8. Implemented results, limitations, and clearly labeled future work. Do not claim scientific peer review or perfect AI accuracy.

### Five-to-seven-minute demo

1. As guest, browse projects/publications and show a public abstract with restricted PDF.
2. Use a fictional institution/account to demonstrate the application; prepare it beforehand to avoid typing long paragraphs live.
3. Admin → Researcher applications → review and approve the demo request. Do not claim real institutional verification for fictional seed data.
4. Researcher → My projects and a prepared draft. Show Ready PDF and Preview analysis.
5. Submit for review and show the redirect to workspace / Under review.
6. Admin → Publications → read PDF → approve/publish. Link it directly to a project.
7. As an authorized reader, open the seeded Campus Water Sensor Evaluation. Ask “How many confirmed leaks were detected?” Fixture fact: nine of ten. Open the Results page citation. Ask an unrelated question to demonstrate insufficient evidence.
8. Explain that a CV overview and offline fallback are not generated scientific summaries.

Use separate browser profiles/private windows for roles. Check Docker, database and model availability beforehand. Use a selectable-text research PDF that matches the publication title, not a private CV for a public research-paper demo. Publication approval controls release; citations help readers inspect statements.

### Common oral-exam questions

| Question | Answer grounded in this implementation |
| --- | --- |
| Did you train an AI? | No. We run pretrained Qwen locally and supply retrieved evidence. |
| Ollama versus Qwen? | Ollama is the runner/server; Qwen is the text model. |
| Why PostgreSQL? | Structured related records, constraints, transactions, arrays/JSON, and Prisma integration fit the catalogue. This is a design reason, not a performance benchmark. |
| Is Prisma the database? | No. It is the TypeScript access layer; PostgreSQL stores data. |
| Why React/TypeScript? | Reusable UI and compile-time type checks; runtime validation is still needed. |
| What is RAG? | Retrieve relevant evidence before generation, avoiding retraining and allowing source inspection. It does not eliminate hallucinations. |
| Are embeddings used? | No. Current retrieval is lexical matching and database relationships. |
| Does it browse the web? | No. Center mode uses records; document mode uses selected PDF text. |
| Does login allow PDF download? | Not for visitors. Approved active researcher/admin access is required. Authorized users can save documents they can read. |
| Is registration identity verification? | No. Visitor first; admin manually verifies affiliation and approves. No automatic email/ID proofing is implemented. |
| Are passwords plaintext? | No, bcrypt hashes. JWT identifies sessions and current database role/status is checked. |
| Why standalone database tables? | Event, News, Resource, ContactMessage have no implemented FKs. Keep them standalone in an accurate diagram. |
| Can researchers create/join projects themselves? | No. Admin creates projects and assigns profiles. |
| Does a project membership link papers? | No. Admin sets the paper's optional projectId. |
| Word or scans supported? | No direct Word analysis or built-in OCR; export/convert externally first. |
| What is the CV preview? | Exact source lines grouped under recognized CV headings, without Qwen generation. |
| Is a stored chat full model memory? | No. Exchanges are persisted but PDF questions are handled independently. |
| Is administrator approval peer review? | It is platform moderation, not a certified scholarly peer-review process. |
| Is the system production-certified? | No certification or complete security/AI accuracy audit is established. Describe actual controls and limits. |

Future ideas, not current functionality: OCR; Word import; semantic embeddings; larger/multilingual models; institutional SSO/email verification; application resubmission; project join requests; malware scanning; plagiarism/reference verification; document versions; improved CV line merging; streaming/history UI; distributed rate limits; automated backups; broader accessibility/performance/security testing.

## 12. Implementation source map and maintenance

| Topic | Repository location |
| --- | --- |
| Schema and migrations | server/prisma/schema.prisma and server/prisma/migrations |
| Registration and identity | server/src/services/auth.service.ts, server/src/middleware/auth.ts, client/src/auth/AuthContext.tsx |
| Application and review | server/src/routes/researcher-application.routes.ts, client/src/pages/ResearcherApplication.tsx, client/src/components/ResearcherApplicationReview.tsx |
| Admin and direct project link | server/src/routes/admin.routes.ts, client/src/components/AdminEditor.tsx |
| Draft/submission | client/src/pages/ResearcherPublicationDraft.tsx, client/src/components/PublicationDocumentPanel.tsx, server/src/services/publication-lifecycle.service.ts |
| Publication permission | server/src/services/publication-access.service.ts and publication-document.dependencies.ts |
| Main assistant | client/src/pages/Assistant.tsx, server/src/services/ai.service.ts and search.service.ts |
| PDF extraction/chunks/worker | server/src/services/documents/pdf.service.ts, chunk.service.ts, worker.service.ts |
| Summaries and CV detection | server/src/services/documents/summary.service.ts, summary-engine.ts, document-overview.ts; client/src/components/PublicationSummary.tsx |
| Document questions and retrieval | server/src/services/documents/question.service.ts, retrieval.service.ts, ollama.service.ts |
| Safe answer formatting | client/src/components/AnswerText.tsx, DocumentQuestionPanel.tsx, PageEvidence.tsx |
| Pages and public catalogue | client/src/App.tsx, client/src/pages/ListPages.tsx, Details.tsx; server/src/controllers/public.controller.ts |
| Local setup | package.json, client/package.json, server/package.json, .env.example, docker-compose.yml |
| Prepared hosting | netlify.toml, docker-compose.server.yml, server/Dockerfile, deploy/ |

These paths support verification by a developer with repository access; this file contains the context needed without reading the linked files. Keep this briefing synchronized when behavior, routes, access rules, thresholds, schema, AI pipeline, or commands change. Older guides can describe historical behavior. Writing/updating this file does not deploy code, migrate a database, or prove the current running state of any PC.
