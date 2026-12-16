# 12 · S/4HANA & Modern ABAP

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

---

## 1. New syntax (ABAP 7.40 / 7.50+) — the most asked topic
```abap
" Inline declarations
DATA(lv_count) = lines( lt_vbak ).
SELECT * FROM mara INTO TABLE @DATA(lt_mara) UP TO 10 ROWS.
LOOP AT lt_mara ASSIGNING FIELD-SYMBOL(<ls_mara>). ENDLOOP.

" Table expressions (instead of READ TABLE)
DATA(ls_first) = lt_mara[ 1 ].
DATA(ls_mat)   = lt_mara[ matnr = 'MAT001' ].   " raises CX_SY_ITAB_LINE_NOT_FOUND if missing!
IF line_exists( lt_mara[ matnr = 'MAT001' ] ). ENDIF.
DATA(lv_idx)   = line_index( lt_mara[ matnr = 'MAT001' ] ).
DATA(ls_safe)  = VALUE #( lt_mara[ matnr = 'X' ] OPTIONAL ).   " no exception

" VALUE — build structures/tables
DATA(lt_range) = VALUE rsis_t_range( ( sign = 'I' option = 'EQ' low = 'A' )
                                     ( sign = 'I' option = 'EQ' low = 'B' ) ).

" NEW — create objects
DATA(lo_obj) = NEW lcl_report( ).

" CORRESPONDING — move matching fields
DATA(ls_target) = CORRESPONDING ty_target( ls_source MAPPING tgt_field = src_field EXCEPT field3 ).

" FOR — table comprehension
DATA(lt_matnr) = VALUE tt_matnr( FOR ls IN lt_mara WHERE ( mtart = 'FERT' ) ( ls-matnr ) ).

" REDUCE — aggregate
DATA(lv_total) = REDUCE netwr( INIT s = 0 FOR wa IN lt_vbap NEXT s = s + wa-netwr ).

" COND / SWITCH
DATA(lv_text) = COND string( WHEN lv_amt > 1000 THEN 'High' WHEN lv_amt > 100 THEN 'Medium' ELSE 'Low' ).
DATA(lv_day)  = SWITCH string( lv_d WHEN 1 THEN 'Mon' WHEN 2 THEN 'Tue' ELSE 'Other' ).

" CONV / CAST / EXACT
DATA(lv_str) = CONV string( lv_num ).

" String templates
DATA(lv_msg) = |Order { lv_vbeln ALPHA = OUT } total { lv_total CURRENCY = 'INR' }|.

" FILTER (needs sorted/hashed key)
DATA(lt_fert) = FILTER #( lt_mara_sorted WHERE mtart = 'FERT' ).

" GROUP BY in LOOP
LOOP AT lt_vbak INTO DATA(ls_v) GROUP BY ls_v-kunnr INTO DATA(grp).
  LOOP AT GROUP grp INTO DATA(member). ENDLOOP.
ENDLOOP.

" New Open SQL: comma-separated fields, @ host variables, expressions
SELECT vbeln, netwr,
       CASE WHEN netwr > 1000 THEN 'HIGH' ELSE 'LOW' END AS category,
       COALESCE( vkorg, '0000' ) AS vkorg
  FROM vbak
  WHERE erdat >= @lv_date
  INTO TABLE @DATA(lt_result).
```

## 2. CDS views (Core Data Services)
A semantically rich data model defined in **ADT (Eclipse)**, executed in the database.

```sql
@AbapCatalog.viewEnhancementCategory: [#NONE]
@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Sales order header'
define view entity ZI_SalesOrder
  as select from vbak
  association [0..*] to ZI_SalesOrderItem as _Item     on $projection.SalesOrder = _Item.SalesOrder
  association [1..1] to I_Customer        as _Customer on $projection.SoldToParty = _Customer.Customer
{
  key vbeln as SalesOrder,
      erdat as CreationDate,
      kunnr as SoldToParty,
      @Semantics.amount.currencyCode: 'Currency'
      netwr as NetAmount,
      waerk as Currency,
      case when netwr > 10000 then 'X' else '' end as IsHighValue,
      _Item,
      _Customer
}
where vbtyp = 'C'
```
| Concept | Meaning |
|---|---|
| `define view` (old, DDIC-based, needs `@AbapCatalog.sqlViewName`) vs **`define view entity`** (new, recommended, 7.55+) | View entity has no extra SQL view, and activates faster |
| **Associations** | Lazy joins, only executed when used (path expressions `_Item.Material`) |
| **Annotations** | Metadata: `@OData.publish`, `@UI.lineItem`, `@Analytics.query`, `@Semantics` |
| **Parameters** | `with parameters p_date : abap.dats` |
| **DCL (access control)** | `define role` with conditions, which replaces AUTHORITY-CHECK |
| **VDM layers** | Interface (I_), Consumption (C_), Restricted reuse (R_), Basic/Composite/Consumption |
| **Table functions** | CDS backed by AMDP for complex logic |
| **Extend view** | `extend view entity` to add fields without modification |

Consume from ABAP: `SELECT * FROM zi_salesorder INTO TABLE @DATA(lt)`.

## 3. AMDP (ABAP Managed Database Procedures)
SQLScript written inside an ABAP class method, executed on HANA.
```abap
CLASS zcl_amdp_sales DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_amdp_marker_hdb.
    TYPES tt_result TYPE STANDARD TABLE OF zs_sales_sum WITH EMPTY KEY.
    CLASS-METHODS get_sales
      IMPORTING VALUE(iv_mandt) TYPE mandt
      EXPORTING VALUE(et_result) TYPE tt_result.
ENDCLASS.

CLASS zcl_amdp_sales IMPLEMENTATION.
  METHOD get_sales BY DATABASE PROCEDURE FOR HDB LANGUAGE SQLSCRIPT
                   OPTIONS READ-ONLY USING vbak.
    et_result = SELECT kunnr, SUM( netwr ) AS total
                  FROM vbak WHERE mandt = :iv_mandt
                  GROUP BY kunnr;
  ENDMETHOD.
ENDCLASS.
```
Rules: the marker interface `IF_AMDP_MARKER_HDB`, pass-by-value parameters, all tables listed in `USING`, client handling done manually. Debug in ADT only.

**CDS vs AMDP:** CDS first (declarative, reusable, annotations, authorisations). AMDP when you need procedural logic, complex calculations, or HANA-specific functions.

## 4. RAP (ABAP RESTful Application Programming Model)
The modern way to build Fiori apps and OData V4 APIs in S/4HANA and BTP ABAP Environment.

**Layers**
1. **Data model**: CDS view entities (root + child, `define root view entity`, compositions).
2. **Behavior definition (BDEF)**: create/update/delete, validations, determinations, actions, locks, ETags, draft.
3. **Behavior implementation**: an ABAP class (local handler class `lhc_` and saver class `lsc_`).
4. **Projection layer**: consumption CDS (`C_` / `ZC_`) + metadata extensions (UI annotations) + projection BDEF.
5. **Service definition**: exposes the entities.
6. **Service binding**: OData V2/V4, UI or Web API, then **preview the Fiori app**.

**Managed vs unmanaged:** in managed, the framework handles CRUD and saving to the DB. Unmanaged reuses existing legacy code (BAPIs/FMs) for the save.
**EML (Entity Manipulation Language):** `MODIFY ENTITIES OF zi_travel ENTITY Travel CREATE ...`, `READ ENTITIES`, `COMMIT ENTITIES`.

## 5. S/4HANA functional changes ABAPers must know
| Change | Detail |
|---|---|
| Business Partner | Customer/vendor master → BP (BUT000). CVI sync to KNA1/LFA1 |
| Simplified FI | ACDOCA (Universal Journal) replaces many totals/index tables (BSIS, BSAS, GLT0…) |
| Material number | MATNR is 40 chars |
| Pricing | KONV → PRCD_ELEMENTS |
| Inventory | MATDOC replaces MKPF/MSEG |
| SD | VBUK/VBUP status fields moved into VBAK/VBAP |
| Compatibility views | Old tables still readable via CDS compatibility views (proxy objects) |

**Custom code migration:** ATC with the S/4HANA readiness check variant, SAP Notes simplification items, the SYCM tool, plus SQLM usage data. Fix MATNR length issues, obsolete tables and implicit ORDER BY dependencies (HANA doesn't guarantee order without ORDER BY).

## 6. Other modern topics
- **ABAP Unit** (test classes `FOR TESTING`, `cl_abap_unit_assert`), **ABAP Cloud / Clean Core** (released APIs only, tier model), **BTP ABAP Environment (Steampunk)**, **Fiori Elements** apps from CDS annotations, **abapGit**.

---

## Interview Q&A (basics)
**Q: What is code pushdown?**
A: Moving data-intensive logic from the application server to the HANA DB (CDS, AMDP, advanced Open SQL), so only the results are transferred.

**Q: CDS vs AMDP?**
A: CDS is a declarative, reusable data model with annotations, associations and access control. AMDP is imperative SQLScript for logic CDS can't express. Prefer CDS.

**Q: What is an association in CDS and how is it different from a join?**
A: An association defines a relationship that's executed as a join only when it's accessed (on-demand/lazy). Consumers can follow path expressions, and it supports cardinality.

**Q: define view vs define view entity?**
A: The classic DDIC-based view creates an additional SQL view (sqlViewName) in the DDIC. A view entity doesn't, so it's simpler, faster to activate, has stricter checks, and is the recommended one.

**Q: Explain the RAP architecture.**
A: CDS data model → behavior definition (operations, validations, determinations, actions) → behavior implementation class → projection views + metadata extensions → service definition → service binding (OData V2/V4) → Fiori Elements preview.

**Q: Managed vs unmanaged RAP?**
A: In managed, the RAP framework handles the standard CRUD and persistence. In unmanaged, you implement the saving yourself, typically wrapping existing BAPIs or legacy logic.

**Q: What issues do you face migrating custom code to S/4HANA?**
A: Obsolete or changed tables (BSEG reads, VBUK, KONV, MSEG), MATNR length, customer/vendor → BP, result order without ORDER BY, and pooled/cluster table assumptions. Analyse with ATC, the readiness check and simplification items.

**Q: What does the inline declaration `DATA(...)` do?**
A: It declares a variable at the point of first assignment, and the type is inferred from the right-hand side.

**Q: How do you avoid a dump with table expressions?**
A: Check with line_exists( ), use VALUE #( itab[ ... ] OPTIONAL / DEFAULT ... ), or catch CX_SY_ITAB_LINE_NOT_FOUND.

---

## Deep dive (5+ years)

### CDS beyond the basics
- **Virtual Data Model (VDM)**: SAP's layered CDS model. *Basic* interface views (I_, one per table, cleaned names), *composite* views (joins and associations), and *consumption* views (C_, for a specific app/query). Plus **released** views (C1 contract for extensibility, C2 for remote APIs). Build Z views on **released I_ views**, not on raw tables, for upgrade stability and clean core.
- **Annotations by domain**: `@ObjectModel` (representative key, text associations, data category, usage type: service quality and size category), `@Analytics` (dataCategory #DIMENSION/#FACT/#CUBE, query), `@Consumption` (value help, filters), `@UI` (Fiori Elements layouts, mostly in metadata extensions), `@Semantics` (amount/quantity/text/language), `@Search`, `@VDM.viewType`.
- **Text & value help associations**: `@ObjectModel.text.association: '_Text'`, `@Consumption.valueHelpDefinition`.
- **Analytical model**: a dimension view → a cube (`#CUBE` with measures `@Aggregation.default: #SUM`) → a query (`@Analytics.query: true`, rows/columns/filters), consumed in Analysis for Office, Fiori analytical apps or SAC.
- **CDS view entity specifics**: no SQL view, stricter syntax, better performance at activation, and `$session.system_date`, `$session.user`, `$session.client`.
- **Extensions**: `extend view entity`, extension includes in released views (C0 contract), and **CDS abstract / custom entities** (custom entities with an ABAP query implementation class `IF_RAP_QUERY_PROVIDER`, for data not in tables, e.g. from an RFC).
- **Table functions**: CDS with an AMDP implementation for logic SQL can't express (e.g. complex window logic, hierarchies, external SQLScript procedures).
- **Hierarchies**: `define hierarchy` with parent-child association for org trees/BOMs, consumed via analytical queries or `HIERARCHY_*` functions.
- **Performance**: avoid calculated fields in join conditions, too many nested views ("view on view on view" layers cost little on HANA but complex CASE or COALESCE in joins can prevent pushdown optimisations). Use **PlanViz**, and the `@ObjectModel.usageType` annotations to communicate expectations. Check with the CDS **performance annotations** report and ATC.

### AMDP advanced
- `OPTIONS READ-ONLY`, `USING` lists of tables/views/other AMDP methods, client handling (`SESSION_CONTEXT('CLIENT')` or AMDP `CDS SESSION CLIENT` option), AMDP functions for CDS table functions (`BY DATABASE FUNCTION ... FOR TABLE FUNCTION`).
- Debug in ADT (AMDP debugger, breakpoints in SQLScript). Errors are `CX_AMDP_*` exceptions.
- Use it when the logic needs procedural SQLScript (CE functions, cursors, complex intermediate tables, HANA-specific functions like `SERIES_GENERATE`, fuzzy search). Otherwise CDS is simpler and portable.

### RAP in depth
- **BO structure**: a root entity + child entities via `composition` / `association to parent`, with lock master (root) and lock dependent (children).
- **Implementation types**: **managed** (the framework does CRUD + save, you add determinations/validations/actions), **managed with additional save / unmanaged save** (`with additional save` for change documents/logs, `with unmanaged save` to call legacy APIs at save time), and **unmanaged** (you implement all CRUD, for wrapping legacy BAPIs/FMs).
- **Draft**: `with draft`, draft tables, `draft action Edit/Activate/Discard/Resume/Prepare`, `total etag`. The user can leave and come back, and the framework handles locks.
- **Behavior features**: determinations (`on modify` / `on save`), validations (`on save`), actions (instance/static, factory actions), functions, **feature control** (dynamic enable/disable: `features: instance`), **authorisation control** (`authorization master ( global, instance )`), numbering (early/late, managed UUID), field characteristics (`readonly`, `mandatory`), side effects, and **business events** (`event` + `RAISE ENTITY EVENT` for Event Mesh).
- **Handler/saver phases**: interaction phase (lhc_: modify, read, lock, actions, validations at check-before-save) → save sequence (lsc_: finalize → check_before_save → adjust_numbers → save → cleanup). Know what's allowed where (no COMMIT, no MESSAGE statements; use the `reported`/`failed` structures).
- **EML**: `READ ENTITIES`, `MODIFY ENTITIES ... CREATE/UPDATE/DELETE/EXECUTE`, `COMMIT ENTITIES` (only outside RAP handlers, e.g. in reports or tests), and `IN LOCAL MODE` to bypass authorisation and feature checks inside the BO's own implementation.
- **Projections & services**: projection BDEF (`use create; use action ...`), metadata extensions for UI annotations, service definition → binding (OData V2/V4, UI vs Web API). Fiori Elements apps generated in BAS/VS Code.
- **Extensibility**: BDEF extensions and released RAP BOs (e.g. `I_SalesOrderTP`) consumed via EML instead of BAPIs: the clean-core way to create SOs/POs in S/4.

### ABAP Cloud & clean core (2023+ expectations)
- **ABAP Cloud** development model: restricted ABAP language version (no SAP GUI statements, no direct table access to SAP tables, only **released APIs**, `ABAP for Cloud Development` language version), ADT only.
- **3-tier extensibility model** (S/4 private cloud/on-prem): Tier 1 (ABAP Cloud, released APIs only), Tier 2 (wrapper classes releasing classic APIs for Tier 1, e.g. wrapping a BAPI and releasing it with a C1 contract), Tier 3 (classic ABAP, legacy). Newer guidance replaces the tiers with **clean core levels A–D**, so know both terms.
- **Side-by-side extensions** on BTP (ABAP environment "Steampunk", CAP) vs **on-stack developer extensibility** (embedded Steampunk).
- Tools: **ATC with cloud readiness checks**, the Cloudification Repository (successors for unreleased objects), and the API state in ADT.

### S/4HANA conversion — custom code work
1. **Custom code scoping**: SCMON/UPL usage data → decommission unused code (often 40–60%).
2. **Remote ATC** from a central check system with variant `S4HANA_READINESS_xxxx` → findings by simplification item.
3. **Fix categories**: data model changes (MATDOC, ACDOCA, BP/CVI, VBUK/VBUP, KONV→PRCD_ELEMENTS), field length (MATNR 40, amount fields extended in S/4 2022 with AFLE), DB-dependent code (native SQL, implicit sort order without ORDER BY, pool/cluster assumptions), and obsolete transactions/FMs.
4. **Quick fixes** in ADT, and **SPDD/SPAU** adjustments during the conversion.
5. Performance optimisation post go-live via SQLM/SWLT on HANA.

## Senior interview Q&A
**Q: Managed vs unmanaged RAP, and when would you use "with unmanaged save"?**
A: Managed: the framework handles the transactional buffer and persistence, for new tables. Unmanaged: you implement all operations (wrapping legacy code). "Managed with unmanaged save" keeps the framework's buffer, validations and draft, but you persist via existing APIs/FMs at save (e.g. calling a legacy update FM).

**Q: What are the phases of the RAP save sequence and what must you not do there?**
A: finalize → check_before_save → adjust_numbers (late numbering) → save → cleanup (cleanup_finalize on failure). No COMMIT/ROLLBACK, no dialog, no MESSAGE statements. Errors go into FAILED/REPORTED. Validations and determinations run before the point of no return; after save starts, failures aren't allowed.

**Q: How do you create a sales order in S/4 in a clean-core way?**
A: Use the released RAP BO interface (I_SalesOrderTP) via EML MODIFY ENTITIES + COMMIT ENTITIES, or the released OData API (API_SALES_ORDER_SRV / the V4 successor), instead of BAPI_SALESORDER_CREATEFROMDAT2, which is classic (tier 3 / not released for ABAP Cloud).

**Q: Explain the VDM and why you'd build on I_ views.**
A: SAP's layered CDS model: basic, composite and consumption. Released I_ views have a stability contract (C1/C2) across upgrades, with semantic names, associations and authorisations. Building on raw tables breaks clean core and risks breaking at upgrades.

**Q: How did you handle custom code in an S/4 conversion?**
A: Usage analysis (SCMON/UPL) to retire unused code, a remote ATC with the S/4 readiness variant, categorisation by simplification item, fixes (MATDOC/ACDOCA reads via CDS or compatibility views, MATNR length, ORDER BY additions, BP APIs), SPDD/SPAU in the conversion run, and post go-live SQLM tuning.

**Q: CDS custom entity: when?**
A: When the data for a Fiori/OData service doesn't come from a DB table/view (an RFC call, an external API, complex ABAP logic). You implement the IF_RAP_QUERY_PROVIDER select method, handling paging/filter/sort yourself.

**Q: What is the clean core and how does it change your development?**
A: Keep the S/4 core unmodified and extend only via released, upgrade-stable interfaces: key user extensibility, ABAP Cloud on-stack (released APIs, RAP), or side-by-side on BTP. In practice: no modifications or implicit enhancements on new code, wrappers for unreleased APIs, ATC cloud readiness checks in the pipeline.
