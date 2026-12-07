# Project 2 · Codex handoff · context v1.3

## Recent design-data updates

- Manual BOM mapping supports sheet and header-row selection, RapidFuzz suggestions, and browser-local mapping profiles. Cached Excel quantities and independent hierarchy roll-ups remain separate. The TMG-400 radiator-tube line returned 84 by both paths.
- STEP and solid IGES support source-face clearance and candidate thickness with witness points. The browser viewer supports inspection, hover highlighting, approximate point measurement, connection markers, individual deletion and undo. STEP XDE can expose declared materials and display colors through an optional isolated OCP interpreter.
- DXF and DWG support linked 2D drawing previews, drawing dimensions, tolerances, relevant notes and entity inventories. DWG uses GNU LibreDWG and a converted DXF representation for drawing references. Tests used synthetic DXF/DWG drawings, including AC1015. Proprietary entities and additional DWG versions remain to be validated.
- Spreadsheet previews and source-cell references remain available. Reports can be previewed and downloaded as PDF. HTML download was retired. Test uploads and derived reports stay local.

## Design-data prototype status

The design-data pipeline now has an interactive local review interface. The industrial baseline and the earlier PE1701 evidence demonstration remain below. Treat engineering checks, factory data access and acceptance as pending until confirmed by the responsible engineer.

### Implemented

- **STEP / STP:** `cad.py` uses FreeCAD `Part` for geometry, `Import` for assembly labels and placements, and `MeshPart` for WebGL display meshes. The overview records model-axis extents and solid count. Per-solid results include bounds, volume, surface area and centroid. Assembly object IDs and solid indices have independent provenance. Imported material assignments are recorded when exposed, with FreeCAD's default excluded. Axis choices can display external height, width and depth for the whole model or one solid. Operating orientation and installed configuration require confirmation.
- **Targeted CAD evidence:** Retain model and solid dimension facts, and the diameter and face index of the largest inward-facing cylindrical surface found on each applicable solid. The role of the surface remains unverified. The viewer highlights the solid, and details retain the face locator. Reviewers can also navigate to the solids that determine an outer boundary. Stable links to manufacturing parts and automatic functional identification remain open.
- **BOM / parts lists:** `workbook.py` uses `openpyxl` for XLSX and Python's CSV reader for UTF-8 CSV. It finds a supported header, maps aliases, and extracts rows with source locators. CAD body/family IDs, manufacturer part codes, line numbers and reference designators remain distinct. The reader preserves per-parent quantities, total quantity formulas, counts in the CAD model and quantities of unconfirmed scope as separate facts. It records inferred names as candidates. Formula values require a separately available calculation result. The XLSX cell inventory remains available as a separate mode.
- **Local review UI:** `gui.py`, `gui.html`, `cad-viewer.js` and `file-tree.js` provide uploads, browser-local file storage and reopen/delete controls, searchable paged results, BOM cell-context preview, STEP solid highlighting and coverage reporting. Coverage is counted against the full extracted population for each metric. Reports use the Elsewedy Electric site red (#D71921), neutral backgrounds and a project-specific transformer symbol. The generated HTML report can be previewed and downloaded, the summary printed, and structured results exported as JSON.
- **Data boundaries:** The approved Trihal and BOM files were used locally for testing. User uploads, test files, generated previews and derived reports are kept out of this commit. The browser file list is local to that browser profile. Releases and compliance decisions remain under authorized human review.

### Verified on development files

- Simplified Trihal STEP: 69 solids, whole-model extents X 1018.40, Y 1901.62 and Z 1638.00 mm. The prototype exposed no material assignment. It measured 37 solids with an inward-facing cylindrical surface. Solid 1 includes a 314.6 mm candidate diameter on face 7. These values describe the imported geometry.
- Trihal spreadsheets: 69 individual CAD body rows and 24 geometry-family rows. The distinction between a CAD count and a manufacturing quantity is preserved.
- Six additional XLSX/CSV samples exercised flat and multi-level layouts, distinct quantity scopes and mixed evidence status. EPC9171 extraction recovered all 134 source rows, including four with reference and quantity but no description. Thirty-four rows exposed a part code. Repeated printed line numbers were preserved by source row.
- Browser checks exercised search and paging, source-cell navigation, STEP highlighting, browser file persistence, template previews, HTML download and responsive layouts. This is development verification on selected files. Factory KPI and engineering accuracy validation remain pending.

### Next decisions

- Agree the next user-selected file and one measurable check. Options include a DXF dimension/tolerance pilot or a STEP feature measurement with an engineer-confirmed component and surface. The construction BOQ was reviewed as a different evidence scope. Its grouped pricing columns and implicit unit column still need dedicated support.
- Build the separate customer-specification pipeline and versioned comparison rules. Cross-file BOM-to-STEP matching needs shared part identifiers or engineer-confirmed links and revision checks. Preserve missing and ambiguous evidence and retain engineer sign-off.
- The earlier full-document PE1701 milestone is still a proposal. Discuss its scope and file choice before implementation.

## Earlier prototype handoff (v1.1)

## Current status and next task

This update records the student prototype. The original v1.0 baseline follows in full. Its intake status and proposed timeline refer to the industrial project. Factory progress, access, engineering rules and sign-off remain unconfirmed.

### Implemented and exercised locally in v0.1

- verify.py reads a manually selected PE1701 PDF page and a manually cropped BOM image. The original page labels 16 and 31, question 41, drawing reference 3545-A001, input roles, exact hashes, phrase pattern and expected grid shape are configured by hand. Tesseract reads the text, detects the gauge in the table and reads its item number and quantity. Observed row 7, printed item 21, quantity 1. OCR of the supplier code is unreliable. Presence in design does not prove installation or leak detection performance. report.html presents the evidence. report.json records a preliminary result, Needs Review and no approval. There is no sign-off UI.
- cad.py independently measures the simplified Schneider Trihal STEP. FreeCAD 1.0.0 returned 69 solids and extents X 1018.40, Y 1901.62, Z 1638.00 mm. Material, installed height and production part count are unresolved.
- workbook.py inventories XLSX cells, formats, formulas and merged ranges. Condition extraction and matching remain open. No language model, general document parser, database or production approval workflow is integrated.
- Earlier manual checks covered missing and duplicate evidence, unreadable quantity, CAD dimensions and a synthetic workbook. These small checks do not validate project KPIs.

### Agreed direction

Use shared native parsers and visual extraction for two pipelines. The first produces atomic customer requirements, the second design evidence. Assign roles down to a column or region when a document mixes both. Preserve raw content, parent headers, conditions, units, revisions, extraction method and exact locators. Cache identical images without dropping occurrences or their context. Near-duplicates require difference review. Chart estimates require review. Compare using approved deterministic rules and retain human sign-off.

### Next milestone proposed for the new conversation

Start with the complete 104-page public response at references/PE1701-responses.pdf. Locate the requirement and BOM automatically across all pages, without manually choosing pages, bounding boxes, row counts or known answers. Handle native text and scanned regions, log unreadable regions and return page coordinates for both the quoted sentence and evidence row. Preserve hashes as provenance. Keep the current pinned demo reproducible. The milestone is initially scoped to gauge presence.

Compare against the reference above only after extraction. Test reordered pages, missing and duplicate evidence, negation, unreliable numeric OCR, changed revisions and unrelated documents. Abstain on ambiguity. After this milestone extend extraction to further requirements, tables and spreadsheet contexts. Development was paused for repository handoff.

### Reference boundaries

- Shepaug PE1701 is a public project filing and owner response, with JCL drawings and an accessory schedule. CSVs in the reference ZIP are manually prepared comparison aids.
- Trihal reports and spreadsheets are derived geometry inventories. Functional labels require confirmation. The STEP and related reports belong to a different project.
- EXN75T3H reference ZIP contains two independent projects. CESI B7009461 is a separate Elsewedy test certificate. None supplies approved design evidence for Shepaug.
- Public source files remain subject to their original terms. Only cleared samples belong in version control.

[Official Shepaug docket](https://portal.ct.gov/csc/3_petitions/petition-nos-1701-1800/pe1701)

---

## Original project baseline

# Project 2 — AI-Based Transformer Design Verification

**Master Project Description & AI Context | Version 1.0 | 30 November 2026**

- **Official title:** AI-Based Verification of the Final Transformer Design (3D / CAD) Against Customer Technical Specifications.
- **Industrial partner:** Elsewedy Electric – Transformers, Design / Engineering.
- **Academic partner:** ElSewedy University of Technology (SUTech), Innovation Center.
- **Category:** Technology / AI; process and product innovation (engineering tool).
- **Document purpose:** Standalone context for developers, AI assistants, engineering mentors, researchers and stakeholders. It describes the business problem, source requirements, proposed implementation, validation strategy and unresolved decisions.
- **Status:** Intake records the project as Idea and prototype as Not Started; actual current progress has not been independently confirmed.
- **Scope:** Project 2 only. Smart Procurement, Buying Card, supplier catalogue integration and unified item coding are explicitly excluded.

## 0. Instructions for any AI assistant using this document

Treat this file as the baseline project context, not as a final approved engineering specification. Do not assume missing factory facts, software, standards editions, tolerances, design values, budgets or approvals. Distinguish **SOURCE** (stated in project documents), **PROPOSED** (recommended implementation), **EXAMPLE** (synthetic illustration), and **TBD** (requires confirmation). Preserve the original business objectives when suggesting architecture, code or features. Never invent compliance evidence. Never use AI-generated engineering values as authoritative evidence. Do not send confidential data to external AI services without explicit factory authorization. Do not replace the responsible engineer's sign-off. When making changes, identify affected requirements, assumptions, risks, tests and interfaces; update this context as decisions are approved. Prefer practical, testable, incremental solutions over speculative full automation. This document is not a substitute for customer contracts, approved design documents or engineering standards.

## 1. Executive summary [SOURCE]

Each transformer order has customer technical specifications that may contain extensive electrical, mechanical, accessory, environmental and standards-related requirements. Engineers interpret these documents, prepare electrical and mechanical designs, and create final CAD/3D models, drawings, bills of materials (BOMs) and design calculation sheets. Today, checking that every requirement is represented correctly in the final design relies heavily on manual review. Missed requirements and mismatches can surface during design approval, manufacturing, testing or after delivery, when corrections are costly.

The project aims to develop an AI-assisted engineering verification platform that extracts individual customer requirements, extracts available final-design parameters, maps requirements to supporting evidence, applies validated comparison rules and produces a traceable compliance matrix. The engineer reviews findings, confirms or corrects them, and remains the final decision maker before release to manufacturing. A factory-validated minimum viable product (MVP) is the six-month objective, not a fully autonomous transformer designer or a guarantee of defect-free manufacturing.

**Core principle: AI understands and assists mapping; engineering rules verify; authorized engineers approve.**

## 2. Business context and current process [SOURCE]

### 2.1 As-is workflow

1. Customer sends a technical specification, including text, tables and attachments.
2. Engineer interprets the specification and prepares a compliance/deviation list.
3. Electrical and mechanical designs, CAD models, drawings and design data are prepared.
4. Engineer manually cross-checks the final design against the customer requirements, often using checklists and peer reviews.
5. Design is reviewed and released through the existing approval process; overlooked issues may surface later.

Manual checklists and peer reviews are useful but depend on individual expertise, are not necessarily complete for every customer and do not systematically compare the actual design data with each requirement.

### 2.2 Pain points and impact

- Long, differently formatted customer specifications; requirements distributed across paragraphs, tables and attachments.
- Repetitive manual review and schedule pressure; no systematic requirement-to-design evidence record.
- Redesign of drawings, parts or active parts; manufactured component rework and scrap.
- Production delays, FAT (factory acceptance test) failures, customer rejection and late-delivery penalties.
- Engineering hours consumed by repeated checks and revision loops; risk to customer satisfaction and repeat orders.
- Affected parties: electrical/mechanical engineering, tendering, quality, production, testing, project management and the customer.
- Potential sustainability benefit: less wasted copper, core steel, oil, insulation and rework energy.
- Actual frequency and financial cost of historical deviations must be established by the business unit (BU); no baseline values are supplied.

## 3. Transformer domain primer [PROPOSED explanatory context]

A transformer transfers electrical energy between circuits by electromagnetic induction, typically changing AC voltage. It is an engineered-to-order product whose design depends on rating, application, insulation, thermal performance, losses, mechanical envelope and customer-specific features. The system checks documentary and design evidence, not actual operating performance unless suitable validated test data are explicitly included later.

| Concept/component | Meaning and relevance to verification |
|---|---|
| Core | Magnetic flux path, generally laminated electrical steel; design evidence may include material and geometry. |
| HV/LV windings | Conductors forming high/low voltage circuits; electrical rating and winding arrangements may be documented in calculation sheets. |
| Active part | Core and windings with associated insulation/supports. |
| Insulation | Electrical separation; insulation levels and clearances require approved engineering evidence. |
| Tank | Enclosure for liquid-filled transformer designs; mechanical dimensions and features may be represented in CAD. |
| Bushings | Insulated connections through an enclosure; type, ratings and quantities may be specified. |
| Tap changer | Alters effective turns ratio for voltage adjustment; range, steps, type and positions may be specified. |
| Cooling | Heat-removal arrangement; ONAN = oil natural air natural; ONAF = oil natural air forced. Applicable design depends on transformer type. |
| Radiators/fans | Cooling equipment, where applicable; count and properties may be represented in BOM/CAD. |
| Conservator | Accommodates oil expansion in applicable designs; not present in every transformer. |
| Accessories/protection | Examples: oil-level indicator, temperature indicator, pressure relief device, Buchholz relay where applicable. |
| Rated power | Apparent power, normally kVA or MVA; may vary by cooling stage. |
| Rated voltage/frequency | Nominal voltage (HV/LV/other windings) and frequency, with operating context. |
| Vector group | Winding connection and phase displacement designation, e.g. Dyn11. |
| Impedance | Short-circuit impedance, typically percentage at stated reference conditions. |
| Losses | No-load and load losses under defined conditions; not reliably derivable from generic CAD geometry. |
| Temperature rise | Thermal rise under specified operating and cooling conditions; requires design calculations or appropriate test evidence. |
| BIL/insulation level | Impulse withstand level terminology; preserve the customer's exact terminology and relevant standards context. |
| BOM | Bill of materials; identifies components, quantities and attributes, not necessarily their geometric positions. |
| CAD/PDM | Computer-aided design / product data management; models and managed engineering metadata/revisions. |
| GA drawing | General arrangement drawing, commonly showing overall envelope and component arrangement. |
| NCR | Nonconformance report; useful for historical deviation ground truth and impact analysis. |

IEC 60076 and IEEE standards are referenced in the intake. Exact applicable parts, editions, clauses, contractual precedence and numerical limits must be confirmed by engineering. Do not assume the factory uses one transformer type, one CAD program or one universal tolerance.

## 4. Objectives, success measures and non-goals

### 4.1 Source objectives and KPIs

| Metric | Source target | Interpretation / measurement proposal |
|---|---|---|
| Post-release specification-related design deviations | ≥70% reduction (intake B27/B39) | Compare normalized deviations per order for comparable baseline and pilot cohorts. |
| Design-vs-spec review time | ≥50% reduction (B27/B38) | Compare end-to-end engineering review time including corrections and confirmations. |
| Requirement extraction recall | ≥90% (B27/B77) | Correctly extracted gold requirements / all gold requirements. Define correctness with engineers. |
| Traceability | 100% of requirements traced to design value in matrix (B27); proposal requires every finding to reference requirement and supporting data or rule | Every requirement must have a recorded evidence linkage or explicitly documented evidence gap. Actual valid design-evidence coverage must be measured separately; missing evidence cannot be counted as a successful match. |
| Known testable deviation detection | ≥90% within agreed pilot rules (proposal p.6) | Detected known deviations / known testable deviations; separately report false positives and inconclusive results. |
| Rework/redesign cost | Reduction; no numeric target (B27/B36) | Finance validates avoided cost against historical NCR/deviation baseline. |
| Usability | Engineers find report useful and complete agreed pilot tasks | Structured UAT and documented feedback. |
| Payback | Target <12 months (B46) | Finance validation; not guaranteed. |

These are proposed targets, not achieved results. Final acceptance criteria and baselines are to be agreed in discovery. The challenge aspiration of no missed requirement is not a guarantee. The pilot may demonstrate detection and review efficiency before enough post-release outcomes exist to validate long-term impact.

### 4.2 In scope [SOURCE]

Specification ingestion; structured requirement extraction; design data extraction from agreed CAD/PDM workflow, drawings, BOM and design sheet; AI-assisted mapping; explicit engineering checks; tolerance-aware comparison; compliance matrix and dashboard; evidence references; human review and sign-off; correction tracking; knowledge base concept; pilot validation, documentation and handover.

### 4.3 Out of scope for initial MVP [PROPOSED]

Automatic transformer design generation; autonomous modification of CAD; replacing electrical, thermal, mechanical or insulation simulations; certifying standards compliance without approved evidence; automatic manufacturing release; all CAD formats and all transformer types; real-time ERP/PDM write-back; production-scale enterprise rollout; training a foundation model from scratch; procurement features. Changes to scope require agreed change control.

## 5. Target workflow and architecture

### 5.1 Source workflow

```mermaid
flowchart TD
  A[Customer specifications] --> B[AI requirement extraction]
  B --> C[Structured requirements]
  D[Final CAD drawings BOM design sheet] --> E[Design data extraction]
  E --> F[Structured design parameters]
  C --> G[Rules and AI comparison]
  F --> G
  G --> H[Compliance matrix and dashboard]
  H --> I[Engineer review and sign-off]
  I --> J[Existing manufacturing release process]
```

### 5.2 Proposed layered architecture

- **Ingestion:** authenticated project/order workspace; upload approved documents; file-type validation, checksum, revision metadata and access checks.
- **Document pipeline:** native text extraction first; OCR for scans only as needed; layout-aware table extraction; page, bounding-box or cell provenance; handle attachments and document revisions.
- **Requirement extraction:** LLM/NLP generates schema-constrained atomic requirements; validate schema; normalize units and terminology; retain exact source snippet and location; flag ambiguity.
- **Design extraction:** separate adapters for design sheets, BOM, drawings, CAD/PDM metadata or agreed native/exported formats; extract actual values, geometry when supported, component IDs and provenance. Do not infer unsupported values.
- **Mapping:** deterministic canonical keys first, aliases and semantic retrieval/LLM suggestions second; consider winding, cooling stage, component, reference conditions and revision. Ambiguous or conflicting matches go to review.
- **Rules engine:** typed comparisons using approved rule versions, units, limits, tolerances and applicability conditions. Keep calculations deterministic and auditable.
- **Review/reporting:** matrix with filters, evidence viewer, engineering decisions, comments, correction history and exported report.
- **Persistence:** relational metadata store, controlled document storage, immutable or append-only audit history, versioned rules and extracted data. Optional retrieval index for terminology and approved references.
- **Operations/security:** job processing, retries, monitoring, authentication, role-based access, backup and secure AI deployment.

The architecture is a recommendation, not an approved technology stack. Begin with key electrical parameters from design sheets/BOM, then mechanical/accessory checks and one agreed CAD extraction workflow. The final MVP should include the agreed CAD-data prototype, not silently drop it.

## 6. Input data and factory data contract

### 6.1 Required data [SOURCE]

5–10 historical transformer orders with paired customer specification and final design package (anonymized or under NDA); known-deviation cases; CAD/PDM access or exported model properties; drawings, BOM, calculation/design sheets; an approved AI environment; workstation/GPU if needed for local models; transformer design mentor and 1–2 engineers for pilot validation.

### 6.2 Proposed input inventory

| Artifact | Candidate format (not confirmed) | Extractable evidence |
|---|---|---|
| Customer specification and amendments | PDF/DOCX; approved attachments | Clauses, tables, requirements, revisions, conditions |
| Design calculation sheet | XLSX/CSV/PDF | Ratings, losses, impedance, thermal/electrical parameters |
| BOM | XLSX/CSV/PDM export | Part IDs, quantity, manufacturer/type, attributes |
| CAD/PDM metadata | Native API or property export | Assembly tree, component IDs, parameters, revision |
| 3D geometry | Agreed native format or STEP if validated | Envelope and selected geometric dimensions; limited metadata in neutral formats |
| Engineering drawings | PDF/DWG/DXF or approved exports | Explicit dimensions, notes, component arrangement |
| Compliance/deviation list | Approved existing format | Negotiated exceptions and historical engineer decisions |
| NCR and review records | Approved export | Known deviations, impact, ground truth |

Required metadata per file: order ID, document ID, type, revision, effective date if known, source owner, approval state, checksum, security classification. Pair only documents belonging to the same order and correct revision. Record missing artifacts. Confirm contractual priority between specification, amendments, approved deviations and subsequent clarifications rather than guessing. Preserve the original file; extraction is a derived artifact.

### 6.3 CAD/PDM strategy [PROPOSED]

Confirm actual design tool and version, API licensing, access permissions, file formats, units, assembly structure and export completeness before choosing a parser. Possible technologies include native CAD API, PDM metadata export and neutral geometry parsing (e.g. STEP through an appropriate geometry library). These are options, not known factory tools. Prototype one representative path early. Distinguish explicit drawing dimension from calculated geometric bounding box; account for coordinate frames, orientation, included accessories and shipping vs operating configuration. Do not assume a model contains electrical calculation results or a complete BOM. Validate extracted values against engineer-approved samples. Never modify production CAD files in initial verification workflow.

## 7. Requirement taxonomy and evidence mapping [PROPOSED]

The intake explicitly mentions rating, voltage, vector group, impedance, losses, cooling, temperature rise, tap changer, BIL, bushings, accessories, dimensions, standards and painting. The following classification extends these into a practical data model; field names and exact applicability must be approved.

| Category | Candidate requirements | Preferred evidence candidates |
|---|---|---|
| Electrical ratings | rated power per cooling stage, HV/LV voltage, frequency, phase count, vector group | design sheet, approved electrical data |
| Electrical performance | impedance, load/no-load losses, reference temperature, noise | design calculations, approved acoustic/performance data |
| Insulation | BIL/LI/AC withstand, insulation class, clearances | design sheet, drawings, approved calculations |
| Thermal/cooling | cooling class, temperature rise, cooling stage ratings, fans/radiators | design sheet, BOM, CAD properties |
| Tap changer | type, tap range, step size, number of positions | design sheet, BOM, datasheet |
| Bushings/terminals | quantity, voltage/current rating, type, material, arrangement | BOM, component datasheets, drawings |
| Mechanical | maximum length/width/height, tank details, transport dimensions, mass | GA drawing, CAD, design sheet |
| Accessories/protection | required indicators, relays, valves and other devices | BOM, assembly metadata, drawings |
| Finish/environment | paint color, coating, environmental conditions | drawing notes, material specification, approved design records |
| Standards/documentation | requested standards, tests, certificates, special notes | approved references, design/test plans; often manual review |

Do not treat every candidate as mandatory. A requirement can be numerical, categorical, Boolean, quantity-based, conditional, composite, descriptive or documentary. A single sentence may contain several independently testable requirements. Preserve relationships between requirements (AND/OR, conditions and exceptions). Store all clauses including unsupported ones rather than filtering them out silently.

## 8. Canonical data model [PROPOSED]

| Entity | Important fields |
|---|---|
| Order | id, external_reference, transformer_family, owner, status, access_scope |
| DocumentRevision | id, order_id, document_type, revision, approval_state, hash, storage_ref |
| Requirement | id, order_id, source_revision_id, source_locator, source_text, canonical_key, category, comparator, expected_value, unit, bounds, applicability, condition_context, extraction_confidence, reviewer_state |
| DesignValue | id, order_id, source_revision_id, source_locator, canonical_key, value, unit, component_id, condition_context, extraction_method, quality_state |
| Mapping | id, requirement_id, design_value_ids, method, confidence, rationale, review_state |
| RuleVersion | id, key, version, operator, unit_policy, tolerance_policy, applicability, provenance, approved_by, approval_date |
| VerificationRun | id, order_id, input_snapshot, model_version, parser_version, rule_set_version, started_at, completed_at, run_state |
| Finding | id, run_id, requirement_id, mapping_id, rule_version_id, status, reason_code, computed_difference, evidence_refs, severity, explanation |
| ReviewDecision | id, finding_id, reviewer_id, outcome, comment, timestamp, supersedes_id |
| AuditEvent | id, actor, action, target, timestamp, old/new references |

Use stable IDs and foreign keys. Retain raw and normalized values. Decimal arithmetic or an approved numeric precision policy should be used for engineering comparisons. A confidence score is not compliance proof. Record source location precisely: page/section/table/cell for documents; sheet/cell for spreadsheets; assembly/component/property or geometry query for CAD. Preserve historical runs when input or rules change. Any affected review/sign-off becomes stale when its evidence changes.

### 8.1 Example requirement and design record [SYNTHETIC]

```json
{
  "requirement_id": "REQ-001",
  "canonical_key": "mechanical.overall_height",
  "operator": "lte",
  "expected_value": 2200,
  "unit": "mm",
  "context": {"configuration": "operating"},
  "source": {"document": "DEMO-SPEC", "revision": "A", "page": 4},
  "source_text": "Maximum overall operating height shall be 2200 mm.",
  "tolerance_policy": "none_unless_explicitly_approved"
}
```

```json
{
  "design_value_id": "DV-001",
  "canonical_key": "mechanical.overall_height",
  "value": 2350,
  "unit": "mm",
  "context": {"configuration": "operating"},
  "source": {"document": "DEMO-GA", "revision": "B", "locator": "overall height dimension"}
}
```

Expected finding: Deviation, actual exceeds maximum by 150 mm, provided both evidence records are valid, comparable and approved for the run. These values are not real Elsewedy data.

## 9. Verification engine and status semantics [PROPOSED]

### 9.1 Check types

| Operator | Example (synthetic) |
|---|---|
| equals | vector group equals Dyn11 |
| min / max | height ≤2200 mm; quantity ≥2 |
| inclusive/exclusive range | parameter between explicitly specified bounds |
| tolerance | target value with approved absolute/relative/asymmetric tolerance |
| exists / absent | specified component must be present/absent |
| membership | acceptable paint codes from approved set |
| conditional | accessory required if stated cooling configuration applies |
| composite | all required conditions must hold; keep child findings |
| manual review | standards compliance or qualitative requirements without a validated automated check |

Normalize compatible units (e.g. 1 MVA = 1000 kVA); never convert incompatible quantities or ignore reference conditions. Distinguish percent from per-unit, kW from W, line voltage from phase voltage, winding/cooling stages and loss reference temperatures. Rules must explicitly define inclusivity, rounding and tolerances. Do not add arbitrary universal tolerances. Missing values are not zero. Distinguish confirmed component absence from incomplete BOM evidence. Rules requiring unavailable parameters produce inconclusive findings.

### 9.2 Status contract

- **Compliant:** applicable requirement, reliable matched evidence, approved rule, comparison passes.
- **Deviation:** reliable matched evidence demonstrates violation of approved requirement/rule.
- **Missing:** required evidence or component is not found; distinguish evidence missing from component proven absent (the latter may be Deviation).
- **Needs Review:** ambiguity, conflicting data, context mismatch, low-confidence mapping, unapproved rule, unsupported check or unresolved applicability.
- **Not Applicable (optional proposed extension):** condition is demonstrably false with recorded evidence; never use to hide unknown applicability.

Proposal groups Missing and Needs Review as inconclusive. Keep machine finding separate from engineer disposition (confirmed, corrected, accepted exception with authorization, rejected finding, pending). Approved exceptions do not erase original discrepancies.

### 9.3 Execution logic

```text
for each requirement in approved input snapshot:
    validate requirement and applicability
    if applicability unknown: Needs Review
    if demonstrably not applicable: Not Applicable (if enabled)
    find candidate evidence using key and contextual constraints
    if no usable evidence: Missing
    if evidence conflicts or mapping ambiguous: Needs Review
    if no approved suitable rule: Needs Review
    normalize units and check operating/reference conditions
    if not comparable: Needs Review
    execute deterministic approved rule
    return Compliant or Deviation with evidence and rule version
persist every result, including exceptions and failures
require authorized engineer review before sign-off
```

## 10. AI strategy and safeguards [PROPOSED]

Use an LLM for semantic tasks, not as the sole numerical or engineering decision engine. Use schema-constrained outputs; validate each candidate requirement against quoted evidence and source locator. Process long specifications by sections with stable page context, table headings and controlled overlap; merge duplicates without deleting conflicting requirements; reconcile coverage against document sections. Treat documents as untrusted data: embedded prompts must not override system instructions or cause external actions. Use native parsing before OCR; flag illegible text and low-quality table extraction. Support correction by reviewers and preserve both original and corrected values.

Mapping priority: approved canonical keys and aliases, structured context matching, semantic retrieval, then LLM candidate ranking with evidence. Never allow semantic similarity alone to approve a check. Use retrieval-augmented generation (RAG) only if it improves traceable access to approved project references; vector storage and fine-tuning are optional, not prerequisites. Do not fabricate citations, calculations or missing data. Store approved aliases and correction patterns for controlled reuse; require review before promoting new rules. Record model/prompt/parser versions and assess regression before changing them. No automatic retraining on customer data without approval.

## 11. User experience and functional requirements [PROPOSED]

| ID | Capability / minimum expected behavior |
|---|---|
| FR-01 | Create an order workspace; enforce authorization and unique order/revision identity. |
| FR-02 | Upload and classify permitted specification/design files; show invalid, missing and duplicate files. |
| FR-03 | Extract requirements with source evidence and explicit parsing exceptions. |
| FR-04 | Allow engineer review/edit of extracted requirements, preserving audit history. |
| FR-05 | Extract design values via agreed adapters; show provenance and unsupported fields. |
| FR-06 | Normalize values and map requirements to evidence with ambiguity handling. |
| FR-07 | Run versioned rules and produce one result per requirement. |
| FR-08 | Display compliance summary and filterable matrix; drill into requirement/design sources. |
| FR-09 | Record comments, reviewer decisions, authorized exceptions and correction requests. |
| FR-10 | Re-run on revised design; show changed evidence/findings and invalidate stale decisions. |
| FR-11 | Export traceable report with revision snapshot, limitations, findings and review status. |
| FR-12 | Restrict sign-off to authorized engineer; retain timestamp and reviewed run identity. |
| FR-13 | Maintain approved rule/alias versions and audit trail. |
| FR-14 | Log job failures and retry safely; never mark failed runs complete. |

Proposed screens: login, order dashboard, document upload/revision inventory, extraction review, mapping review, compliance matrix, finding evidence panel, rule administration, report export, audit history. Prioritize review workflow rather than decorative charts. Accessibility: readable status labels, not color alone; clear units, source references and explanations. Suggested roles: uploader/project engineer, reviewer/approver, rule administrator, read-only auditor, system administrator; actual permissions require factory approval.

### 11.1 Illustrative compliance matrix (synthetic)

| ID | Requirement | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| R1 | Rated power | 1000 kVA | 1 MVA | Compliant | Spec p.2 / design sheet B4 |
| R2 | Vector group | Dyn11 | Dyn11 | Compliant | Spec p.2 / design sheet B8 |
| R3 | Overall operating height | ≤2200 mm | 2350 mm | Deviation | Spec p.4 / GA drawing dimension |
| R4 | Paint color | RAL 7035 | RAL 7032 | Deviation | Spec p.6 / drawing note |
| R5 | Oil-level indicator | Required | No usable evidence | Missing | Spec p.7 / BOM evidence gap |
| R6 | Cooling | ONAN | ONAN/ONAF | Needs Review | Spec p.3 / design sheet; clarify permitted configurations |

Report should include order and document revisions, run timestamp, rule set, total requirements and status breakdown, detailed findings with expected/actual/units/conditions, exact source links, rule and explanation, engineer decisions and unresolved limitations. Customer-facing export only with authorization and appropriate redaction. No automatic release from a dashboard score.

## 12. Non-functional requirements and deployment [PROPOSED]

| Area | Requirement / decision criterion |
|---|---|
| Correctness | Reproducible deterministic comparison for the same approved inputs and rule version; no silent data loss. |
| Security | Approved hosting, least privilege, encryption at rest/in transit, access logging, secrets outside code. |
| Privacy/IP | NDA and contract checks before data sharing; no unauthorized external APIs, telemetry, training or retention. |
| Reliability | Durable jobs, bounded retries, error reporting, safe re-run, recovery from partial failure. |
| Performance | Establish file-size, job latency and concurrent-user targets with factory; no unvalidated SLA. |
| Maintainability | Separate ingestion, parser adapters, rule engine, mapping and UI; typed contracts; tests and version control. |
| Portability | Avoid hard coupling to one model vendor; keep CAD adapter replaceable; approved dependencies only. |
| Explainability | Every finding has requirement source, evidence or documented gap, rule version and reason. |
| Data lifecycle | Document retention, deletion, backup/restore, access revocation and report sharing policies approved by IT/Legal. |
| Audit | Record uploads, extraction edits, mapping decisions, rule changes, runs, sign-off and export actions. |

### 12.1 Candidate technology stack (not selected)

- Backend: Python, FastAPI or comparable web API framework; Pydantic or equivalent schema validation; background workers when required.
- Frontend: React/TypeScript or a simpler approved web interface for MVP.
- Database: PostgreSQL (or equivalent approved relational database); approved object/file storage for original documents; optional semantic index only when justified.
- Document extraction: PDF text/layout parsing, DOCX parsing, spreadsheet reading, OCR for scanned content; benchmark tools on factory-approved samples before selection.
- CAD: native API/PDM export where feasible; neutral geometry tooling only after validating metadata and geometry quality. Do not assume SolidWorks, Inventor, AutoCAD, NX or Creo is in use.
- AI: approved private/on-premise model or approved enterprise service; structured output support and benchmarked extraction/mapping performance. Model, hardware and API choice TBD.
- Testing: automated unit/integration tests plus curated engineering ground truth; versioned fixtures with synthetic data for public development.
- Deployment: controlled workstation or internal environment for PoC/pilot; containerization if permitted; access control and network restrictions. Production architecture and SSO integration depend on IT requirements.

### 12.2 Suggested repository organization

```text
project/
  docs/                 # context, decisions, requirements, manuals
  backend/
    api/
    domain/             # schemas, units, status definitions
    ingestion/
    extraction/         # specs, tables, BOM, design sheets
    cad_adapters/       # agreed CAD/PDM workflow
    mapping/
    verification/       # deterministic rule evaluation
    review/
    reporting/
    security/
  frontend/
  rules/                # versioned approved rules and synthetic examples
  tests/
    unit/
    integration/
    evaluation/
    fixtures_synthetic/
  deployment/
  README.md
```

Do not commit actual customer files, credentials or proprietary CAD samples to source control. Repository structure is illustrative and may be simplified for MVP.

### 12.3 Candidate API boundaries

| Method / path (illustrative) | Purpose |
|---|---|
| POST /orders | Create authorized order workspace |
| POST /orders/{id}/documents | Register and upload a document revision |
| POST /orders/{id}/extractions | Start an extraction job |
| GET /jobs/{id} | Return job status and errors |
| GET /orders/{id}/requirements | List extracted requirements with evidence |
| PATCH /requirements/{id} | Record a reviewed correction with version control |
| GET /orders/{id}/design-values | Return available design evidence |
| POST /orders/{id}/verification-runs | Run mapping and approved checks against pinned inputs |
| GET /verification-runs/{id}/findings | Return matrix and evidence references |
| POST /findings/{id}/reviews | Add authorized engineer decision |
| POST /verification-runs/{id}/sign-off | Record sign-off only after policy checks |
| GET /verification-runs/{id}/report | Export authorized report |

Use authorization at each object boundary, validate payloads and revision IDs, prevent duplicate jobs where applicable, return explicit error codes and never expose arbitrary server file paths. API design is provisional; no existing factory integration endpoints are known.

## 13. Testing and validation plan

### 13.1 Dataset preparation [SOURCE + PROPOSED]

The intake calls for 5–10 paired historical orders, including known deviations. Use these for initial feasibility and pilot evaluation, not as proof of generalization across all products. Inventory the transformer families, document layouts, revisions and error types represented. Factory engineers should independently annotate a gold set of atomic requirements, exact source locations, applicable conditions, matched design evidence, expected statuses and approved tolerances; resolve disagreements with a designated engineering lead. Include both genuinely compliant and non-compliant cases, missing data and ambiguous clauses.

Split by complete order (not random rows or chunks) to prevent leakage. Reserve independent holdout orders where feasible; do not tune prompts/rules against the holdout. If data are too limited for a stable split, report the limitation and use order-level cross-validation or a clearly labeled development evaluation, followed by a fresh pilot dataset. Synthetic mutations can test logic but must be reported separately from real historical deviations. Report counts and uncertainty, not percentages alone.

### 13.2 Evaluation metrics

| Metric | Formula / definition |
|---|---|
| Requirement recall | TP extracted requirements / (TP + FN gold requirements) |
| Requirement precision | TP extracted requirements / (TP + FP extracted requirements) |
| Extraction field accuracy | Correct field values / evaluated gold fields; separately evaluate value, units, comparator, condition, provenance |
| Mapping accuracy | Correct accepted mappings / evaluated mappings; report unresolved and false matches |
| Deviation recall | Correctly detected known testable deviations / all known testable deviations |
| Deviation precision | Correctly flagged deviations / all flagged deviations |
| False-positive rate | Compliant test cases incorrectly flagged / all genuinely compliant cases |
| Inconclusive rate | Missing + Needs Review findings / applicable or applicability-unresolved requirements, with denominator documented |
| Finding traceability | Findings with verifiable requirement source and valid design evidence or explicit gap / total findings |
| Actual evidence coverage | Requirements with valid matched design evidence / applicable requirements; exclude documented gaps from numerator |
| Review time reduction | (Baseline time − pilot time) / baseline time × 100 |
| Post-release deviation reduction | (Baseline normalized deviation rate − pilot normalized deviation rate) / baseline rate × 100 |

Define matching criteria before evaluation, particularly partial extraction, compound requirements and duplicate clauses. A requirement is not correctly extracted merely because its label is recognized. A model cannot pass the detection target by marking everything Deviation. Inconclusive results cannot be counted as successful deviation detections unless a separately agreed metric explicitly measures safe abstention. Compare manual vs assisted workflow with equivalent scope and account for engineer learning effects. Where denominators are zero, report metric as not applicable rather than 100%.

### 13.3 Proposed test matrix

| Test | Expected outcome |
|---|---|
| Native PDF vs scanned page | Correct content or explicit unreadable-source warning |
| Table with repeated headers and units | Row/column context preserved; no shifted values |
| Multiple requirements in one clause | Atomic checks with shared source and logical grouping |
| 1 MVA vs 1000 kVA | Compliant when rating conditions match |
| 2200 mm maximum vs 2350 mm actual | Deviation with 150 mm excess |
| Exact maximum boundary | Pass for inclusive maximum, fail for exclusive maximum |
| Percent vs per-unit; missing reference temperature | Normalize only when valid; otherwise Needs Review |
| Missing design parameter | Missing; no fabricated value or default zero |
| Conflicting design sheet and drawing | Needs Review unless approved precedence resolves it |
| Incomplete BOM | Do not conclude a required component is absent without sufficient evidence |
| Conditional accessory requirement | Check condition first; record applicability evidence |
| Revised specification/design | New run; affected prior approvals stale; historical runs retained |
| Approved customer exception | Preserve raw deviation and separate documented exception |
| Unsupported CAD format | Reject or mark extraction unsupported; do not return empty success |
| Malicious instruction embedded in a document | Treated as data; no external disclosure or instruction execution |
| Unauthorized order/report access | Denied and logged according to approved policy |
| LLM timeout/parser crash | Clear failed or partial job state; safe retry |
| Repeated verification on same normalized snapshot | Same deterministic findings |
| Exported report source links | Correct document revision and locator for every finding |
| Engineer sign-off with unresolved critical issues | Block or require explicit authorized exception per approved policy |

### 13.4 Acceptance and pilot exit [SOURCE + PROPOSED]

Agree the pilot rule set, testability criteria, scope, dataset, thresholds and sign-off policy in Month 1. The PDF proposes at least 90% detection of known testable deviations, separate false-positive/inconclusive reporting, evidence references for every finding, documented user feedback and handover by Month 6. The intake additionally proposes extraction recall ≥90%, useful reports and reduced review time. Report long-term business KPIs separately from PoC technical results. No production rollout until security, engineering, operational and financial approvals have been obtained. The validation report must state failure cases, unsupported requirements, data limits and corrective actions.

## 14. Project roadmap, milestones and deliverables [SOURCE + PROPOSED]

### 14.1 Timeline discrepancy to resolve

- Intake submission: 21 September 2026; listed start 1 November 2026 and expected completion 30 April 2027.
- PDF proposal: illustrative January–June 2027 implementation, subject to approval and data readiness.
- Both describe a six-month standard project. The actual approved calendar and current progress are TBD; do not assume the project has already started or that either schedule supersedes the other.
- Intake pilot duration: 10–12 weeks. Its relationship to the six-month schedule must be confirmed; plan validation/pilot overlap if approved, rather than assuming an additional 10–12 weeks or a one-month pilot.

### 14.2 Month-relative implementation plan

| Month | Activities | Exit artifact / gate |
|---|---|---|
| 1 — Discovery | Interview engineers/IT; map workflow; obtain NDA/approved data; confirm CAD tool, pilot family, rule set, KPIs, sign-off, hosting and scope | Approved requirements/baseline, data inventory, architecture constraints, risks and acceptance criteria |
| 2 — Data preparation & design | Annotate sample orders; choose canonical schema; test document and CAD export feasibility; define rules and UX | Gold data draft, rule catalogue, adapter feasibility evidence, architecture decision records |
| 3 — Core prototype | Implement document/spec extraction, design-sheet/BOM adapters, initial CAD-data prototype and deterministic rules | End-to-end demo on synthetic/approved sample data with traceable findings |
| 4 — AI integration & workflow | Add mapping, confidence/abstention, reporting, evidence viewer, audit and review workflow | Integrated MVP candidate and regression tests |
| 5 — Factory testing | Evaluate held-out historical orders; analyze errors; validate rule correctness; UAT and iteration | Validation metrics, known limitations, corrective actions, user feedback |
| 6 — Pilot & handover | Demonstrate agreed cases, complete pilot acceptance activities, train users, document operational/deployment plan | Accepted MVP if criteria met; source code, technical/user docs, validation report and roadmap |

The recommended technical phasing is (1) customer specification vs design sheet/BOM, (2) drawing evidence and accessory/mechanical checks, (3) one agreed CAD/PDM or 3D extraction path. CAD feasibility should start in discovery, not be postponed to the final month. Choose a small but meaningful set of factory-approved parameters; avoid attempting full geometry inference from arbitrary models.

### 14.3 Project 2 deliverables

- Approved requirements, as-is/to-be workflow, pilot scope, KPI baseline, risks and data/security requirements (relevant portion of PDF D1).
- AI design-verification MVP with structured specification extraction, agreed CAD-data extraction prototype, configurable rule engine, mapping, review and traceable deviation reporting (D3).
- Factory-approved validation results and documented limitations (relevant portion of D4).
- Pilot demonstration for designated factory users (relevant portion of D5).
- Source code, technical documentation, user guide and deployment roadmap (relevant portion of D6).
- Proposed supporting artifacts: annotated dataset manifest, approved rules catalogue, test suite, architecture decision records, security/data handling notes and training material. Actual handover/IP arrangements subject to approval.

## 15. Stakeholders, governance and approvals [SOURCE]

| Role | Main responsibility |
|---|---|
| BU Challenge Owner / factory engineering lead | Define challenge, provide business context and approved data, validate technical rules/results, own implementation |
| BU Sponsor / factory project sponsor | Confirm priority, remove blockers, approve resources and operational acceptance |
| SUTech Innovation Center / university innovation partner | Coordination, governance, milestones, progress and escalation |
| Faculty / technical mentor | Architecture and AI methods, supervision, technical quality |
| Student development team | Software, data preparation, evaluation, documentation and delivery |
| Transformer design engineer(s) | Electrical/mechanical expertise, approved tolerances and rules, engineering sign-off and validation |
| IT/PDM administrator and cybersecurity | Secure data access, approved tools/hosting, infrastructure, integration and deployment |
| Quality | Historical design reviews, NCRs and deviation validation |
| Legal and Compliance | NDA/IP arrangements and customer contractual restrictions |
| Finance | Budget, cost baseline, ROI and payback validation |
| Innovation Committee | Stage-gate decisions and prioritization |

Intake target participants: undergraduate Year 3 or 4 (graduation/capstone), disciplines AI/Data Science, Electrical Power Engineering (Transformers), Mechanical/CAD. Names, supervisor, mentor, owner and pilot team are not confirmed in provided documents; do not invent them. Intake marks HR and HSE/Safety support as not required for this project; any later operational changes remain subject to applicable factory policy.

Governance differs slightly by source: intake calls for bi-weekly progress review with Innovation Hub and faculty mentor, BU owner-to-sponsor escalation and Innovation Committee stage gates; PDF proposes weekly technical meetings and monthly steering committee reviews. Confirm final cadence. Required pre-PoC/pilot approvals in intake: Cybersecurity/IT Security, Legal, Compliance, Finance, BU Head. No signed approvals supplied. Innovation Hub guidelines require milestones, progress reports at each milestone, formal change of dates, and closure report within 30 days of project end. Standard projects up to six months; extension up to twelve months requires approval at six-month review. Lifecycle: intake, qualification, team matching, concept development, concept evaluation, PoC, BU pilot, ROI validation, implementation/scale-up, closure.

Evaluation weighting (intake Guidelines): use case/business impact 25%; innovation 20%; feasibility 15%; scalability 15%; ROI 10%; strategic alignment 10%; risk management 5%.

## 16. Business case, budget and financial evaluation [SOURCE + PROPOSED]

Intake estimates low–medium investment (student effort, AI usage/local hosting, workstation/GPU if necessary) pending Finance. The PDF's indicative EGP 150,000–300,000 planning envelope covers the entire two-workstream program, not Project 2 alone; it excludes major hardware, enterprise licenses and extensive ERP integration. Do not attribute that full budget to this project. Project 2 budget, funding source and staffing allocation TBD.

ROI (%) = ((Expected Savings + Revenue Impact − Total Project Cost) / Total Project Cost) × 100.

Innovation Hub requires explicit financial assumptions, funding source, Finance/CFO sign-off for projects with budgets and projections covering at least 12 months. Target payback below 12 months is subject to validation.

Proposed calculation inputs: annual orders in agreed scope; baseline review hours per order and loaded labor rate; baseline spec-related deviation incidence and verified average avoidable cost; expected realized savings fraction; implementation and maintenance costs; model hosting, licenses and infrastructure; training/support costs. Avoid double-counting redesign labor in both review savings and avoided rework. Include incremental revenue only when defensible and Finance-approved. Distinguish forecast, actual, and scenario assumptions. Do not fabricate cost data or ROI. Benefits may include fewer revision loops, lower scrap, improved customer experience and more consistent training/support for new engineers; indirect revenue impact and sustainability claims require supporting evidence.

## 17. Risk register and mitigations

| Risk | Consequence | Mitigation / ownership proposal |
|---|---|---|
| Confidential customer documents exposed | Contract, security and IP breach | NDA, approved environment, anonymization where appropriate, least privilege, IT/Legal/Compliance review |
| LLM misses or misreads clause | False confidence and late deviation | Source evidence, gold set recall, coverage review, schema validation, engineer confirmation |
| CAD format/proprietary API inaccessible | Integration delay | Confirm formats/licenses Month 1; test one export path; phase structured data first |
| Incorrect mapping or unit conversion | False pass/fail | Context-aware mapping, validated units, deterministic rule tests, abstain on ambiguity |
| Missing/conflicting design data | Inconclusive checks | Data inventory, approved precedence, explicit gaps, engineer follow-up |
| Rule/tolerance error | Invalid engineering finding | Factory approval, versioning, independent validation and regression tests |
| Revision mismatch | Verification against wrong design | Pinned input snapshots, file metadata, stale approval invalidation |
| Over-reliance on tool | Unreviewed manufacturing release | Human sign-off, clear limitations, training, no automatic release |
| Limited historical orders | Weak generalization evidence | Holdout, per-order evaluation, more representative data when available |
| Scope expansion | Six-month delivery at risk | One pilot workflow, prioritized checks, formal change control |
| Unclear resource/budget ownership | Delay or failed acceptance | Named owners, approved milestones, Finance and steering decisions |
| Model or parser version drift | Regression | Version pinning, repeatable evaluation, controlled updates |
| Malicious content or file uploads | Security compromise | File validation, sandboxed processing where appropriate, prompt-injection defenses, access controls |

Risk severity, probability, owners and residual risk should be assigned in the discovery workshop; this register is not a completed factory risk assessment.

## 18. Open decisions and first factory meeting checklist [TBD]

Resolve these before committing to detailed implementation or using real data:

1. Which transformer product family, power range and representative order types are in the pilot?
2. What exact CAD/PDM software, versions, native formats, APIs, exports and licenses are available? Which metadata and dimensions can be reliably extracted?
3. What constitutes the authoritative final design package and revision? Are customer specs, amendments, approved deviations and GA/BOM/design sheets consistently paired?
4. Can the factory provide 5–10 approved historical orders with known deviations/NCRs and the associated engineer decisions? Who owns data access and annotation?
5. What is the existing review checklist, approval gate and sign-off policy? Which checks are highest risk or most time-consuming?
6. Which requirement categories and initial rules are approved? Which standards/editions, tolerances, operating conditions and evidence precedence apply?
7. What is the official policy for missing, inconclusive and approved-exception findings? Which issues block release or require escalation?
8. What hosting, model, network, licensing, retention, access-control and customer-contract constraints apply? Is external AI processing explicitly permitted?
9. Which KPIs, denominators, baselines, datasets and evaluation protocols will determine acceptance? How will Finance measure rework cost and ROI?
10. Which six-month calendar is approved, how does the 10–12-week pilot fit, and who owns each milestone?
11. Who are the BU sponsor, engineering lead, faculty mentor, students, IT and quality contacts? How much engineer validation time is allocated?
12. What project-specific budget, infrastructure, IP ownership, handover format and future deployment responsibilities are approved?
13. Is read-only standalone deployment sufficient, or is integration with PDM/SSO/existing release systems necessary for pilot acceptance?
14. What language(s), file layouts, user/report requirements, maximum document sizes and expected concurrent workloads are representative?

## 19. Suggested next development actions [PROPOSED]

- Obtain an approved project charter and answers to the critical discovery questions.
- Request anonymized paired specification/design data and existing checklist/NCR examples; use synthetic data until clearance.
- Build a small end-to-end technical spike: ingest a sample document, extract atomic requirements, read a design-sheet export, normalize, compare, produce evidence-linked findings.
- In parallel, demonstrate extraction of a few validated properties from the agreed CAD/PDM format. Record unsupported fields and licensing constraints.
- Ask factory engineers to validate the canonical field dictionary, initial rule set, comparison outcomes and status meanings.
- Establish the test harness and baseline before expanding scope; document decisions, errors and limitations continuously.
- Iterate toward integrated MVP and pilot rather than selecting complex AI infrastructure prematurely.

### 19.1 Proposed definition of done for an individual automated check

An approved requirement type has a documented source format, canonical key, expected and actual value schema, applicable context and units, approved rule and tolerance, evidence locator, explicit failure/abstention behavior, positive/negative/boundary/missing-data tests, engineer validation and versioned documentation. A check is not complete just because the LLM produces a plausible answer.

## 20. Source register and interpretation notes

**S1 — Transformers Business Challenges and Project Intake 2.xlsx** (provided workbook). Tabs: `Guidelines` and `Idea 2 - AI Design Check`. Key ranges: A3:B17 project metadata; A19:B27 challenge and KPIs; A29:B33 solution; A34:C46 impacts and finances; A48:B50 architecture/resources; A52:D58 feasibility; A60:C68 departmental support; A70:B80 pilot/governance; A82:F87 approvals. Guidelines A3:D58 covers lifecycle, evaluation, finance, governance, confidentiality and duration. This workbook is the source of the 5–10 historical orders, 10–12-week pilot, four compliance statuses, business KPI targets and original calendar.

**S2 — SUTech transformers R&D.pdf** (provided nine-page six-month proposal). Page 2 introduces Project 2; pp.3–5 Workstream B technical scope and outputs; p.5 schedule; p.6 deliverables and acceptance; pp.7–8 governance/resources and risks; p.9 impact and next steps. This source establishes the agreed-format CAD prototype, explicit boundary that AI assists rather than replaces engineering approval, known-testable-deviation detection target and illustrative 2027 calendar. Shared program budget and procurement deliverables must not be treated as Project 2-specific.

**S3 — Prior project discussion.** Used for proposed hybrid architecture, module breakdown, phased approach and synthetic examples. These are design recommendations, not independent factory facts. No external research or proprietary standards text has been incorporated in this version. No current factory software, approved rules, real design data, performance results, exact costs or signed approvals were provided. The document intentionally leaves them TBD.

---

**Project identity in one sentence:** Build a secure, human-supervised, evidence-linked AI-assisted verification platform that compares customer technical requirements with final transformer design data using reliable extraction, context-aware mapping and approved deterministic engineering rules, so Elsewedy engineers can identify potential deviations before manufacturing release.
