# 01 · Data Dictionary (DDIC) — SE11

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

The Data Dictionary is SAP's central metadata repository. It defines tables, types, views, search helps and lock objects, independent of the underlying database.

---

## 1. Domain vs data element
| | Domain | Data element |
|---|---|---|
| Defines | Technical: data type, length, decimals, value range (fixed values / value table), conversion routine | Semantic: field labels (short/medium/long/heading), F1 documentation |
| Reuse | One domain → many data elements | One data element → many table fields |
| Example | `MATNR` domain: CHAR 40, conversion exit MATN1 | `MATNR` data element: "Material Number" |

**Hierarchy:** Table field → Data element → Domain.

## 2. Table types
| Type | DB mapping | Notes |
|---|---|---|
| Transparent | 1 DDIC table = 1 DB table | Most common. Can be used in JOINs |
| Pooled | Many → 1 table pool | Obsolete. Converted to transparent in S/4HANA |
| Cluster | Many → 1 table cluster (e.g. BSEG in ECC) | Obsolete in S/4 |

**Delivery class:** A (application/master + transaction data), C (customizing), L (temporary), G, E, S, W.
**Technical settings:** data class (APPL0 master, APPL1 transaction, APPL2 org), size category, buffering.

### Buffering
- **Single-record**: SELECT SINGLE with the full key.
- **Generic**: a key prefix (e.g. by client + company code).
- **Full**: the whole table, for small, rarely changed tables.
- The buffer is bypassed by: `BYPASSING BUFFER`, JOINs, aggregates, `ORDER BY` on non-key fields, `SELECT FOR UPDATE`, and native SQL.

## 3. Keys, foreign keys, check tables
- **Primary key**: unique, must include `MANDT` for client-dependent tables.
- **Foreign key**: field-level link to a **check table**. It validates input on screens and generates F4 values.
- **Value table** (on the domain): a proposal for the check table.

## 4. Structures, append & include structures
- **Structure**: no DB table, used for typing (`TYPE zstructure`).
- **Append structure**: adds customer fields to an SAP standard table **without modification** (fields start with ZZ/YY). Survives upgrades.
- **Include structure (.INCLUDE)**: reuses a field group across tables. Only the owner of the table adds it.

## 5. Views
| View | Tables | Join | Use |
|---|---|---|---|
| Database view | Many | Inner join | Read only (or one table updatable) |
| Projection view | 1 | — | Hide fields |
| Maintenance view | Many (via FK) | Outer join | Maintain via SM30 |
| Help view | Many | Outer join | Selection method of a search help |

In S/4HANA, **CDS views** replace most database views (see topic 12).

## 6. Search helps (F4)
- **Elementary**: selection method (table/view), interface parameters (IMPORT/EXPORT), dialog type.
- **Collective**: groups elementary helps into tabs.
- **Append search help**: enhances SAP collective search helps without modification.
- Attachment priority: screen field → data element → check table → domain fixed values.

## 7. Lock objects
- Name starts with **EZ** or **EY**. They generate `ENQUEUE_EZ<name>` and `DEQUEUE_EZ<name>`.
- Lock modes: **E** (exclusive, cumulative), **X** (exclusive, non-cumulative), **S** (shared), **O** (optimistic).
- Monitor locks in **SM12**. These are SAP logical locks, not DB locks.

```abap
CALL FUNCTION 'ENQUEUE_EZ_ZEMPLOYEE'
  EXPORTING
    mode_zemployee = 'E'
    empid          = lv_empid
  EXCEPTIONS
    foreign_lock   = 1
    system_failure = 2
    OTHERS         = 3.
IF sy-subrc <> 0.
  MESSAGE 'Record is locked by another user' TYPE 'E'.
ENDIF.

" ... update ...

CALL FUNCTION 'DEQUEUE_EZ_ZEMPLOYEE'
  EXPORTING
    empid = lv_empid.
```

## 8. Table Maintenance Generator (TMG)
SE11 → Utilities → Table Maintenance Generator. You give it an authorization group, function group, screens (one-step/two-step), and maintain the data via **SM30**. **Events** (e.g. 01 before save, 05 new entry) let you add custom logic.

## 9. Indexes
- The primary index is created automatically. **Secondary indexes** are for frequent non-key WHERE fields.
- Too many indexes slow down INSERT/UPDATE. Check that an index is used with ST05 → Explain.

---

## Common pitfalls
- Forgetting `MANDT` as the first key field. The table becomes cross-client.
- Changing a field length on a table with data. Use **SE14** (Database Utility) to adjust or convert.
- Full buffering on a big table that changes frequently.

## Interview Q&A
**Q: Can you add a field to a standard SAP table? How?**
A: Yes, via an **append structure** (fields prefixed ZZ). There's no modification key needed and it survives upgrades. Customizing includes (CI_*) are another route where SAP provides them.

**Q: Difference between a check table and a value table?**
A: The check table is defined via a foreign key at field level and actually validates input. The value table sits on the domain and is only a *proposal* when creating a foreign key. It doesn't validate on its own.

**Q: What is SE14 used for?**
A: The Database Utility. It activates and adjusts DB tables after structural changes, e.g. converting a table while keeping its data.

**Q: What happens to pooled/cluster tables in S/4HANA?**
A: They're converted to transparent tables (e.g. BSEG is transparent; KONV is replaced by PRCD_ELEMENTS).

**Q: When does a SELECT bypass the table buffer?**
A: With JOINs, aggregates, BYPASSING BUFFER, FOR UPDATE, IS NULL, ORDER BY on non-primary-key fields, subqueries, and native SQL.

**Q: How do you maintain a custom config table without writing a program?**
A: Generate a TMG and maintain it via SM30 (or create a parameter transaction).

## Key transactions
SE11 · SE14 · SM30 · SM12 · SE16N · SE54 (TMG events)
