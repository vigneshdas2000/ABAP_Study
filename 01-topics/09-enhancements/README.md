# 09 · Enhancements

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
