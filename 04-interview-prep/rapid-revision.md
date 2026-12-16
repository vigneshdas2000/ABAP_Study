# Rapid revision (read the night before)

## Key transactions
| T-code | Use |
|---|---|
| SE11 | Data Dictionary |
| SE38 / SE80 | ABAP editor / Object Navigator |
| SE37 / SE24 | Function Builder / Class Builder |
| SE51 / SE41 | Screen Painter / Menu Painter |
| SMARTFORMS / SFP | SmartForms / Adobe Forms |
| SHDB / SM35 | BDC recorder / Batch input sessions |
| SE18 / SE19 | BADI definition / implementation |
| CMOD / SMOD | Customer exits |
| ST05 / SAT | SQL trace / Runtime analysis |
| ST22 | Dumps |
| SM36 / SM37 | Schedule / monitor jobs |
| SM12 | Lock entries |
| SE09 / SE10 | Transports |
| WE02 / WE19 / BD87 | IDoc display / test / reprocess |
| SEGW | OData service builder |
| ADT (Eclipse) | CDS, AMDP, RAP |

## Must-know one-liners
- FOR ALL ENTRIES: always check that the driver table is not empty.
- SY-SUBRC = 0 means success.
- Hashed table: unique key, O(1) read. Sorted: O(log n). Standard: O(n).
- BAPI → BAPI_TRANSACTION_COMMIT.
- RICEF = Reports, Interfaces, Conversions, Enhancements, Forms.
- Code pushdown = CDS first, AMDP when needed.
