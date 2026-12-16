# 09 · Enhancements

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

Enhancements add custom logic to SAP standard **without modifying** SAP code. They're the "E" in RICEF.

**Evolution:** User exits → Customer exits → Classic BADIs → Enhancement framework (new BADIs, implicit/explicit enhancements).

---

## 1. User exits
- Empty FORM routines in SAP includes, mainly **SD** (e.g. `MV45AFZZ` → `USEREXIT_SAVE_DOCUMENT_PREPARE`, `USEREXIT_MOVE_FIELD_TO_VBAK`).
- Technically these are **modifications** (they need an access key / SSCR registration), but SAP intends them to be used.

## 2. Customer exits (SMOD / CMOD)
- SAP-defined **enhancements** (SMOD) containing components:
  - **Function exits**: `CALL CUSTOMER-FUNCTION '001'` → FM `EXIT_<prog>_001` → your code in include `ZX...`.
  - **Screen exits**: `CALL CUSTOMER-SUBSCREEN`.
  - **Menu exits**: function codes starting with `+`.
  - **Field exits**: obsolete.
- You create a **project** in CMOD, assign the enhancement, implement it, and **activate the project**.
- An enhancement can be assigned to **only one** project.

## 3. Classic BADIs (SE18 / SE19)
- Object-oriented: defined by an interface, implemented as a class.
- Called via `CL_EXITHANDLER=>GET_INSTANCE`.
- **Multiple-use** BADIs allow several active implementations (no guaranteed order). **Single-use** allows one active.
- **Filter-dependent** BADIs: the implementation is chosen by filter value (e.g. country, company code).

## 4. Enhancement framework (ECC 6.0+)
### New (kernel) BADIs
- They live in an **enhancement spot**. Definition (SE18) → implementation within an **enhancement implementation** (SE19).
- Called with:
```abap
DATA lo_badi TYPE REF TO zbadi_order_check.
GET BADI lo_badi FILTERS land1 = 'IN'.
CALL BADI lo_badi->check_order EXPORTING is_vbak = ls_vbak CHANGING ct_msg = lt_msg.
```
- Faster than classic (no CL_EXITHANDLER), and support a fallback class.

### Explicit enhancements
SAP placed `ENHANCEMENT-POINT` (insert code) and `ENHANCEMENT-SECTION` (replace code) statements. You implement them in an enhancement spot.

### Implicit enhancements
Available automatically at:
- the start/end of FORMs, FMs and methods,
- the end of includes, reports and structures,
- pre/post/overwrite **methods** in global classes,
- additional parameters in FM/method interfaces.

Show them in the editor: Edit → Enhancement Operations → Show Implicit Enhancement Options. These are **very powerful, use them carefully**.

## 5. Other techniques
- **Append structures / customizing includes**: extend tables (topic 01).
- **BTEs (Business Transaction Events)**, FI-specific (FIBF): Publish & Subscribe or Process interfaces.
- **Validations & substitutions** (FI, GGB0/GGB1 / OBBH).
- **Key user extensibility / custom fields app** (S/4HANA, Fiori: "Custom Fields and Logic").
- **Modification** (access key, SPAU/SPDD at upgrade): the last resort.

## 6. How to find an enhancement
| Exit type | How to find |
|---|---|
| Customer exit | Search the program for `CALL CUSTOMER-FUNCTION`. SMOD → find by package of the transaction. Table MODSAP / TFDIR |
| Classic BADI | Breakpoint in `CL_EXITHANDLER=>GET_INSTANCE` and run the transaction |
| New BADI | Search for `GET BADI` / `CALL BADI` in the code; breakpoint at the statement "CALL BADI"; SE84 → enhancement spots by package |
| BTE | FIBF → Environment → Info system (P/S) |
| Any | ST05 / SAT trace, or SE84 by package. Search SAP Notes |

Get the package from: System → Status → program → attributes → package.

## 7. Decision order (what interviewers want)
**BADI → enhancement spot (explicit) → customer exit → user exit → implicit enhancement → modification.**

---

## Common pitfalls
- Forgetting to **activate the CMOD project**, or the BADI implementation.
- Multiple-use BADI implementations interfering (no guaranteed order).
- Doing heavy DB selects in exits that fire per item, which hurts performance.
- Raising error messages in the wrong exit (e.g. in a save exit without proper handling) can cause update terminations.

## Interview Q&A (basics)
**Q: Difference between a user exit and a customer exit?**
A: User exits are FORM routines in SAP includes (mainly SD). Changing them is technically a modification (access key). Customer exits are SAP-provided FMs/screens/menus called via CALL CUSTOMER-FUNCTION, implemented in Z-includes through a CMOD project, with no modification needed.

**Q: Classic BADI vs new BADI?**
A: Classic BADIs are called with CL_EXITHANDLER and defined standalone in SE18. New BADIs are part of the enhancement framework (enhancement spots), are called with GET BADI / CALL BADI, are faster, and support fallback classes and better filtering.

**Q: What is a multiple-use BADI?**
A: One where several implementations can be active at once. All of them are executed, in no guaranteed order. That's why such BADIs typically have no CHANGING/RETURNING results that would conflict.

**Q: What is a filter-dependent BADI?**
A: The implementation executed depends on a filter value passed at runtime, e.g. a different implementation per country.

**Q: How do you find a BADI for a transaction like VA01?**
A: Set a breakpoint in CL_EXITHANDLER=>GET_INSTANCE (classic) or at the CALL BADI statement (new), run VA01, and note the BADI names. Or look up the transaction's package in SE84 → enhancement spots/BADI definitions.

**Q: What is an implicit enhancement and when would you use it?**
A: An enhancement option SAP provides automatically at the start/end of routines and includes. Use it only when no BADI or exit exists, since it's closest to a modification in impact.

**Q: What happens to enhancements during an upgrade?**
A: Enhancement framework objects and exits survive upgrades. Modifications need adjustment in SPDD (dictionary) and SPAU (repository objects).

---

## Deep dive (5+ years)

### Choosing the right enhancement: the senior reasoning
1. **Is it configuration?** Ask the functional consultant first: copy control, user statuses, field selection, pricing requirements/routines (VOFM), output requirements. Many "enhancements" are really config or VOFM routines (VOFM routines are code registered via SAP notes/access keys, in the customer range 600–999).
2. **Released extension points** (S/4 clean core): key user extensibility (Custom Fields and Logic, cloud BADIs), released BADIs / enhancement spots.
3. **Classic extension points**: new BADIs > classic BADIs > customer exits > user exits.
4. **Implicit enhancements**: only with justification. Document them, since they're invisible in the "where-used" of the business logic.
5. **Modification**: last resort, with a note in the modification log, SPAU effort at every upgrade, and architect sign-off.

### Enhancement framework internals
- **Enhancement spot** (container for BADI definitions) → **BADI definition** (interface, filter, fallback class, single/multiple use, context: stateless/stateful) → **Enhancement implementation** (container) → **BADI implementation** (class, filter values, active flag).
- **Composite enhancement spots / implementations** group related objects for transport and documentation.
- **Fallback class**: a default implementation executed when no active implementation exists (single-use BADIs).
- **Switch framework** (SFW5): enhancements assigned to switches (business functions) are active only when switched on. That explains "my implementation is active but doesn't run" in industry or enterprise extension contexts.
- **BADI context** (stateful BADIs): `GET BADI ... CONTEXT lo_ctx`, so the implementation instance lives as long as the context object.
- Kernel BADIs are instantiated by the kernel. `GET BADI` without active implementations returns a handle where `CALL BADI` does nothing (single-use without fallback raises `CX_BADI_NOT_IMPLEMENTED`).

### Enhancement troubleshooting toolkit
- Find the active implementations of a BADI: SE18 → Implementations overview, or table `BADIIMPL_ENH` (new) / `SXC_EXIT` (classic).
- Check if the code runs: breakpoint, or `SAAB` checkpoints. Make sure the implementation is active, the switch is on, the filter value matches (e.g. country), and the project (CMOD) is active.
- **Implicit enhancement in the wrong place** (e.g. end of a FORM that exits early with CHECK) doesn't execute. Know where the control flow goes.
- **Enhancement conflicts** after an upgrade (SPAU_ENH): adjust in SPAU_ENH, since a changed enhancement spot in standard code means a conflict for the implementation.

### Exit patterns by module (good to name examples)
| Area | Example enhancement |
|---|---|
| SD order | MV45AFZZ user exits (USEREXIT_SAVE_DOCUMENT_PREPARE, MOVE_FIELD_TO_VBAK/VBAP), BADI BADI_SD_SALES (S/4), pricing VOFM |
| SD billing | RV60AFZZ / RV60AFZC, copy-control VOFM data transfer routines |
| MM purchasing | ME_PROCESS_PO_CUST (check/process), ME_GUI_PO_CUST (screen), EXIT_SAPMM06E_* |
| MM inventory | MB_DOCUMENT_BADI (MB_DOCUMENT_BEFORE_UPDATE, which runs in the update task), MB_MIGO_BADI |
| FI | BTE 1030/1130 (document posting), substitution/validation exits (GGB0/GGB1 + RGGBS000 copy), BADI AC_DOCUMENT |
| Master data | BADI_MATERIAL_CHECK, customer/vendor: CUSTOMER_ADD_DATA(_CS), BP: BADI_BUS1006_CHECK |
| HR | PA infotype user exits (EXIT_SAPFP50M_002), BADI HRPAD00INFTY |

### Enhancement coding standards
- No `COMMIT WORK`, no dialog (popups) in exits that also run in background or in BAPI calls. Check `sy-batch`, `sy-binpt`, `sy-tcode`, or the call context.
- Keep logic out of the include: call a class method (`zcl_sd_order_exit=>on_save( ... )`), which gives you testability, one entry point and readable transports.
- Use a **switchable custom framework** (a Z table with active flags per exit/company code) to turn custom logic off in production without a transport.
- Messages in save exits: use proper error handling (e.g. in MV45AFZZ, set `da_vbak-...` or raise the message correctly, so the document isn't saved partially). Know which exits allow error messages.

## Senior interview Q&A
**Q: Your BADI implementation is active but never executes. What do you check?**
A: Whether the BADI call is reached at all (breakpoint at CALL BADI / GET_INSTANCE); filter values; whether another single-use implementation is active (only one runs); the switch framework (the business function switched on?); whether it's a classic BADI with a migrated kernel BADI; the enhancement implementation is active and transported; the right client or plant context; and whether the code is in the right method.

**Q: How do you decide between a BADI, an implicit enhancement and a modification?**
A: Always the most stable and released option first: config/VOFM → released BADI or enhancement spot → customer exit → implicit enhancement (with documented justification) → modification (last resort, with an SPAU maintenance cost). In S/4 also consider clean-core guidance and key user extensibility.

**Q: What happens to your implicit enhancements during an upgrade?**
A: If SAP changed the surrounding code, the enhancement may land in a changed context or conflict. Adjust it in SPAU_ENH and retest, since implicit enhancements depend on SAP internals that are not a stable API.

**Q: How do you make exit logic switchable in production?**
A: Keep the logic in a class called from the exit, and read a Z control table (exit ID, company code, active flag, validity) or a BRF+ decision. Operations can disable it without a code transport.

**Q: How do you raise an error from the sales order save exit so the order isn't saved?**
A: In MV45AFZZ USEREXIT_SAVE_DOCUMENT_PREPARE, issue an error message in a way the standard handles (e.g. set the incompletion log, or `MESSAGE e...` and stop the save with the documented approach), not after the save has started. In S/4, use the BADI_SD_SALES check methods. Mention the risk of messages in background (BAPI order creation).

**Q: What is a fallback class?**
A: A default implementation in a new BADI definition that runs when no active implementation exists, so the caller always gets defined behaviour.
