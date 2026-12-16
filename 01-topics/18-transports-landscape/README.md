# 18 · Transports, Landscape & Project Basics

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
