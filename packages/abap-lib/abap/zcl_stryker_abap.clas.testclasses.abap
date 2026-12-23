* Copyright 2026 Tobias Hofmann
* SPDX-License-Identifier: Apache-2.0

CLASS ltcl_original DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS always_true FOR TESTING.
ENDCLASS.

CLASS ltcl_original IMPLEMENTATION.

  METHOD always_true.
    cl_abap_unit_assert=>assert_equals( exp = abap_true act = zcl_stryker_abap=>original( `M1` ) ).
    cl_abap_unit_assert=>assert_equals( exp = abap_true act = zcl_stryker_abap=>original( `` ) ).
  ENDMETHOD.

ENDCLASS.
