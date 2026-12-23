"! <p class="shorttext synchronized">stryker-abap: switch points for mutation testing</p>
"! stryker-abap builds every ABAP mutant into the code as a switch point:
"! <pre>IF zcl_stryker_abap=&gt;original( 'M17' ) = abap_true.
"!   " original statement
"! ELSE.
"!   " mutated statement
"! ENDIF.</pre>
"! original( ) always returns abap_true, so the code behaves unchanged on any system.
"! After transpiling, stryker-abap replaces the call with a literal that Stryker mutates.
CLASS zcl_stryker_abap DEFINITION
  PUBLIC
  FINAL
  CREATE PRIVATE.

  " Copyright 2026 Tobias Hofmann
  " SPDX-License-Identifier: Apache-2.0
  PUBLIC SECTION.
    "! <p class="shorttext synchronized">Is the original branch of the switch point active?</p>
    "! @parameter iv_id | Mutant ID of the switch point
    "! @parameter rv_original | Always abap_true
    CLASS-METHODS original
      IMPORTING
        iv_id              TYPE string
      RETURNING
        VALUE(rv_original) TYPE abap_bool.
ENDCLASS.


CLASS zcl_stryker_abap IMPLEMENTATION.

  METHOD original.
    rv_original = abap_true.
  ENDMETHOD.

ENDCLASS.
