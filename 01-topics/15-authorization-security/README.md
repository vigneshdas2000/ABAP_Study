# 15 · Authorizations & Security

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

---

## 1. Authorization concept
**User (SU01)** → **Role (PFCG)** → **Profile** → **Authorization** → **Authorization object** (with field values).

| Term | Meaning |
|---|---|
| Authorization field | E.g. `ACTVT`, `BUKRS`, `VKORG` (SU20) |
| Authorization object | A group of up to 10 fields, e.g. `F_BKPF_BUK` (company code + activity) (SU21) |
| Authorization object class | A grouping of objects |
| Activity (ACTVT) | 01 create, 02 change, 03 display, 06 delete, 16 execute... (table TACT) |
| Role | Single or composite. Contains the menu + authorisations. Generated into a profile |

## 2. AUTHORITY-CHECK in ABAP
```abap
AUTHORITY-CHECK OBJECT 'V_VBAK_VKO'
  ID 'VKORG' FIELD p_vkorg
  ID 'VTWEG' DUMMY
  ID 'SPART' DUMMY
  ID 'ACTVT' FIELD '03'.
IF sy-subrc <> 0.
  MESSAGE e001(zmsg) WITH p_vkorg.   " "No authorization for sales org &"
ENDIF.
```
- `DUMMY` skips the check for that field.
- SY-SUBRC: **0** authorised, **4** not authorised, **12** user has no authorisation for the object at all, **24** wrong fields.
- Where to check: usually in `AT SELECTION-SCREEN` (stops before data is read), or per record when filtering a list.

## 3. Custom authorization objects
1. Create the fields (**SU20**), referring to a data element.
2. Create the object (**SU21**) in an object class, and assign fields (always include ACTVT if there are activities).
3. Maintain the check indicator / proposals (**SU24**) for your transaction, so PFCG pulls it in automatically.
4. Add `AUTHORITY-CHECK` in the code.
5. The security team maintains values in the roles (**PFCG**).

## 4. Transaction-level security
- **S_TCODE** is checked automatically when starting a transaction.
- An extra check object can be maintained in **SE93** (authorisation object with values at transaction start).
- `CALL TRANSACTION` doesn't check S_TCODE by default. Use `CALL TRANSACTION ... WITH AUTHORITY-CHECK` (7.40+), or the FM AUTHORITY_CHECK_TCODE.
- **Table access**: `S_TABU_DIS` (authorisation group per table, SE54) and `S_TABU_NAM` (per table name).
- **Program execution**: `S_PROGRAM` (authorisation group in the program attributes).
- **Development**: `S_DEVELOP`. Debug with replace (changing values in the debugger) is critical: `S_DEVELOP` with ACTVT 02 on DEBUG.

## 5. CDS access control (S/4HANA)
```sql
@MappingRole: true
define role ZI_SalesOrder_Role {
  grant select on ZI_SalesOrder
    where ( SalesOrganization ) = aspect pfcg_auth( V_VBAK_VKO, VKORG, ACTVT = '03' );
}
```
This filters rows automatically on `SELECT` from the CDS view (`@AccessControl.authorizationCheck: #CHECK`). No manual AUTHORITY-CHECK is needed.

## 6. Secure coding (common vulnerabilities)
| Risk | Avoid |
|---|---|
| **SQL injection** | Building dynamic WHERE strings from user input → use host variables, `cl_abap_dyn_prg=>quote( )` / `escape_quotes`, or whitelist checks |
| Missing authority check | Every report/RFC/OData exposing data must check |
| Directory traversal | `OPEN DATASET` with user-supplied paths → validate with `FILE_VALIDATE_NAME` / logical file names (FILE) |
| Cross-client access | Avoid `CLIENT SPECIFIED` / `USING CLIENT` without a reason |
| OS command injection | `CALL 'SYSTEM'` / SM69 commands with input |
| Hardcoded user names | `IF sy-uname = 'JOHN'` backdoors (an audit finding) |
| XSS | In BSP/Web Dynpro output, escape with `cl_abap_dyn_prg=>escape_xss_*` / string templates `escape( )` |

The **Code Vulnerability Analyzer (CVA)** in ATC finds these.

## 7. Troubleshooting
- **SU53**: the user's last failed authorisation check (ask the user to run it right after the error).
- **ST01 / STAUTHTRACE**: authorisation trace over time.
- **SUIM**: user information system (who has which role/object).

---

## Interview Q&A
**Q: How do you add an authorisation check to a custom report?**
A: Identify (or create, via SU20/SU21) the authorisation object, add AUTHORITY-CHECK OBJECT with the relevant fields and activity in AT SELECTION-SCREEN, and handle SY-SUBRC. Maintain SU24 for the transaction so security can add it to roles.

**Q: What do the SY-SUBRC values after AUTHORITY-CHECK mean?**
A: 0 authorised, 4 not authorised for these values, 12 no authorisation for the object at all, 24 field mismatch (wrong number or names of fields).

**Q: A user gets "no authorization". How do you find what's missing?**
A: Ask them to run SU53 immediately after the error. For complex cases, trace with ST01/STAUTHTRACE.

**Q: Does CALL TRANSACTION check authorisation?**
A: Not for S_TCODE by default (only the check object maintained in SE93, if any). Use WITH AUTHORITY-CHECK, or AUTHORITY_CHECK_TCODE before calling.

**Q: How do you prevent SQL injection in dynamic WHERE clauses?**
A: Prefer static SQL with host variables. If dynamic SQL is needed, validate input against whitelists and escape literals with CL_ABAP_DYN_PRG (quote / escape_quotes / check_column_name).

**Q: How is authorisation handled in CDS views?**
A: Through DCL access controls (define role) using pfcg_auth aspects. Rows are filtered automatically when the view's authorizationCheck annotation is #CHECK.
