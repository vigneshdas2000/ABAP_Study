# 15 · Authorizations & Security

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### Authorisation design for custom developments
- **Reuse standard objects** where the business meaning matches (e.g. `V_VBAK_VKO` for sales org, `M_BEST_EKO` for purchasing org, `F_BKPF_BUK` for company code), so the security team's existing role design applies.
- Create **custom objects** only for genuinely new dimensions (e.g. a Z approval level). Always include ACTVT and keep the field set minimal (performance and maintainability).
- **SU24** maintenance for every custom transaction/Fiori app (check indicator + proposal values). Without it, roles are built manually and incompletely. For Fiori, SU24 data is maintained for the OData service (IWSG/IWSV entries).
- **Check placement**: at the entry point (selection screen / service start) and per record when the user filters a mixed list (e.g. a report over several sales orgs shows only authorised ones). **Mass-check performance**: buffer results per value (a hashed table of checked org values), not one AUTHORITY-CHECK per row with the same value.
- RFC and OData: check in the backend logic, never rely on the UI hiding buttons.

### Fiori / OData security model
- Front-end server: the launchpad catalog and group (or space/page) authorisations, `S_SERVICE` for the OData service.
- Back end: `S_SERVICE` (IWSG/IWSV), business objects (`V_VBAK_VKO`...), and RAP authorisation control (`authorization master (global, instance)` with the `get_global_authorizations` / `get_instance_authorizations` methods). CDS DCL for read access.
- Principal propagation (SAML/X.509) for BTP → on-prem, so the business user (not a technical user) is checked.

### CDS access control (DCL) details
- `@AccessControl.authorizationCheck: #CHECK | #MANDATORY | #NOT_REQUIRED | #NOT_ALLOWED | #PRIVILEGED_ONLY`.
- Conditions: `pfcg_auth` (PFCG object mapping), literal conditions, user conditions (`aspect user`), and inherited access (`inheriting conditions from entity`).
- `WITH PRIVILEGED ACCESS` in ABAP SQL bypasses DCL. Use it only in trusted technical contexts.
- DCL **filters** rows silently (no error). Users see "no data" rather than "no authorisation", which is important for support (check with SACMSEL or the DCL analysis in ADT).

### Secure coding checklist (CVA findings)
- **SQL injection**: dynamic `WHERE` (`(lv_where)`) built from input. Use `cl_abap_dyn_prg=>quote( )`, `escape_quotes`, whitelisting with `check_whitelist_str`, and `check_column_name`.
- **Directory traversal**: `OPEN DATASET` with user input. Use logical file names (FILE transaction) with `FILE_GET_NAME` and `FILE_VALIDATE_NAME` (validates against S_PATH/the logical path).
- **OS command injection**: `CALL 'SYSTEM'` (forbidden), use SM69 commands with `SXPG_COMMAND_EXECUTE` and parameter validation.
- **Missing authorisation in RFC-enabled FMs** (the most common audit finding): every RFC FM must check, since anyone with S_RFC can call it.
- **Generic table access** (dynamic SELECT on any table name) needs `S_TABU_NAM`/`S_TABU_DIS` checks via `VIEW_AUTHORITY_CHECK`.
- **Hard-coded credentials / backdoors** (`IF sy-uname = ...`): never.
- **Cross-site scripting** in BSP/Web Dynpro/HTML output: escape with `escape( val = ... format = cl_abap_format=>e_xss_html )`.
- **Debugging with replace** in production = full system access. Only for emergency (firefighter) IDs with logging (GRC EAM).

### Governance
- **GRC Access Control**: SoD (segregation of duties) risk analysis, e.g. "create vendor" + "pay vendor". Custom transactions must be mapped in the rule set.
- **Firefighter / emergency access** with logging and review.
- **Security Audit Log** (SM19/SM20, RSAU_CONFIG/RSAU_READ_LOG in newer releases) for critical events (RFC calls, debugging, failed logons).
- **Read Access Logging** (SRALMANAGER) for sensitive personal data (GDPR/DPDP).

## Senior interview Q&A
**Q: You're building an RFC FM for an external system. What security measures do you apply?**
A: A technical user with minimal roles (S_RFC limited to the function group, only the needed business objects), an AUTHORITY-CHECK inside the FM for the business object, input validation, UCON allowlisting, SNC/TLS encryption on the connection, logging (SAL), and no generic table access or dynamic SQL from parameters.

**Q: A report must show only the plants the user is authorised for, across 200 plants. How do you implement the check efficiently?**
A: Collect the distinct plants in the data (or the selection), check each once (AUTHORITY-CHECK M_MATE_WRK per plant), store the allowed plants in a hashed table, and filter the data. Or, in S/4, read via a CDS view with DCL using pfcg_auth, so filtering happens in the DB.

**Q: Why might a Fiori app show no data although the user has the role?**
A: CDS access control is filtering rows (DCL conditions not met: the PFCG object values missing), so there's no error, just empty results. Check the DCL with the user's authorisations (ADT access control analysis / STAUTHTRACE), plus S_SERVICE and the catalog.

**Q: How do you prevent SQL injection in a dynamic WHERE clause?**
A: Avoid it with static SQL and ranges where possible. Otherwise validate column names with check_column_name, quote values with cl_abap_dyn_prg=>quote / escape_quotes, use whitelists for operators, and never concatenate raw input.

**Q: What is SoD and why does it matter for a developer?**
A: Segregation of duties prevents one person from holding conflicting authorisations (e.g. create a vendor and pay it). Developers must ensure custom transactions and their authorisation objects are mapped in the GRC rule set, and must not build "super transactions" combining conflicting functions.

**Q: How do you handle authorisations in a RAP BO?**
A: Declare authorization master (global, instance) in the BDEF. Implement get_global_authorizations (e.g. create allowed?) and get_instance_authorizations (update/delete per instance, using AUTHORITY-CHECK on the instance's org values). Plus DCL on the CDS views for read access.
