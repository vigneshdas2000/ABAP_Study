# 17 · SAP Business Workflow

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

Workflow automates a business process that involves people: approvals, notifications, escalations.
Examples are purchase requisition release, invoice approval and leave requests.

---

## 1. Building blocks
| Component | T-code | Notes |
|---|---|---|
| Workflow template (WS) | **SWDD** (Workflow Builder) | The process definition: steps, conditions, loops |
| Standard task (TS) | PFTC | A single step that calls a method of a business object/class |
| Business object (BOR) | **SWO1** | The old object model (e.g. BUS2012 PO, BUS2105 PR) with methods, attributes, events |
| ABAP class | SE24 | The modern alternative: implements **IF_WORKFLOW** (BI_OBJECT, BI_PERSISTENT) |
| Container | — | Workflow variables (data passed between steps via **binding**) |
| Agents | — | Possible, responsible and excluded agents (users, roles, org units, rules) |
| Rules | PFAC | Determine agents dynamically (e.g. the manager of the requester, by amount) |

## 2. Step types (SWDD)
Activity (task), user decision, condition, multiple condition, loop (until/while), fork (parallel branches), wait for event, send mail, container operation, process control, sub-workflow.

## 3. Events: how a workflow starts
- **Triggering event**: starts the workflow (e.g. `BUS2012.RELEASESTEPCREATED`).
- **Terminating event**: ends a step when something happens (e.g. the PO is changed elsewhere).
- Event linkage: **SWE2** (event type linkage), **SWETYPV**.
- Raise from ABAP:
```abap
" Class-based event
cl_swf_evt_event=>raise( im_objcateg = 'CL' im_objtype = 'ZCL_LEAVE_REQ'
                         im_event = 'CREATED' im_objkey = lv_key ).
" BOR event
CALL FUNCTION 'SAP_WAPI_CREATE_EVENT'
  EXPORTING object_type = 'BUS2012' object_key = lv_ebeln event = 'CREATED'.
COMMIT WORK.
```
- Or via **change documents** (SWEC), status management (BSVW), or message control (NACE).

## 4. Agent determination order
1. **Possible agents** (defined on the task: general task or a role-based list).
2. **Responsible agents** (on the step: user, org unit, position, rule).
3. Minus **excluded agents**.
The work item goes to the intersection.

## 5. Runtime & monitoring
| T-code | Use |
|---|---|
| **SBWP** | Business Workplace (user inbox), or Fiori My Inbox |
| **SWI1** | Work item selection (overview of all) |
| **SWIA** | Work item admin (forward, restart, complete) |
| **SWI2_FREQ / SWI2_DURA** | Frequency / duration reports |
| **SWPR** | Restart workflows in error |
| **SWEL / SWELS** | Event trace (switch on/off) |
| **SWU3** | Workflow customizing check (auto-customizing) |
| **SWI5** | Workload by org unit |
| **SWWL** | Delete work items (test only) |

## 6. Useful SAP_WAPI FMs
`SAP_WAPI_START_WORKFLOW`, `SAP_WAPI_CREATE_EVENT`, `SAP_WAPI_READ_CONTAINER`, `SAP_WAPI_WORKITEM_COMPLETE`, `SAP_WAPI_DECISION_COMPLETE`, `SAP_WAPI_FORWARD_WORKITEM`, `SAP_WAPI_GET_WORKITEM_DETAIL`.

## 7. S/4HANA flexible workflow
Configure approval steps through Fiori apps ("Manage Workflows") for scenarios like PR/PO/supplier invoice approvals, with conditions and agents set by key users without SWDD coding. Classic workflow still runs underneath.

---

## Interview Q&A (basics)
**Q: How is a workflow triggered?**
A: Usually by an event linked to the workflow template as a triggering event (SWE2). Events are raised by the application (change documents, status changes, message control, or explicitly with SAP_WAPI_CREATE_EVENT / CL_SWF_EVT_EVENT). It can also be started directly with SAP_WAPI_START_WORKFLOW.

**Q: What is binding in workflow?**
A: Mapping data between containers: event → workflow, workflow → task, task → method, and back.

**Q: How do you find out why a workflow didn't start?**
A: Switch on the event trace (SWELS), perform the action, and check SWEL to see whether the event was raised and whether a receiver was found. Check the linkage is active in SWE2, and look in SWI1 for error work items.

**Q: What is a rule in workflow?**
A: A dynamic agent determination (PFAC), e.g. a function module that finds the requester's manager or an approver by amount.

**Q: Difference between possible, responsible and excluded agents?**
A: Possible agents are defined on the task (who may ever execute it). Responsible agents are on the step (who should execute this instance). Excluded agents are removed (e.g. the requester can't approve their own request). The work item goes to responsible ∩ possible − excluded.

**Q: How do you use an ABAP class in workflow instead of BOR?**
A: Implement the IF_WORKFLOW interface (BI_PERSISTENT~FIND_BY_LPOR / LPOR, BI_OBJECT methods), define events and methods in the class, and use the class in tasks with object category CL.

**Q: A work item is stuck in error. What do you do?**
A: Check the work item log in SWI1/SWIA (error message, container), fix the cause (agent, data, method error), then restart it via SWPR/SWIA.

---

## Deep dive (5+ years)

### Designing a custom approval workflow end-to-end
1. **Object**: an ABAP class implementing `IF_WORKFLOW` (BI_PERSISTENT~FIND_BY_LPOR / LPOR / REFRESH, BI_OBJECT~DEFAULT_ATTRIBUTE_VALUE / EXECUTE_DEFAULT_METHOD) with events (e.g. `CREATED`, `CHANGED`) and methods (`APPROVE`, `REJECT`, `GET_APPROVER`).
2. **Trigger**: raise the event in the application's save (`CL_SWF_EVT_EVENT=>raise_in_update_task` / `raise` before COMMIT, so the event is part of the SAP LUW and fires only if the document is saved).
3. **Template**: a loop over approval levels (multi-level approval by amount), a user decision step with outcomes Approve/Reject (plus mandatory rejection reason via a dialog), deadline monitoring (latest end → escalation to the manager), and parallel steps (a fork) for multiple approvers ("2 of 3 must approve").
4. **Agent determination**: a rule (FM or a BRF+ decision table) returning the agents based on org data (cost centre responsible, manager via HR org structure `RH_GET_LEADER` / OM relationships), with a **fallback agent** if no agent is found (avoid work items "without agent").
5. **Terminating events**: e.g. the document deleted/changed outside the workflow ends the pending work item.
6. **Notifications**: send mail steps, or extended notifications (SWN_SELSEN job, SWNCONFIG) for email alerts on new work items, with a link to the inbox.
7. **Status write-back**: a background method updates the document status (released/rejected) and the history table.

### Runtime internals & troubleshooting
- Workflow runs in the **WF-BATCH** user context for background steps. Missing authorisations of WF-BATCH or the wrong client setup = background steps in error. **SWU3** checks the configuration (RFC destination WORKFLOW_LOCAL_<client>).
- The event queue (SWEQADM) for high-volume events, to avoid overload: events are queued and delivered by a job.
- **Work item states**: Ready, Selected, Started, Committed, Completed, Error, Waiting, Logically deleted. Committed means the method was executed but is waiting for a confirmation or terminating event.
- Common issues:
  - No agent found → check the rule (simulate in PFAC), the org assignment, and the task's possible agents (a general task?).
  - Container binding errors after changing the template → a new **workflow version**. Running instances keep the old version, so be careful when changing active templates in production.
  - Events raised before COMMIT but the transaction rolled back (use update-task raising).
  - Infinite loops in the template (loop conditions).
- Tools: SWEL/SWELS (event trace), SWI1/SWIA (work item admin), SWPR/SWPC (restart after error / continue after system crash), SWI6 (workflows for an object), SWU_OBUF (refresh buffers after changes), SWUD (diagnosis).

### Modern workflow options
- **S/4 flexible workflow**: for PR/PO/supplier invoice/sales doc approvals, business users model steps, conditions and agents in the Fiori "Manage Workflows" apps. Extend with BADIs for custom conditions and agent determination (e.g. `MMPUR_WORKFLOW_AGENTS_V2`). The base is still classic workflow templates.
- **SAP Build Process Automation** (BTP) for side-by-side cross-system workflows, triggered via events/APIs from S/4.
- **My Inbox** (Fiori) as the unified inbox. Task-specific UI via the task's Fiori app / intent navigation (SWFVISU configuration).

## Senior interview Q&A
**Q: Design a three-level PO approval where the levels depend on the amount and the approvers come from the org structure.**
A: Use flexible workflow if it's an S/4 standard scenario, configuring the levels by amount conditions and agent rules (BADI for custom agents). Classic alternative: a class-based object with a release event, a template with a loop over levels, a rule for the agent (BRF+ table amount → level → org lookup of the manager), a user decision per level, deadline escalation, terminating events on PO change, and status write-back.

**Q: Work items are in error with "no agent found". How do you fix them and prevent it?**
A: Fix the rule result or the org data, then forward/restart via SWIA. Prevent with a fallback agent in the rule (e.g. a workflow admin group), monitoring of work items without agents, and checking that possible agents on the task (general task or roles) cover the rule result.

**Q: Why should events be raised in the update task?**
A: So the event is part of the same SAP LUW as the document change. If the save fails and rolls back, no workflow starts for a non-existent document change.

**Q: What happens to running workflow instances when you change and transport a template?**
A: A new version is created. Running instances continue with their old version (definition), and new instances use the new version. Breaking container or binding changes can still cause errors in old instances, so plan migration and clean-up.

**Q: How do users get email notifications for new work items?**
A: Extended notifications: configure SWNCONFIG (scenarios, categories, delivery schedules), schedule the SWN_SELSEN job, and set the SMTP configuration in SCOT. Users get emails with links to My Inbox or SAP GUI.

**Q: Flexible workflow vs classic workflow vs SAP Build Process Automation?**
A: Flexible workflow is for supported S/4 standard documents, configurable by key users. Classic workflow is for custom or unsupported objects and complex logic in S/4 on-prem. Build Process Automation is for cross-system or side-by-side processes with low-code forms, the clean-core preferred for new custom processes.
