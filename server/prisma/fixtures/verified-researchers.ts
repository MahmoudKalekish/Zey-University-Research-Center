/** Evidence snapshot: 2026-12-03. See docs/VERIFIED_RESEARCH_DATA.md. */
export const retrievedAt = "2026-12-03";
const council = "https://www.ul.edu.lb/en/colleges-faculties-branches-council/324/326/";
export const verifiedResearchers = [
  {
    id: "verified-lu-mirna-atieh", slug: "lu-mirna-atieh", name: "Dr. Mirna Atieh",
    email: null,
    position: "", affiliation: "Lebanese University",
    biography: "The author biography accompanying a 2022 Computing and Informatics article identifies Mirna Atieh with the Lebanese University, Faculty of Economic Sciences and Business Administration, Department of Business Computer. This is a historical source; the present appointment has not been confirmed.",
    interests: [],
    sources: [{ url: "https://www.cai.sk/ojs/index.php/cai/article/download/2022_1_330/1150/14936", facts: ["name", "affiliation", "biography"], sourceDate: "2022" }],
  },
  {
    id: "verified-lu-nada-meskaoui", slug: "lu-nada-meskaoui", name: "Dr. Nada Meskaoui",
    email: null, position: "", affiliation: "Lebanese University",
    biography: "A 2009 WSEAS Transactions on Computers article lists Nada Meskaoui with Lebanese University in Hadath, Lebanon. The source establishes this historical affiliation; the present appointment has not been confirmed.",
    interests: [],
    sources: [{ url: "https://www.wseas.us/e-library/transactions/computers/2009/31-422.pdf", facts: ["name", "affiliation", "biography"], sourceDate: "2009" }],
  },
  {
    id: "verified-lu-ali-el-moussaoui", slug: "lu-ali-el-moussaoui", name: "Dr. Ali El Moussaoui",
    email: null, position: "", affiliation: "Lebanese University",
    biography: "An author-deposited SSRN paper posted in April 2025 lists Dr. Ali El-Moussaoui with Lebanese University. This profile retains the requested display-name spelling; the source uses El-Moussaoui.",
    interests: [],
    sources: [{ url: "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5230383", facts: ["name variant", "affiliation", "biography"], sourceDate: "2025-04-25" }],
  },
  {
    id: "verified-lu-ali-kalakech", slug: "lu-ali-kalakech", name: "Dr. Ali Kalakech",
    email: "akalakech@ul.edu.lb", position: "", affiliation: "Lebanese University",
    biography: "Lebanese University's faculty council directory lists Ali Kalakech. A MECS Press author profile also identifies him with the university's Faculty of Economics and Business Administration. The publisher describes an associate professorship; its date and the present academic rank have not been confirmed.",
    interests: [],
    sources: [{ url: council, facts: ["name", "email", "affiliation"], sourceDate: null }, { url: "https://www.mecs-press.org/authors/112544.html", facts: ["biography"], sourceDate: null }],
  },
  {
    id: "verified-lu-yahia-rabih", slug: "lu-yahia-rabih", name: "Dr. Yahia Rabih",
    email: "yahia.rabih@ul.edu.lb", position: "", affiliation: "Lebanese University",
    biography: "Lebanese University's faculty council directory lists Yahia Rabih. IGI Global's 2020 International Journal of Software Innovation issue contents also list an author of this name with Lebanese University, Beirut. The directory spelling is used for the requested Yehia Al Rabih.",
    interests: [],
    sources: [{ url: council, facts: ["name", "email", "affiliation"], sourceDate: null }, { url: "https://www.igi-global.com/pdf.aspx?tid=243376&ptid=229868&ctid=15&t=table+of+contents&isxn=", facts: ["biography"], sourceDate: "2020" }],
  },
];

export const pendingResearchers = [
  { requestedName: "Dr. Jalal Abdelhalim", reason: "No sufficiently specific primary academic source connecting this exact identity to Lebanese University was established. No profile or publication is imported." },
];

export const verifiedPublications = [
  {
    id: "verified-doi-10.5815-ijitcs.2014.03.03",
    slug: "verified-modified-binary-exponential-backoff-2014",
    title: "Modified Binary Exponential Backoff Algorithm to Minimize Mobiles Communication Time",
    publicationDate: "2014-02-08T00:00:00.000Z",
    doi: "10.5815/ijitcs.2014.03.03",
    venue: "International Journal of Information Technology and Computer Science",
    type: "JOURNAL_ARTICLE" as const,
    // An original short description, not a reproduction of the publisher abstract.
    abstract: "This article studies a change to binary exponential backoff intended to reduce communication time between mobile devices on a wireless network.",
    externalUrl: "https://www.mecs-press.org/ijitcs/ijitcs-v6-n3/v6n3-3.html",
    authors: [{ researcherId: "verified-lu-ali-kalakech", order: 1 }],
    authorNames: ["Ibrahim Sayed Ahmad", "Ali Kalakech", "Seifedine Kadry"],
    sources: [{ url: "https://www.mecs-press.org/ijitcs/ijitcs-v6-n3/v6n3-3.html", facts: ["title", "publicationDate", "doi", "venue", "type", "authorNames", "affiliation", "abstract summary"], sourceDate: "2014-02-08" }],
  },
];
