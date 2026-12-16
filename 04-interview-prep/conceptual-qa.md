# Conceptual Q&A (starter bank)

## Data Dictionary
**Q1. Difference between a domain and a data element?**
A domain defines technical attributes (type, length, value range). A data element adds the semantic meaning: field labels and F1 docs. Many data elements can share one domain.

**Q2. Transparent vs pooled vs cluster tables?**
A transparent table maps 1:1 to a DB table. Pooled and cluster tables map many-to-one into a table pool or cluster. In S/4HANA, pooled and cluster tables are converted to transparent tables.

**Q3. What is a lock object and how is it used?**
It's created in SE11 (name starts with EZ/EY) and generates ENQUEUE_<name>/DEQUEUE_<name> FMs. It prevents simultaneous changes to the same record (logical locking via SM12).

**Q4. Types of views?**
Database (inner join), projection (one table, subset of fields), maintenance (outer join, for SM30), help (for search helps).

## Internal tables & SQL
**Q5. Standard vs sorted vs hashed tables?**
Standard: index access, linear search (or BINARY SEARCH after SORT). Sorted: kept sorted by key, binary search automatically. Hashed: unique key, constant-time access, no index access.

**Q6. Pitfalls of FOR ALL ENTRIES?**
If the driver table is empty, ALL rows are selected, so check `IS NOT INITIAL` first. Duplicates are removed (select full key fields). Large driver tables get split into many DB calls.

**Q7. SELECT SINGLE vs SELECT UP TO 1 ROWS?**
SELECT SINGLE is meant for a full primary key. UP TO 1 ROWS is for a partial key, usually with ORDER BY.

**Q8. Field symbol vs work area vs data reference?**
A work area is a copy. A field symbol is a pointer-like alias with no copy, so it's faster in LOOPs when modifying. A data reference (REF TO) is an actual reference variable that can be passed around.

## Modularization
**Q9. Subroutine vs function module vs method?**
Subroutines are local and obsolete for new development. FMs are global, live in a function group, can be RFC-enabled and have exceptions. Methods are the OO standard, preferred today.

**Q10. What does a function group share?**
A global data area (TOP include). All FMs in the group share it while loaded, which also means a call loads the whole group.

## Reports
**Q11. Order of classical report events?**
LOAD-OF-PROGRAM → INITIALIZATION → AT SELECTION-SCREEN OUTPUT → AT SELECTION-SCREEN → START-OF-SELECTION → END-OF-SELECTION → TOP-OF-PAGE / END-OF-PAGE.

**Q12. Ways to build ALV?**
REUSE_ALV_GRID_DISPLAY (FM based, older), CL_GUI_ALV_GRID (OO, needs a container and screen, editable), and CL_SALV_TABLE (simplest, limited editing).

## Dialog programming
**Q13. PBO vs PAI?**
PBO (Process Before Output) runs before the screen is shown. PAI (Process After Input) runs after user action. POH/POV handle F1 and F4.

**Q14. What is CHAIN...ENDCHAIN?**
It groups fields for validation so that, on error, all fields in the chain stay open for input.

## OOP
**Q15. Abstract class vs interface?**
An abstract class can contain implementation and you can only inherit from one. An interface holds only declarations, and a class can implement many.

**Q16. Static vs instance attributes?**
A static attribute (CLASS-DATA) is shared across all instances. An instance attribute (DATA) exists per object.

## Data migration
**Q17. Call transaction vs session method in BDC?**
Call transaction is synchronous and fast, but you handle errors yourself (BDCMSGCOLL). The session method is asynchronous, processed in SM35, and logs errors automatically.

**Q18. Why prefer BAPIs over BDC?**
BAPIs don't depend on screens, are stable across upgrades, return messages in a RETURN table, and need BAPI_TRANSACTION_COMMIT.

## Enhancements
**Q19. Classic vs new (kernel) BADI?**
Classic BADIs are called via CL_EXITHANDLER. New BADIs are called with GET BADI / CALL BADI, live in enhancement spots and perform better.

**Q20. How do you find a BADI for a transaction?**
Set a breakpoint in CL_EXITHANDLER=>GET_INSTANCE (classic) or search in the enhancement spot, use SE84, or check the package of the transaction's program.

## Interfaces
**Q21. Main IDoc components?**
Message type, basic type (segments), partner profile (WE20), port (WE21), and the control, data and status records. Monitor in WE02/WE05.

**Q22. sRFC vs aRFC vs tRFC vs qRFC?**
sRFC is synchronous. aRFC is asynchronous with no guarantee. tRFC runs exactly once. qRFC runs exactly once in order.

## S/4HANA & modern ABAP
**Q23. What is code pushdown?**
Moving data-intensive logic to the HANA DB layer using CDS views or AMDP, instead of looping in the application server.

**Q24. CDS view vs AMDP?**
CDS is a declarative, reusable data model with annotations (use it first). AMDP is SQLScript in an ABAP method, for complex logic CDS can't express.

**Q25. What is RAP?**
RAP (ABAP RESTful Application Programming Model) is the S/4 model for building Fiori apps and APIs: CDS data model → behavior definition → service definition/binding.
