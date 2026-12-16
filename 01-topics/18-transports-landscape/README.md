# 18 · Transports, Landscape & Project Basics

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

---

## 1. System landscape
**DEV** (development, client e.g. 100 for customizing, 200 for unit testing) → **QAS** (quality / integration and UAT testing) → **PRD** (production).
Some landscapes add a **sandbox** and a **pre-production** system.

- **Client** = a self-contained unit in a system (with its own master/transaction data). **Client-dependent** objects: customizing, data, SAPscript forms. **Cross-client**: repository objects (programs, DDIC, classes).
- Client settings: **SCC4** (whether changes are allowed, role of client).

## 2. Transport requests
| Type | Contains |
|---|---|
| **Workbench request** | Repository (cross-client) objects: programs, classes, DDIC, SmartForms |
| **Customizing request** | Client-specific configuration (SPRO entries, client-dependent tables) |
| Transport of copies | Copies objects to a target without releasing the original request (useful for testing) |

Structure: a **request** contains **tasks** (one per developer). Release the tasks first, then the request.

| T-code | Use |
|---|---|
| SE09 / SE10 | Transport organizer |
| SE01 | Transport organizer (extended view) |
| STMS | Transport management system: import queues, routes |
| SCC1 | Copy client-dependent changes between clients (e.g. SAPscript, customizing to the test client) |
| SE03 | Transport organizer tools (object directory, change package, unlock) |
| STMS_IMPORT | Import queue |

**Object list entries:** `R3TR PROG ZREPORT`, `R3TR CLAS ZCL_X`, `R3TR TABL ZTABLE`, `LIMU REPS` (a sub-object such as a single include).

**Transport logs:** return codes **0** (OK), **4** (warning), **8** (error, e.g. a syntax error in the target), **12** (fatal).

## 3. Packages & namespaces
- Package (SE21 / SE80): groups objects and assigns them to a software component and transport layer. `$TMP` = local, not transportable.
- Customer namespace: objects starting with **Z** or **Y**, or a registered namespace `/XYZ/`.

## 4. Version management
- Utilities → Versions → Version management: compare versions, retrieve older versions.
- A new version is created when a request is **released**.
- Compare across systems: **remote comparison** (Version management → Remote comparison), or **SREPO**.

## 5. Typical project flow (how you explain your work)
1. **Requirement**: the functional consultant writes a **Functional Specification (FS)**.
2. **Analysis**: the developer clarifies doubts and estimates effort.
3. **Technical Specification (TS)**: the developer documents the design (objects, logic, tables, error handling).
4. **Build** in DEV under a transport request, with unit tests.
5. **Code review** (peer / ATC checks).
6. **Release** the transport → import to QAS.
7. **Functional/UAT testing** in QAS → defect fixes (new tasks / requests).
8. **CAB / change approval** → import to PRD (usually by the Basis team).
9. **Hypercare / support** (incidents through ServiceNow / Solution Manager / Jira).

**Project types:** implementation (greenfield), rollout (new country/plant), support (AMS: incidents, small enhancements), upgrade/migration (ECC → S/4: brownfield conversion or greenfield).

**Ticket priority (support):** P1 critical (production down) → P4 low. Response and resolution times follow the **SLA**.

## 6. RICEF / WRICEF
| Letter | Object type | Examples |
|---|---|---|
| W | Workflow | PR/PO approval |
| R | Reports | ALV, classical, interactive |
| I | Interfaces | IDoc, RFC, OData, proxies |
| C | Conversions | BDC, LSMW, BAPI uploads, Migration Cockpit |
| E | Enhancements | User exits, BADIs, implicit enhancements |
| F | Forms | SAPscript, SmartForms, Adobe |

---

## Interview Q&A (basics)
**Q: Difference between a workbench and a customizing request?**
A: Workbench requests carry cross-client repository objects (programs, DDIC). Customizing requests carry client-specific configuration.

**Q: What is a transport of copies?**
A: A request type that copies objects to a target system without releasing the original request. It's used to test in QAS while development continues.

**Q: Your transport failed with return code 8. What do you do?**
A: Check the transport log in STMS/SE09: it's usually a syntax error or a missing dependent object in the target (an object not transported yet, or a wrong sequence). Transport the missing objects or fix the code, then re-import.

**Q: How do you move a SAPscript form between clients?**
A: SAPscript forms are client-dependent. Use SCC1 to copy the request to another client in the same system, or RSTXSCRP to export/import.

**Q: Explain your project's development process.**
A: FS from the functional consultant → TS → development in DEV with unit tests → code review / ATC → release the transport → QAS testing and UAT → defect fixing → approval → PRD import → hypercare.

**Q: What is $TMP?**
A: The local package. Objects in it aren't transportable, which suits test programs.

**Q: How do you compare a program between DEV and PRD?**
A: Version management → remote comparison, choosing the target system's RFC destination.

---

## Deep dive (5+ years)

### Transport management at lead level
- **Transport strategy**: one request per change/ticket (traceability), not "one big request per developer". Use transport of copies for early QAS testing, and **ToC-based workflows** (ChaRM, Cloud ALM, or Focused Build) for controlled releases.
- **Sequencing & dependencies**: object dependencies across requests (a DDIC change in request A used by a program in request B) mean importing B before A leads to RC 8. Mitigate with combined requests, import sequence rules in ChaRM, or the **Transport Dependency Checker**.
- **Overtaker/bypasser risk**: an older version imported after a newer one overwrites the fix ("downgrade"). ChaRM's cross-system object lock (CSOL) and downgrade protection address this.
- **Retrofit** in dual landscapes (maintenance landscape + project landscape during S/4 programs): changes in the maintenance line must be retrofitted to the project line (Retrofit tool in Solution Manager/Cloud ALM, or manual with SREPO comparisons).
- **Emergency fixes**: a fast-track request directly to PRD after QAS sign-off, with documentation and later alignment.
- Tables to know: E070 (request header), E071 (object list), E071K (keys for customizing), TPLOG/import logs, and STMS QA approval procedure.

### Release & deployment practices
- **Release management**: release cycles (bi-weekly or monthly), a regression test pack, freeze windows (month-end close), CAB approvals, and import scheduling (Basis) with downtime notices.
- **Testing levels**: unit (developer) → integration (functional, end-to-end process) → UAT (business sign-off) → regression (automated where possible).
- **Documentation**: FS, TS, unit test document, code review log, transport list, cut-over plan, and RCA reports for incidents.
- **abapGit / gCTS**: version control outside transports, branching, and code review via pull requests; SAP's CI/CD services on BTP for ABAP environment pipelines.

### Estimation & technical leadership
- **RICEF complexity grid**: simple/medium/complex per object type with standard effort (e.g. a simple report 3–5 days, a complex interface 15–25 days including testing). Adjust for unknowns, integration and data volume.
- **Technical design ownership**: choose the patterns (BADI vs implicit, RAP vs module pool), naming conventions, package structure, error handling standards and the logging framework.
- **Mentoring & reviews**: code reviews, pairing on complex topics, and guidelines (Clean ABAP adapted to the project).
- **Working with functional teams**: challenge requirements (is standard possible? config instead of code?), propose standard alternatives, and estimate the impact of changes.
- **Onsite/offshore coordination**: clear TS, handover notes and status tracking in Jira/ServiceNow.

### Support (AMS) at senior level
- **SLA-driven** triage, P1 war rooms, communication with stakeholders, workaround first and fix second, and RCA within the agreed days.
- **Problem management**: recurring incidents → permanent fixes, knowledge base articles, and monitoring to detect issues before users do (job monitors, IDoc error alerts, dump monitors).
- **SAP Notes & KBAs**: search before coding, implement notes via **SNOTE** (manual activities, prerequisites, the note in the transport), TCI notes (Transport-based Correction Instructions), and SPAU handling after support packages.

### S/4HANA programme experience — be ready to talk about it
- Greenfield vs brownfield vs selective (bluefield) transition; your role (custom code remediation, new RAP/Fiori developments, interfaces re-pointing, data migration programs, output management changes).
- **Fit-to-standard** workshops (SAP Activate methodology: Discover, Prepare, Explore, Realize, Deploy, Run).
- Clean core decisions: what was kept as classic ABAP, what moved to BTP side-by-side, and why.

## Senior interview Q&A
**Q: An import to production failed with return code 8 and the business is waiting. What do you do?**
A: Read the import log (STMS → logs): typically a syntax error due to a missing dependent object or a wrong sequence. Identify the missing request (where-used / object list comparison), import it in the right order after QAS verification, or create a corrected request. Communicate status and ETA, and afterwards add a dependency check to the release process.

**Q: How do you prevent a fix from being overwritten by an older transport?**
A: Strict import sequencing (import queue order), and cross-system object locks/downgrade protection in ChaRM/Cloud ALM. Avoid transports of the same object from different developers in parallel without coordination, and compare versions before importing.

**Q: How do you estimate a complex inbound interface?**
A: Break it down: analysis/TS, mapping logic, IDoc/proxy configuration, inbound processing and posting logic, error handling and reprocessing (AIF?), the monitoring setup, unit test, integration test support with the middleware team, and performance testing with volume. Assign effort per item, add risk buffers for unknowns (partner-system readiness), and validate against historical data.

**Q: What did your role look like in an S/4HANA conversion?**
A: Structure the answer: scope (number of custom objects), tools (SCMON/UPL, remote ATC, the Custom Code Migration app), approach (decommission unused code, fix by simplification items, SPDD/SPAU during the conversion runs), challenges (e.g. MATDOC reads, BP/CVI, output management), results (numbers), and post go-live performance work.

**Q: How do you handle a requirement that you believe standard SAP already covers?**
A: Challenge it constructively: demo the standard process/config with the functional consultant, explain the cost of custom code (maintenance, upgrade risk, clean core), and propose the minimal enhancement only if a real gap remains. Document the decision.

**Q: How do you implement an SAP Note that has manual pre-implementation steps?**
A: Read the note and its prerequisites, perform the manual DDIC/customising steps first (they're transported separately or included as described), implement via SNOTE in DEV in a transport, test, and move all related requests together in sequence.
