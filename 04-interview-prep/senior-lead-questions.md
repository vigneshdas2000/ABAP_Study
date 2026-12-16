# Senior / lead interview questions (5+ years)

These are the questions that separate a 5-year profile from a 2-year one. Interviewers expect **structured answers**: context → options → decision → result (with numbers).

---

## 1. Architecture & design
**Q1. A business wants a new custom approval app in S/4HANA. Walk me through your technical design.**
Clarify the scope and users (volume, mobile?), check whether standard/flexible workflow covers it, then the data model (Z tables + CDS view entities on released VDM), the RAP BO (managed, draft, validations, determinations, actions approve/reject, authorisation master, ETag), a projection + Fiori Elements List Report/Object Page, the workflow or event integration (flexible workflow / business events → Build Process Automation), authorisations (DCL + PFCG objects + SU24), logging (BAL), unit tests (RAP test doubles), ATC, and transport plus documentation.

**Q2. When would you choose side-by-side (BTP) vs on-stack extension?**
Side-by-side for loosely coupled apps, separate lifecycle, cross-system processes, or non-SAP users; on-stack (ABAP Cloud / RAP) for tight integration with S/4 data and transactions, low latency, and the same LUW. Consider licensing, skills, latency, and clean-core rules.

**Q3. How do you keep custom code upgrade-safe?**
Released APIs only (or wrappers), no modifications, minimal implicit enhancements, BADIs and enhancement spots, CDS on the VDM, ATC with cloud and S/4 readiness checks, documented extension inventory, and regression tests.

**Q4. Design an interface that posts 100k FI documents daily from a non-SAP system.**
Asynchronous messages via middleware (CPI) → a proxy or IDoc (ACC_DOCUMENT) → posting with BAPI_ACC_DOCUMENT_POST / the released journal entry API, packetised, with parallel inbound processing. AIF for monitoring, mapping and reprocessing by business users; idempotency via the external reference (duplicate check); reconciliation reports; volume and performance testing; and an alerting setup.

**Q5. How would you structure a large custom development (50+ objects)?**
Packages per component with package interfaces, a naming convention, layered classes (API / domain / persistence), shared utilities (logging, messages, config), an exception strategy, BADIs for customer-specific variants, a unit-test policy, and documentation (TS plus an architecture overview).

## 2. Performance & scale
**Q6. Tell me about the biggest performance improvement you've delivered.**
Use STAR with numbers: the situation (a month-end job of 6 hours), the analysis (ST12/SQLM: 80% of the time in nested SELECTs on BSEG), the action (a CDS view on ACDOCA with aggregation plus a hashed table cache, parallelised by company code), and the result (25 minutes, CPU down 70%).

**Q7. How do you design batch processing for very large volumes?**
Delta processing, cursor packages, parallelisation (aRFC/jobs) sized with Basis, restartability via a status table, commit per unit, logs per package, lock-contention avoidance, and monitoring.

**Q8. How do you approach HANA-specific optimisation?**
Code pushdown (CDS/AMDP), avoid SELECT *, reduce data transfer, use PlanViz for plans, SQLM/SWLT for priorities, avoid FAE with huge driver tables, and use ALV IDA for large result sets.

## 3. Production support & incident leadership
**Q9. Describe a P1 incident you handled.**
Impact and timeline → evidence (ST22, SM13, logs) → workaround → fix (emergency transport) → communication → RCA and preventive actions (monitoring, test cases).

**Q10. Documents are posted twice sometimes. How do you investigate?**
Check whether the posting program is restartable or idempotent (a duplicate check by external reference), whether the job or RFC was retried (tRFC executed twice? a user double-click?), commits inside loops, update task errors followed by re-posting, and middleware resending. The fix is idempotency checks plus locking.

**Q11. How do you analyse a deadlock (DBSQL_DEADLOCK) in parallel jobs?**
The SM21/DB logs show the involved statements. The cause is usually parallel processes updating the same rows in different orders. Fix by partitioning the data by key between processes, consistent update ordering, smaller LUWs, and enqueue locks before DB updates.

## 4. Leadership & ways of working
**Q12. How do you review code from junior developers?**
A checklist (functionality, performance, security/authority checks, error handling, naming/Clean ABAP, unit tests), ATC results first, constructive comments with examples, and pairing for recurring issues.

**Q13. A functional consultant insists on a modification. What do you do?**
Understand the business need, look for alternatives (config, BADI, enhancement spot, a process change, a side-by-side app), explain the costs (SPAU each upgrade, support risk, clean core), escalate to the architect if needed, and document the decision with sign-off.

**Q14. How do you estimate and plan a set of RICEF objects?**
Complexity classification, effort per class, risk buffers, dependencies (interfaces with partner systems, data availability), the test effort, and a plan with milestones. Track actuals to recalibrate.

**Q15. How do you keep yourself updated?**
SAP Community, the release notes of each S/4 version, the ABAP keyword documentation (new features per release), openSAP/SAP Learning courses (RAP, ABAP Cloud), SAP's Clean ABAP GitHub, the Business Accelerator Hub, and hands-on work in a BTP ABAP trial.

## 5. Rapid-fire senior checks
| Question | Expected short answer |
|---|---|
| SAP LUW vs DB LUW? | DB LUW ends at each DB commit; SAP LUW bundles changes across dialog steps via update task/ON COMMIT until COMMIT WORK |
| V1 vs V2 update? | V1 time-critical, same LUW, can be rolled back; V2 statistical, after V1 |
| Why COMMIT WORK AND WAIT after a BAPI? | Synchronous update so the follow-up reads/BAPIs see the data and you get the result |
| CDS view entity vs DDIC-based view? | No SQL view, stricter, faster activation, recommended since 7.55/S4 2020 |
| Managed vs unmanaged RAP? | Framework-handled CRUD/persistence vs self-implemented (legacy wrapping) |
| EML statement to commit? | `COMMIT ENTITIES` (never inside behaviour handlers) |
| Clean core in one line? | Extend only via released, stable interfaces; no modifications |
| How to find a BADI? | CL_EXITHANDLER breakpoint (classic) / CALL BADI breakpoint, SE84, package |
| IDoc status 51 → 53 how? | Fix the cause, reprocess with BD87 |
| Lock object scope default? | 2: lock passed to the update task |
| AMDP marker interface? | IF_AMDP_MARKER_HDB |
| ALV for millions of rows? | CL_SALV_GUI_TABLE_IDA |
| Production SQL analysis tool? | SQLM + SWLT |
| ABAP Cloud restriction? | Released APIs only, restricted language version, ADT only |
| Released API catalog? | SAP Business Accelerator Hub / the released objects in ADT (API state) |
