# Verified research data snapshot

Retrieved/reviewed: **3 December 2026**. Requested institution: **Lebanese University**. The application retains **Zey Uni** branding; that branding does not imply that sourced academics belong to another institution.

The fixture is `server/prisma/fixtures/verified-researchers.ts`. Each source entry identifies supported fields and source date when known. Historical affiliations do not establish current appointments. Unknown current rank, interests, photographs and ORCIDs remain absent. Profiles do not represent authenticated identity ownership.

Profile display names include **Dr.** as requested by the project owner. Migration `20261203170000_doctor_profile_titles` updates the five previously imported plain names, preserving IDs, URLs and independently corrected names. New imports use the title directly. After applying pending migrations, run `npm run db:import-verified` to create profiles that have not been imported yet.

## People and identity decisions

| Requested name | Imported identity and supported facts | Evidence and limitations |
| --- | --- | --- |
| Dr. Jalal Abdelhalim | **Pending; not imported.** | Searches for the exact name and spaced variants did not establish a sufficiently specific primary academic source linking this identity to Lebanese University. Do not substitute Jalal Halwani or another namesake. An official profile or unambiguous paper is needed. |
| Mirna Atieh | Mirna Atieh; Lebanese University, historical affiliation | [Publisher's 2022 article PDF](https://www.cai.sk/ojs/index.php/cai/article/download/2022_1_330/1150/14936), first and final pages. Faculty/department appear in the dated biography. Current rank and email absent. |
| Nada Meskaoui | Nada Meskaoui; Lebanese University, Hadath, historical affiliation | [Publisher's 2009 WSEAS PDF](https://www.wseas.us/e-library/transactions/computers/2009/31-422.pdf), first page. Old personal email deliberately omitted. Do not conflate with a coaching-directory namesake. Current rank unknown. |
| Ali El Moussaoui | Display spelling retained; source uses Dr. Ali El-Moussaoui; Lebanese University | [Author-deposited SSRN paper](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5230383), posted 25 April 2025. Repository author metadata is not independent appointment verification or a peer-review claim. Email/rank absent. |
| Ali Kalakech | Ali Kalakech; Lebanese University; `akalakech@ul.edu.lb` | [Official council directory](https://www.ul.edu.lb/en/colleges-faculties-branches-council/324/326/) from preceding audit. [MECS Press biography](https://www.mecs-press.org/authors/112544.html) independently supports institution. Its rank is undated; current position remains blank. Publisher's old personal email omitted. |
| Yehia Al Rabih | **Yahia Rabih**, directory spelling; Lebanese University; `yahia.rabih@ul.edu.lb` | [Official council directory](https://www.ul.edu.lb/en/colleges-faculties-branches-council/324/326/) from preceding audit. [Publisher's 2020 issue contents](https://www.igi-global.com/pdf.aspx?tid=243376&ptid=229868&ctid=15&t=table+of+contents&isxn=) also associate Yahia Rabih with Lebanese University, Beirut. This transliteration match is an explicit editorial identity decision within the user-confirmed institution; rank unknown. |

Some pages intermittently returned fetch errors. Council facts reuse the preceding audit's evidence, not a fresh successful page fetch. CAI/WSEAS PDFs and MECS were successfully read; SSRN/IGI metadata were available through indexed publisher/repository results. These limits remain visible for institutional review.

## Publication imported for review

One record is imported as **DRAFT**, never automatically published:

*Modified Binary Exponential Backoff Algorithm to Minimize Mobiles Communication Time*. Ibrahim Sayed Ahmad; Ali Kalakech; Seifedine Kadry. *International Journal of Information Technology and Computer Science*, 6(3), 20–29. Published **8 February 2014**. DOI **10.5815/ijitcs.2014.03.03**. [Publisher article and affiliations](https://www.mecs-press.org/ijitcs/ijitcs-v6-n3/v6n3-3.html).

An original short description replaces the complete publisher abstract. Ali Kalakech is linked at author position 2; the complete sourced byline is stored in contributorNames and displayed in the catalogue, publication details and assistant. Only the verified directory profile is linked; no unsourced profiles or accounts are created for the other authors. Review all metadata before publication. Other historical papers are not imported merely because author names match. No artificial dates are used for year-only metadata.

## Safe import

Apply migrations and generate Prisma first, including nullable researcher emails. From the repository root:

```sh
npm run db:import-verified
```

`importVerifiedData(store)` exposes only researcher/publication create-only upserts and returns fixture counts plus pending identities. The CLI runs one transaction. Stable prefixed IDs/slugs distinguish these records from demo data. Existing records are preserved using empty updates, including administrator corrections. Rerunning adds no duplicates. Conflicting slug/email/DOI fails the transaction rather than merging, claiming or relinking existing data. Resolve collisions manually without deleting records merely to make import succeed.

The importer creates **no accounts, credentials, account links, projects, email or outbox records**. It never calls the destructive demo seed or associates its fictional papers with real people. Fabricated scholarly identifiers/resolver URLs have been removed from the demo seed; its remaining people/papers are fictional fixtures.

Regression verification uses an in-memory database boundary. **No import has been run against the application database.** Database transaction/uniqueness acceptance and institutional review remain deployment steps.
