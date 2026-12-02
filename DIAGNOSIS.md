# Codebase Findings & Diagnosis

> Scope: Static and architectural inspection of `designasylum.studio`. No application source files were modified.
> Command checks observed at audit time: `npx tsc --noEmit` (passed, 0 errors); `npm run lint` (failed, exit code 1 — 53 errors, 38 warnings).

---

## 1. Bugs & Broken Functionality

### 1.1 Client Hub (`getClientHub` & Client Hub UI)
- **Identical ternary fallback in `getClientHub()`** — [src/cms/content.ts](src/cms/content.ts#L1216-L1221):
  - Both `!g || g.projectType !== "hub"` and `!g.about?.body` execute `return slug === "sevenloop" ? fallbackClientHub : fallbackClientHub;`.
  - Any non-Sevenloop client hub missing `about.body` (or any call to `getClientHub` for an unknown or direct slug) silently renders Sevenloop's copy and imagery.
- **Five duplicate "Visit Website" buttons** — [src/components/clients/02-ClientHubBody.tsx](src/components/clients/02-ClientHubBody.tsx#L101-L121):
  - Renders 1 dark `PillButton` plus `Array.from({ length: 4 })` outline `PillButton`s, all labeled `"Visit Website"` and all pointing to `about.websiteHref`.
- **Non-functional "Read More" buttons on Project Team** — [src/components/clients/05-ClientHubProjectTeam.tsx](src/components/clients/05-ClientHubProjectTeam.tsx#L53-L59):
  - `<PillButton variant="outline" size="sm" ...>Read More</PillButton>` has neither `href` nor `onClick`, so clicking it does nothing.

### 1.2 Wrong Copy-Pasted Data in Auto-Prefill & Fallbacks
- **Wrong blog post title in prefill** — [src/cms/prefillPages.ts](src/cms/prefillPages.ts#L347):
  - When prefilling `blog-posts` for `slug: "sevenloop-brand-website-redesign"`, `title` is set to `"Top 10 Branding Agencies in Bangalore (2026 Shortlist)"` instead of the Sevenloop case study title. Because `getBlogIndex()` reads `p.title` from `blog-posts`, the `/blogs` listing displays the wrong title.
- **Wrong FAQ detail breadcrumb** — [src/cms/prefillPages.ts](src/cms/prefillPages.ts#L201), [src/cms/faqDetail.ts](src/cms/faqDetail.ts#L6), [src/cms/pageEntries.ts](src/cms/pageEntries.ts#L115):
  - `defense-tech` FAQ detail `breadcrumbCurrent` and `designedCrumb` are set to `"Sevenloop Brand Website Redesign"`, causing FAQ detail pages to display a blog post title in their breadcrumb.

### 1.3 Careers Form CV Upload Is Simulated & Discarded
- **CV file is never uploaded** — [src/components/why-design-asylum/CareersApplicationForm.tsx](src/components/why-design-asylum/CareersApplicationForm.tsx#L139-L224):
  - The upload progress bar is driven by a 1200ms `requestAnimationFrame` timer rather than an actual file upload.
  - On submit, only the string `CV: ${file.name}` is included inside `message` and posted as JSON to `/api/contact-lead` ([src/app/(frontend)/api/contact-lead/route.ts](src/app/(frontend)/api/contact-lead/route.ts)), which appends to the general contact Google Sheet. The actual CV file is discarded.

### 1.4 Broken / Missing Cache Revalidation
- **Wrong global slug and missing globals** — [src/cms/revalidate.ts](src/cms/revalidate.ts#L112-L148):
  - Line 118 matches `case "clients-page":`, whereas the registered global slug in [src/globals/ClientsIndex.ts](src/globals/ClientsIndex.ts#L17) is `"clients-index"`. Saving the Clients page in CMS hits `default:` (`revalidatePath("/")`) and never revalidates `/clients`.
  - `"careers-page"` and `"open-roles-page"` are missing from `revalidateForGlobal()`, so saving them in CMS does not revalidate `/why-design-asylum` or `/open-roles`.
  - Lines 26, 29, 53, 61, 69, and 135 call `revalidatePath` on routes that do not exist in `src/app/(frontend)` (`/blog`, `/blog/[slug]`, `/services`, `/industries`, `/solutions`).

### 1.5 Blog Index Ignores CMS `posts` List
- **CMS global `posts` array is bypassed** — [src/cms/blogIndex.ts](src/cms/blogIndex.ts#L153-L221) vs [src/globals/BlogIndex.ts](src/globals/BlogIndex.ts#L169-L173):
  - `BlogIndex` global exposes an editable `posts` array (with order, badge, title, image, and href overrides), but `getBlogIndex()` fetches all `blog-posts` sorted by `-createdAt` and ignores `doc.posts` whenever any `blog-posts` document exists.

### 1.6 Clients Index Hardcoded SVG Overlay Leak
- **Unrelated client cards get DirectMeds SVG logos** — [src/app/(frontend)/clients/page.tsx](src/app/(frontend)/clients/page.tsx#L52-L69) & [src/cms/clientsIndex.ts](src/cms/clientsIndex.ts#L195-L200):
  - Cards without an image fall back to `clientCards[0].image` (`/assets/images/clients/directmeds-cover.png`).
  - `src/app/(frontend)/clients/page.tsx` renders `/assets/images/clients/logo-left.svg` and `logo-right.svg` over every card whose `card.image === clientCards[0].image`.

### 1.7 Cross-Page Fallback Contamination & Blueprint Bugs
- **Wrong slug checks in Solution & Work-Service fetchers** — [src/cms/solutionPages.ts](src/cms/solutionPages.ts#L412-L455) & [src/cms/workServicePages.ts](src/cms/workServicePages.ts#L412-L455):
  - Both check for `cleanSlug === "branding-strategy"` / `"brand-systems"` (copied from `servicePages.ts`) and return `brandingStrategyFallback` (`"Branding agency in Pune"`).
- **Ahmedabad copy leaks onto other Location pages** — [src/cms/locationPages.ts](src/cms/locationPages.ts#L364-L382):
  - Any new location page in CMS with empty `clientTabs`, `projects`, `calloutBody`, `lead`, `sections`, or `relatedBlogs` silently falls back to Ahmedabad / GIFT City copy.
  - Lines 370–375 slice `unassigned.slice(0, 4)` without accounting for `assignedTop.length`, unlike `distributeLogosTriangle`.
- **Direct client links bypass `resolvedClientHref()`**:
  - [src/cms/servicePages.ts](src/cms/servicePages.ts#L204), [src/cms/solutionPages.ts](src/cms/solutionPages.ts#L206), [src/cms/workServicePages.ts](src/cms/workServicePages.ts#L206), [src/cms/industryPages.ts](src/cms/industryPages.ts#L207), [src/cms/locationPages.ts](src/cms/locationPages.ts#L258), [src/cms/clientsIndex.ts](src/cms/clientsIndex.ts#L211), [src/cms/workPage.ts](src/cms/workPage.ts#L234), and [src/cms/sharedBlueprintAutofill.ts](src/cms/sharedBlueprintAutofill.ts#L89) build `/clients/${slug}` directly instead of using `resolvedClientHref()` (which routes `projectType: "direct"` clients straight to `/clients/[client]/[study]`).
- **Dynamic industry route hardcodes Manufacturing breadcrumbs & dead pager** — [src/app/(frontend)/industries/[slug]/page.tsx](src/app/(frontend)/industries/[slug]/page.tsx#L67) & [src/components/branding-agency/IndustryPager.tsx](src/components/branding-agency/IndustryPager.tsx#L7-L26):
  - Every dynamic industry page receives `manufacturingBreadcrumbs` (where `Industries` points to `/`).
  - `IndustryPager` renders prev/next `<button>`s with no click handlers or links.

### 1.8 Static Routes Shadowing Dynamic `[slug]` Routes
- [src/app/(frontend)/blogs/sevenloop-brand-website-redesign/page.tsx](src/app/(frontend)/blogs/sevenloop-brand-website-redesign/page.tsx), [src/app/(frontend)/industries/manufacturing/page.tsx](src/app/(frontend)/industries/manufacturing/page.tsx), and [src/app/(frontend)/locations/ahmedabad/page.tsx](src/app/(frontend)/locations/ahmedabad/page.tsx):
  - Shadow their `[slug]` routes while hardcoding static `export const metadata` (ignoring CMS `seoTab` fields).
  - `industries/manufacturing/page.tsx` and `locations/ahmedabad/page.tsx` return `null` (blank HTTP 200 page) instead of `notFound()` if `!page`.
  - `blogs/sevenloop-brand-website-redesign/page.tsx` unconditionally renders `<FAQ>`, `<ArticleAuthor>`, `<ArticleTopics>`, and `<RelatedBlogs>` even when arrays are empty.

### 1.9 Blog Quote Avatar Hardcoded
- [src/components/blog/BlogArticle.tsx](src/components/blog/BlogArticle.tsx#L134): Quote blocks hardcode `/assets/images/blog/avatar.png` instead of using `bylineAvatar` or a block-level image.

---

## 2. Hardcoded Values That Should Not Be Hardcoded

- **Conflicting & hardcoded Footer contact details** — [src/components/sections/15-Footer.tsx](src/components/sections/15-Footer.tsx#L42-L53), [src/components/clients/11-CaseStudyFooter.tsx](src/components/clients/11-CaseStudyFooter.tsx#L54-L68), [src/data/footer.ts](src/data/footer.ts#L17-L95), [src/data/contactPage.ts](src/data/contactPage.ts#L15-L35):
  - `15-Footer.tsx` hardcodes `accounts@designasylum.in` and `+91 8547807934`.
  - `11-CaseStudyFooter.tsx` hardcodes `+91 85478 07934`, `hello@designasylum.in`, and `"Pune, India"`.
  - `data/footer.ts` Sales column has `+91 9767085896` and `+91 9158315015`.
  - Both footers hardcode `"© Design Asylum 2026"`, `"Last updated 10 June 2026"`, `"Built in-house by Asylum Build"`, and `FOOTER_SOCIAL_LINKS` outside the `SiteFooter` CMS global.
- **Hardcoded GTM container ID fallback** — [src/components/analytics/GoogleTagManager.tsx](src/components/analytics/GoogleTagManager.tsx#L3-L4):
  - Falls back to `"GTM-TP3F8PRP"` when `NEXT_PUBLIC_GTM_ID` is unset, firing production tracking on local/preview environments.
- **Hardcoded `PAYLOAD_SECRET` fallback** — [src/payload.config.ts](src/payload.config.ts#L156):
  - Falls back to `"dev-only-change-me-32-chars-min!!"` even in production if `PAYLOAD_SECRET` is omitted.
- **Hardcoded `/clients/sevenloop` fallbacks** — [src/cms/content.ts](src/cms/content.ts#L462), [src/components/sections/08-PortfolioGrid.tsx](src/components/sections/08-PortfolioGrid.tsx#L9):
  - Unresolved client references route to `/clients/sevenloop`.
- **Hardcoded Client Hub subheading fallback** — [src/components/clients/01-ClientHubHero.tsx](src/components/clients/01-ClientHubHero.tsx#L64-L72):
  - Empty `subheading` renders hardcoded `"Design Agency for Manufacturing Firms... Aviation Design Agency..."`.
- **Hidden `ContactPage` global ignored** — [src/cms/contactPage.ts](src/cms/contactPage.ts#L33-L54) & [src/globals/ContactPage.ts](src/globals/ContactPage.ts#L15-L18):
  - `getContactPage()` only reads SEO fields from DB and returns hardcoded `offices`, headings, and form copy from `src/data/contactPage.ts`.
- **Breadcrumb parent URLs & stale path constants** — [src/data/brandingAgencyPage.ts](src/data/brandingAgencyPage.ts#L1-L6), [src/data/manufacturingIndustryPage.ts](src/data/manufacturingIndustryPage.ts#L6-L9), [src/data/ahmedabadLocationPage.ts](src/data/ahmedabadLocationPage.ts#L6-L9):
  - `"Services"`, `"Industries"`, and `"Locations"` breadcrumb items link to `"/"`, and `BRANDING_AGENCY_PATH` still points to `/blogs/branding-agency-in-pune` (which redirects to `/services/brand-systems`).

---

## 3. Lint Errors, Dead Code & Duplication

- **ESLint fails (`npm run lint` -> exit 1; 53 errors, 38 warnings)**:
  - **51 `@typescript-eslint/no-explicit-any` errors**: [src/cms/prefillPages.ts](src/cms/prefillPages.ts) (17), [src/scripts/seed.ts](src/scripts/seed.ts) (14), [src/scripts/seedIndustryAndServicePages.ts](src/scripts/seedIndustryAndServicePages.ts) (20).
  - **2 `prefer-const` errors**: [src/scripts/migrateLegacyGlobalsToCollections.ts](src/scripts/migrateLegacyGlobalsToCollections.ts#L13) (lines 13 and 206).
  - **Unused symbols** (`@typescript-eslint/no-unused-vars`): `src/cms/brandingStrategy.ts`, `src/cms/manufacturingIndustry.ts`, `src/cms/clientsIndex.ts`, `src/cms/workPage.ts`, `src/components/sections/02-LogoMarquee.tsx`, `src/fields/caseStudyFields.ts`, `src/scripts/seed.ts`.
  - **38 `<img>` warnings** (`@next/next/no-img-element`): `src/app/(frontend)/clients/page.tsx`, `src/app/(frontend)/team/[slug]/page.tsx`, `src/components/studio/StudioFit.tsx`.
- **Dead / unused modules**:
  - [src/cms/ahmedabadLocation.ts](src/cms/ahmedabadLocation.ts) (`getAhmedabadLocation` is unused; `ahmedabad-location` global is not in `src/payload.config.ts`).
  - `getBrandingStrategy` in [src/cms/brandingStrategy.ts](src/cms/brandingStrategy.ts#L166) and `getManufacturingIndustry` in [src/cms/manufacturingIndustry.ts](src/cms/manufacturingIndustry.ts#L152) have zero callers.
- **Debug `console.log` statements in media serving**:
  - [src/cms/media.ts](src/cms/media.ts#L79) and [src/app/(payload)/api/media/file/[...filename]/route.ts](src/app/(payload)/api/media/file/[...filename]/route.ts#L52) log on media lookups/requests.
- **Code duplication**:
  - Blueprint page fetchers/parsers duplicated across `src/cms/servicePages.ts`, `src/cms/solutionPages.ts`, `src/cms/workServicePages.ts`, and `src/cms/industryPages.ts` (~1,820 lines) and their page routes (`services/[slug]`, `solutions/[slug]`, `work/[slug]`).
  - Client-card image/slug lookup duplicated between `src/cms/clientsIndex.ts` and `src/cms/workPage.ts`.
  - Lead form validation/submission duplicated across `ContactInquiryForm.tsx`, `ContactLeadForm.tsx`, `TalkAboutBrand.tsx`, and `CareersApplicationForm.tsx`.
  - Fingerprint read/write helpers duplicated between `src/cms/ensureSchema.ts` and `src/cms/prefillPages.ts`.
