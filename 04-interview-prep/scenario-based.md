# Scenario-based questions (starter bank)

**S1. A report that ran in 2 minutes now takes 40 minutes in production. What do you do?**
Run ST05 (SQL trace) and SAT (runtime analysis) to find the bottleneck. Typical fixes: SELECT inside a LOOP → FOR ALL ENTRIES or a JOIN; SELECT * → only the needed fields; standard table reads → sorted/hashed or BINARY SEARCH; nested loops → parallel cursor; a missing index → check the WHERE clause against indexes. Compare data volumes before and after.

**S2. A user says the program dumps in production but works in development.**
Analyse the dump in ST22 (error type, line, variables). Common causes are differing data (empty tables, unexpected values), authorizations, or missing transports. Reproduce with production-like data in QAS.

**S3. The business wants an extra field on the sales order screen.**
Look for a screen exit or BADI for VA01/VA02 (e.g. user exits in MV45AFZZ, or enhancement spots). Append the field to VBAK/VBAP via an append structure, and handle PBO/PAI in the exit.

**S4. Two users edit the same custom-table record at once and overwrite each other.**
Create a lock object on the table and call ENQUEUE before editing and DEQUEUE after. Show a message if the record is locked.

**S5. You need to upload 50,000 material master records from Excel.**
Prefer a BAPI (BAPI_MATERIAL_SAVEDATA) or the Migration Cockpit (S/4) over BDC. Read the file (GUI_UPLOAD / TEXT_CONVERT_XLS_TO_SAP), validate, process in packets, commit per packet, and write an error log or ALV output.

**S6. An IDoc fails with status 51.**
Check WE02/BD87 for the error message, fix the master data or config, and reprocess in BD87. If it's a code issue, debug the inbound FM via WE19.

**S7. The FM you call sometimes takes too long and blocks the user.**
Call it asynchronously (STARTING NEW TASK), schedule a background job, or use parallel processing with aRFC.

**S8. A SmartForm prints fine for the user but wrong on another printer.**
Check the device type / output device (SPAD), the page format, and fonts. Test via print preview vs spool.

**S9. A FOR ALL ENTRIES query suddenly returns the whole table.**
The driver table was empty. Add an `IF itab IS NOT INITIAL` check.

**S10. You have to change standard SAP behavior without modifying SAP code.**
Search in order: BADI → enhancement spot / explicit enhancement → user/customer exit → implicit enhancement. A modification (access key) is the last resort.

**S11. A background job must run every night and email the result.**
Use SM36 with a variant. In the program, build the output and send it with CL_BCS. Monitor in SM37.

**S12. You are asked to migrate an old report to S/4HANA standards.**
Replace obsolete statements, use new syntax (inline declarations, VALUE, string templates), push logic to CDS, use SALV, and run the custom code migration checks (ATC with S/4 readiness).
