# 12 · S/4HANA & Modern ABAP

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
