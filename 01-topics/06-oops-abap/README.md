# 06 · OOP in ABAP

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

**Four pillars:** encapsulation, inheritance, polymorphism, abstraction.
Classes are **local** (in a program) or **global** (SE24, `ZCL_...`).

---

## 1. Class definition & implementation
```abap
CLASS lcl_account DEFINITION.
  PUBLIC SECTION.
    CLASS-DATA gv_count TYPE i READ-ONLY.          " static attribute
    METHODS constructor IMPORTING iv_owner TYPE string.
    METHODS deposit     IMPORTING iv_amt TYPE p.
    METHODS get_balance RETURNING VALUE(rv_bal) TYPE p.
  PROTECTED SECTION.
    DATA mv_balance TYPE p DECIMALS 2.
  PRIVATE SECTION.
    DATA mv_owner TYPE string.
ENDCLASS.

CLASS lcl_account IMPLEMENTATION.
  METHOD constructor.
    mv_owner = iv_owner.
    gv_count += 1.
  ENDMETHOD.
  METHOD deposit.
    mv_balance += iv_amt.
  ENDMETHOD.
  METHOD get_balance.
    rv_bal = mv_balance.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA(lo_acc) = NEW lcl_account( iv_owner = 'Suman' ).   " or CREATE OBJECT
  lo_acc->deposit( 500 ).
  WRITE: / lo_acc->get_balance( ), lcl_account=>gv_count.
```
| Visibility | Accessible from |
|---|---|
| PUBLIC | Everywhere |
| PROTECTED | The class + subclasses |
| PRIVATE | The class only (+ friends) |

Instance components use `->`, static components use `=>`.

## 2. Constructors
- **Instance constructor** (`constructor`): runs on each object creation. It has only IMPORTING parameters and exceptions.
- **Static constructor** (`class_constructor`): runs once per internal session, before the first access to the class. It has no parameters.
- Inheritance order: static constructors run parent → child, and a subclass constructor must call `super->constructor( )`.

## 3. Inheritance & polymorphism
```abap
CLASS lcl_savings DEFINITION INHERITING FROM lcl_account.
  PUBLIC SECTION.
    METHODS deposit REDEFINITION.
ENDCLASS.
CLASS lcl_savings IMPLEMENTATION.
  METHOD deposit.
    super->deposit( iv_amt * '1.01' ).   " adds a 1% bonus
  ENDMETHOD.
ENDCLASS.

DATA lo_base TYPE REF TO lcl_account.
lo_base = NEW lcl_savings( iv_owner = 'X' ).   " upcast (narrowing cast) — always allowed
lo_base->deposit( 100 ).                      " calls lcl_savings->deposit → polymorphism

DATA lo_sav TYPE REF TO lcl_savings.
lo_sav ?= lo_base.                             " downcast (widening cast) — may raise CX_SY_MOVE_CAST_ERROR
```
- ABAP has **single inheritance** only. `FINAL` prevents inheritance or redefinition.
- You can't redefine a constructor or a static method.

## 4. Abstract classes vs interfaces
```abap
CLASS lcl_shape DEFINITION ABSTRACT.
  PUBLIC SECTION.
    METHODS area ABSTRACT RETURNING VALUE(rv) TYPE f.
ENDCLASS.

INTERFACE lif_printable.
  METHODS print.
ENDINTERFACE.

CLASS lcl_circle DEFINITION INHERITING FROM lcl_shape.
  PUBLIC SECTION.
    INTERFACES lif_printable.
    ALIASES print FOR lif_printable~print.
    METHODS area REDEFINITION.
ENDCLASS.
```
| | Abstract class | Interface |
|---|---|---|
| Implementation | Can have concrete methods | Declarations only (default methods are not in classic ABAP) |
| Instantiation | No | No |
| Multiple | One parent only | A class can implement many |
| Attributes | Any | Constants / attributes allowed |

## 5. Events
```abap
CLASS lcl_order DEFINITION.
  PUBLIC SECTION.
    EVENTS order_created EXPORTING VALUE(ev_vbeln) TYPE vbeln.
    METHODS create.
ENDCLASS.
CLASS lcl_handler DEFINITION.
  PUBLIC SECTION.
    METHODS on_created FOR EVENT order_created OF lcl_order IMPORTING ev_vbeln.
ENDCLASS.
" ...
SET HANDLER lo_handler->on_created FOR lo_order.
" inside create: RAISE EVENT order_created EXPORTING ev_vbeln = lv_vbeln.
```

## 6. Class-based exceptions
| Superclass | Checked? |
|---|---|
| `CX_STATIC_CHECK` | Must be declared in RAISING or handled (checked at syntax check) |
| `CX_DYNAMIC_CHECK` | Checked at runtime only (e.g. CX_SY_ZERODIVIDE) |
| `CX_NO_CHECK` | Never declared (system/resource errors) |

```abap
TRY.
    lv_res = lv_a / lv_b.
  CATCH cx_sy_zerodivide INTO DATA(lx_div).
    MESSAGE lx_div->get_text( ) TYPE 'I'.
  CLEANUP.
    " runs if the exception is propagated out
ENDTRY.

" Raising a custom one
RAISE EXCEPTION TYPE zcx_order_error EXPORTING textid = zcx_order_error=>not_found.
```

## 7. Design patterns asked in interviews
**Singleton**: only one instance.
```abap
CLASS lcl_config DEFINITION CREATE PRIVATE.
  PUBLIC SECTION.
    CLASS-METHODS get_instance RETURNING VALUE(ro) TYPE REF TO lcl_config.
  PRIVATE SECTION.
    CLASS-DATA go_inst TYPE REF TO lcl_config.
ENDCLASS.
CLASS lcl_config IMPLEMENTATION.
  METHOD get_instance.
    IF go_inst IS NOT BOUND.
      go_inst = NEW #( ).
    ENDIF.
    ro = go_inst.
  ENDMETHOD.
ENDCLASS.
```
**Factory**: a static method decides which subclass to instantiate based on input (e.g. a document type).
Others worth naming: MVC (in Web Dynpro/BSP), Observer (ABAP events), Persistent objects.

## 8. Other keywords
- `FRIENDS`: grants another class access to private/protected components.
- `ME`: self reference. `SUPER`: parent implementation.
- `CREATE PUBLIC | PROTECTED | PRIVATE`: who can instantiate.
- `IS BOUND`, `IS INSTANCE OF`, `CAST #( )`.

---

## Interview Q&A
**Q: Why use OO ABAP over procedural?**
A: Encapsulation (controlled access), reuse through inheritance and interfaces, polymorphism, better exception handling, and it's required for modern frameworks (ALV OO, BADIs, RAP, unit testing).

**Q: Narrowing vs widening cast?**
A: Narrowing (upcast) assigns a subclass reference to a superclass reference, and it's always safe (`=`). Widening (downcast) goes from a superclass ref to a subclass ref and needs `?=` or CAST. It can fail with CX_SY_MOVE_CAST_ERROR.

**Q: Can you instantiate an abstract class?**
A: No, only its concrete subclasses. You can declare references of the abstract type, though.

**Q: Static vs instance constructor?**
A: Static runs once per class per session, with no parameters. Instance runs on each NEW/CREATE OBJECT and can have importing parameters.

**Q: How are BADIs related to OO?**
A: A BADI is defined by an interface. Your implementation is a class implementing that interface, and SAP calls its methods at the enhancement point.

**Q: What is the use of the FRIENDS addition?**
A: It lets a specified class access the private and protected components of the granting class, e.g. for unit-test classes.

**Q: Explain CX_STATIC_CHECK vs CX_DYNAMIC_CHECK.**
A: Static must be handled or declared in the RAISING clause, and the syntax check enforces it. Dynamic is checked only at runtime, used for errors the caller can usually prevent (division by zero).
