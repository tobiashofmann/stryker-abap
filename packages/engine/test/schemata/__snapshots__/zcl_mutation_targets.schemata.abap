"! <p class="shorttext synchronized">Mutation testing: target methods per mutator</p>
"! Each method represents the UNMUTATED behaviour of exactly one mutator.
"! The mapping mutator -> method is in mutator_mapping.md.
"!
"! Prerequisites:
"! - ABAP 7.55 or later (PCRE regex, contains( ... pcre = ... ))
"! - Standard ABAP (not ABAP Cloud: SFLIGHT, AUTHORITY-CHECK, COMMIT WORK)
"! - Demo tables SCARR, SPFLI, SFLIGHT (the tests use SQL test doubles,
"!   real data is not needed)
CLASS zcl_mutation_targets DEFINITION
  PUBLIC
  CREATE PUBLIC.

  PUBLIC SECTION.

    TYPES ty_code TYPE c LENGTH 1.
    TYPES tt_integers TYPE STANDARD TABLE OF i WITH EMPTY KEY.
    TYPES tt_int_range TYPE RANGE OF i.
    TYPES: BEGIN OF ty_item,
             category TYPE ty_code,
             value    TYPE i,
           END OF ty_item.
    TYPES tt_items        TYPE STANDARD TABLE OF ty_item WITH EMPTY KEY.
    TYPES tt_items_keyed  TYPE STANDARD TABLE OF ty_item WITH NON-UNIQUE KEY category.
    TYPES tt_items_sorted TYPE SORTED TABLE OF ty_item WITH NON-UNIQUE KEY category.
    TYPES: BEGIN OF ty_item_ext,
             cat    TYPE ty_code,
             amount TYPE i,
           END OF ty_item_ext.
    TYPES ty_price   TYPE sflight-price.
    TYPES tt_prices  TYPE STANDARD TABLE OF ty_price WITH EMPTY KEY.
    TYPES tt_carrids TYPE STANDARD TABLE OF s_carr_id WITH EMPTY KEY.

    " ------------------------------------------------------------------
    " A) Arithmetic
    " ------------------------------------------------------------------
    METHODS:
      arith_addition       IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_subtraction    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_multiplication IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_division       IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_modulo         IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_div            IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      arith_power          IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " B) Assignments
    " ------------------------------------------------------------------
    METHODS:
      assign_add_operator       IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_subtract_operator  IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_multiply_operator  IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_divide_operator    IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_add_statement      IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_subtract_statement IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_multiply_statement IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      assign_divide_statement   IMPORTING iv_start TYPE i iv_value TYPE i RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " C) Unary, numeric literals, rounding
    " ------------------------------------------------------------------
    METHODS:
      unary_minus    IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      literal_zero   IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      literal_number IMPORTING iv_net TYPE decfloat34 RETURNING VALUE(rv_result) TYPE decfloat34,
      round_ceil     IMPORTING iv_value TYPE decfloat34 RETURNING VALUE(rv_result) TYPE decfloat34,
      round_floor    IMPORTING iv_value TYPE decfloat34 RETURNING VALUE(rv_result) TYPE decfloat34,
      round_round    IMPORTING iv_value TYPE decfloat34 RETURNING VALUE(rv_result) TYPE decfloat34.

    " ------------------------------------------------------------------
    " D) Boolean literals and functions
    " ------------------------------------------------------------------
    METHODS:
      bool_true_literal  RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_false_literal RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_char_x        RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_char_space    RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_not_removal   IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_xsdbool       IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      bool_boolc         IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " E) Comparison operators (symbol and keyword form)
    " ------------------------------------------------------------------
    METHODS:
      eq_less_than     IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_less_equal    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_greater_than  IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_greater_equal IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_equal         IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_not_equal     IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_lt_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_le_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_gt_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_ge_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_eq_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      eq_ne_keyword    IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " F) Logical operators
    " ------------------------------------------------------------------
    METHODS:
      logic_and   IMPORTING iv_a TYPE abap_bool iv_b TYPE abap_bool RETURNING VALUE(rv_result) TYPE abap_bool,
      logic_or    IMPORTING iv_a TYPE abap_bool iv_b TYPE abap_bool RETURNING VALUE(rv_result) TYPE abap_bool,
      logic_equiv IMPORTING iv_a TYPE abap_bool iv_b TYPE abap_bool RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " G) Blocks
    " ------------------------------------------------------------------
    METHODS:
      block_method_body IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      block_if          IMPORTING iv_flag TYPE abap_bool RETURNING VALUE(rv_result) TYPE i,
      block_loop        IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE i,
      block_do          IMPORTING iv_step TYPE i RETURNING VALUE(rv_result) TYPE i,
      block_while       IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " H) Conditions
    " ------------------------------------------------------------------
    METHODS:
      cond_if         IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      cond_elseif     IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      cond_while      IMPORTING iv_limit TYPE i RETURNING VALUE(rv_result) TYPE i,
      cond_operator   IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      cond_loop_where IMPORTING it_items TYPE tt_items iv_category TYPE ty_code
                      RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " I) Flow control, loop boundaries, CASE/SWITCH, exceptions
    " ------------------------------------------------------------------
    METHODS:
      flow_exit          IMPORTING it_values TYPE tt_integers iv_limit TYPE i RETURNING VALUE(rv_result) TYPE i,
      flow_continue      IMPORTING it_values TYPE tt_integers iv_limit TYPE i RETURNING VALUE(rv_result) TYPE i,
      flow_check         IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      flow_return        IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i,
      loop_do_times      IMPORTING iv_times TYPE i RETURNING VALUE(rv_result) TYPE i,
      loop_from_to       IMPORTING it_values TYPE tt_integers iv_from TYPE i iv_to TYPE i
                         RETURNING VALUE(rv_result) TYPE i,
      case_when          IMPORTING iv_code TYPE ty_code RETURNING VALUE(rv_result) TYPE i,
      switch_operator    IMPORTING iv_code TYPE ty_code RETURNING VALUE(rv_result) TYPE i,
      exc_raise          IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i
                         RAISING   cx_parameter_invalid_range,
      exc_catch_specific IMPORTING iv_divisor TYPE i RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " J) Initial, reference, parameter and sy-subrc checks
    " ------------------------------------------------------------------
    METHODS:
      init_is_initial       IMPORTING iv_value TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      init_is_not_initial   IMPORTING iv_value TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      ref_is_bound          IMPORTING ir_value TYPE REF TO i RETURNING VALUE(rv_result) TYPE i,
      ref_is_not_bound      IMPORTING ir_value TYPE REF TO i RETURNING VALUE(rv_result) TYPE i,
      fs_is_assigned        IMPORTING it_values TYPE tt_integers iv_index TYPE i RETURNING VALUE(rv_result) TYPE i,
      fs_is_not_assigned    IMPORTING it_values TYPE tt_integers iv_index TYPE i RETURNING VALUE(rv_result) TYPE i,
      param_is_supplied     IMPORTING iv_value TYPE i OPTIONAL RETURNING VALUE(rv_result) TYPE abap_bool,
      param_is_not_supplied IMPORTING iv_value TYPE i OPTIONAL RETURNING VALUE(rv_result) TYPE abap_bool,
      subrc_equal_zero      IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      subrc_not_equal_zero  IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " K) Intervals and range tables
    " ------------------------------------------------------------------
    METHODS:
      interval_between     IMPORTING iv_value TYPE i iv_low TYPE i iv_high TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      interval_not_between IMPORTING iv_value TYPE i iv_low TYPE i iv_high TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      range_in             IMPORTING iv_value TYPE i it_range TYPE tt_int_range RETURNING VALUE(rv_result) TYPE abap_bool,
      range_not_in         IMPORTING iv_value TYPE i it_range TYPE tt_int_range RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " L) String literals
    " ------------------------------------------------------------------
    METHODS:
      str_text_literal   RETURNING VALUE(rv_result) TYPE string,
      str_string_literal RETURNING VALUE(rv_result) TYPE string,
      str_empty_literal  IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      str_template       IMPORTING iv_name TYPE string RETURNING VALUE(rv_result) TYPE string.

    " ------------------------------------------------------------------
    " M) Built-in functions (method expression) and string functions
    " ------------------------------------------------------------------
    METHODS:
      meth_to_upper         IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      meth_to_lower         IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      meth_substring        IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      meth_reverse          IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      meth_nmin             IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      meth_nmax             IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv_result) TYPE i,
      strf_condense         IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_shift_left       IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_shift_right      IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_substring_before IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_substring_after  IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_translate_upper  IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_translate_lower  IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_replace_all      IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_replace_first    IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string,
      strf_strlen           IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " N) String comparison operators and patterns
    " ------------------------------------------------------------------
    METHODS:
      strcmp_co           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_cn           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_ca           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_na           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_cs           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_ns           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_cp           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      strcmp_np           IMPORTING iv_text TYPE string iv_operand TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      pattern_starts_with IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      pattern_ends_with   IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool.

    " ------------------------------------------------------------------
    " O) Regular expressions (PCRE)
    " ------------------------------------------------------------------
    METHODS:
      regex_anchor_start          IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_anchor_end            IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_char_class            IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_negated_char_class    IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_digit                 IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_non_digit             IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_whitespace            IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_non_whitespace        IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_word_char             IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_non_word_char         IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_optional   IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_star       IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_plus       IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_range      IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_lazy       IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_quantifier_possessive IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_lookahead             IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_negative_lookahead    IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_lookbehind            IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_negative_lookbehind   IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_unicode_property      IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE abap_bool,
      regex_find_statement        IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE i,
      regex_replace_statement     IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string.

    " ------------------------------------------------------------------
    " P) Internal tables, structures, constructor expressions
    " ------------------------------------------------------------------
    METHODS:
      array_value_constructor    RETURNING VALUE(rv_result) TYPE tt_integers,
      struct_value_constructor   RETURNING VALUE(rv_result) TYPE ty_item,
      meth_filter                IMPORTING it_items TYPE tt_items_sorted iv_category TYPE ty_code
                                 RETURNING VALUE(rv_result) TYPE tt_items_sorted,
      itab_sort_ascending        IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_sort_descending       IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_read_binary_search    IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      itab_first_line            IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE i,
      itab_last_line             IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE i,
      itab_line_exists           IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      itab_not_line_exists       IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE abap_bool,
      itab_append                IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_insert_index_1        IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_insert                IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_collect               IMPORTING it_items TYPE tt_items_keyed is_item TYPE ty_item
                                 RETURNING VALUE(rv_result) TYPE tt_items_keyed,
      itab_modify                IMPORTING it_values TYPE tt_integers iv_index TYPE i iv_value TYPE i
                                 RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_delete                IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE tt_integers,
      itab_delete_adj_duplicates IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE tt_integers,
      texpr_optional             IMPORTING it_values TYPE tt_integers iv_index TYPE i RETURNING VALUE(rv_result) TYPE i,
      texpr_default              IMPORTING it_values TYPE tt_integers iv_index TYPE i RETURNING VALUE(rv_result) TYPE i,
      ctor_value_base            IMPORTING it_values TYPE tt_integers iv_value TYPE i RETURNING VALUE(rv_result) TYPE tt_integers,
      ctor_corresponding_mapping IMPORTING is_item TYPE ty_item RETURNING VALUE(rv_result) TYPE ty_item_ext,
      ctor_reduce_sum            IMPORTING it_values TYPE tt_integers RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " Q) Open SQL
    " ------------------------------------------------------------------
    METHODS:
      sql_where_and           IMPORTING iv_carrid TYPE s_carr_id iv_connid TYPE s_conn_id RETURNING VALUE(rv_result) TYPE i,
      sql_where_or            IMPORTING iv_carrid_1 TYPE s_carr_id iv_carrid_2 TYPE s_carr_id RETURNING VALUE(rv_result) TYPE i,
      sql_where_comparison    IMPORTING iv_min_price TYPE ty_price RETURNING VALUE(rv_result) TYPE i,
      sql_select_single       IMPORTING iv_carrid TYPE s_carr_id RETURNING VALUE(rv_result) TYPE s_carrname,
      sql_up_to_rows          RETURNING VALUE(rv_result) TYPE i,
      sql_distinct            RETURNING VALUE(rv_result) TYPE i,
      sql_order_by_ascending  RETURNING VALUE(rv_result) TYPE tt_prices,
      sql_order_by_descending RETURNING VALUE(rv_result) TYPE tt_prices,
      sql_sum                 IMPORTING iv_carrid TYPE s_carr_id RETURNING VALUE(rv_result) TYPE i,
      sql_count               IMPORTING iv_carrid TYPE s_carr_id RETURNING VALUE(rv_result) TYPE i,
      sql_min                 RETURNING VALUE(rv_result) TYPE ty_price,
      sql_max                 RETURNING VALUE(rv_result) TYPE ty_price,
      sql_inner_join          RETURNING VALUE(rv_result) TYPE i,
      sql_left_outer_join     RETURNING VALUE(rv_result) TYPE i,
      sql_for_all_entries     IMPORTING it_carrids TYPE tt_carrids RETURNING VALUE(rv_result) TYPE i.

    " ------------------------------------------------------------------
    " R) Authorisations and side effects
    " ------------------------------------------------------------------
    METHODS:
      auth_check     IMPORTING iv_carrid TYPE s_carr_id iv_user TYPE syuname DEFAULT sy-uname
                     RETURNING VALUE(rv_result) TYPE abap_bool,
      tx_commit,
      tx_rollback,
      msg_type_error RETURNING VALUE(rv_result) TYPE symsgty.

  PROTECTED SECTION.
    "! Wraps COMMIT WORK so that tests can count the call with a test double
    METHODS do_commit.
    "! Wraps ROLLBACK WORK so that tests can count the call with a test double
    METHODS do_rollback.

  PRIVATE SECTION.
ENDCLASS.



CLASS zcl_mutation_targets IMPLEMENTATION.

  " ====================================================================
  " A) Arithmetic
  " ====================================================================
  METHOD arith_addition.
    IF zcl_stryker_abap=>original( '7550f4c2e983' ) = abap_true.
    IF zcl_stryker_abap=>original( '9234229dbb75' ) = abap_true.
    rv_result = iv_a + iv_b.
    ELSE.
    rv_result = iv_a - iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_subtraction.
    IF zcl_stryker_abap=>original( '3511ba816a42' ) = abap_true.
    IF zcl_stryker_abap=>original( '777d72cc7788' ) = abap_true.
    rv_result = iv_a - iv_b.
    ELSE.
    rv_result = iv_a + iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_multiplication.
    IF zcl_stryker_abap=>original( '6852985e4b58' ) = abap_true.
    IF zcl_stryker_abap=>original( '64665964fd52' ) = abap_true.
    rv_result = iv_a * iv_b.
    ELSE.
    rv_result = iv_a / iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_division.
    IF zcl_stryker_abap=>original( 'a9c2d5363ecd' ) = abap_true.
    IF zcl_stryker_abap=>original( '9aea84b285e3' ) = abap_true.
    rv_result = iv_a / iv_b.
    ELSE.
    rv_result = iv_a * iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_modulo.
    IF zcl_stryker_abap=>original( '5a73a894abc4' ) = abap_true.
    IF zcl_stryker_abap=>original( '9798e34f87d9' ) = abap_true.
    IF zcl_stryker_abap=>original( '9798ab487a3e' ) = abap_true.
    rv_result = iv_a MOD iv_b.
    ELSE.
    rv_result = iv_a * iv_b.
    ENDIF.
    ELSE.
    rv_result = iv_a DIV iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_div.
    IF zcl_stryker_abap=>original( '3b8616482e2d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f35ae2b8fb2f' ) = abap_true.
    IF zcl_stryker_abap=>original( '77863c3f82e3' ) = abap_true.
    rv_result = iv_a DIV iv_b.
    ELSE.
    rv_result = iv_a MOD iv_b.
    ENDIF.
    ELSE.
    rv_result = iv_a / iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD arith_power.
    IF zcl_stryker_abap=>original( 'cf8e7cba3186' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dce3a174f19f' ) = abap_true.
    rv_result = iv_a ** iv_b.
    ELSE.
    rv_result = iv_a * iv_b.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " B) Assignments
  " ====================================================================
  METHOD assign_add_operator.
    IF zcl_stryker_abap=>original( '20a1974b017b' ) = abap_true.
    IF zcl_stryker_abap=>original( '87424a9e73a5' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '32af615580d7' ) = abap_true.
    rv_result += iv_value.
    ELSE.
    rv_result -= iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_subtract_operator.
    IF zcl_stryker_abap=>original( '51b38b5bdd14' ) = abap_true.
    IF zcl_stryker_abap=>original( '7c5899e154c2' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '2f16627efd68' ) = abap_true.
    rv_result -= iv_value.
    ELSE.
    rv_result += iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_multiply_operator.
    IF zcl_stryker_abap=>original( '3eda4059b313' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ff59b6b237d3' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'f4429523a360' ) = abap_true.
    rv_result *= iv_value.
    ELSE.
    rv_result /= iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_divide_operator.
    IF zcl_stryker_abap=>original( '68f0823c98ce' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bfc877422bf6' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '367d3912688e' ) = abap_true.
    rv_result /= iv_value.
    ELSE.
    rv_result *= iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_add_statement.
    IF zcl_stryker_abap=>original( '530cc35bf2d0' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c626d432b9df' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '76372342554b' ) = abap_true.
    ADD iv_value TO rv_result.
    ELSE.
    SUBTRACT iv_value FROM rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_subtract_statement.
    IF zcl_stryker_abap=>original( '337fac1f96b3' ) = abap_true.
    IF zcl_stryker_abap=>original( '3c2347126442' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'f206c7e04c27' ) = abap_true.
    SUBTRACT iv_value FROM rv_result.
    ELSE.
    ADD iv_value TO rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_multiply_statement.
    IF zcl_stryker_abap=>original( 'd59bc8b93107' ) = abap_true.
    IF zcl_stryker_abap=>original( '73a8a9f88c8d' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '1fc8873db3bd' ) = abap_true.
    MULTIPLY rv_result BY iv_value.
    ELSE.
    DIVIDE rv_result BY iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD assign_divide_statement.
    IF zcl_stryker_abap=>original( '736101b30fef' ) = abap_true.
    IF zcl_stryker_abap=>original( '5a1915cb8e40' ) = abap_true.
    rv_result = iv_start.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '5528e6edf313' ) = abap_true.
    DIVIDE rv_result BY iv_value.
    ELSE.
    MULTIPLY rv_result BY iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " C) Unary, numeric literals, rounding
  " ====================================================================
  METHOD unary_minus.
    IF zcl_stryker_abap=>original( 'f65f4f5d4c76' ) = abap_true.
    IF zcl_stryker_abap=>original( '0eb1ee2b58c3' ) = abap_true.
    rv_result = - iv_value.
    ELSE.
    rv_result =  iv_value.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD literal_zero.
    IF zcl_stryker_abap=>original( '186478028d99' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e0691acaa7e6' ) = abap_true.
    IF zcl_stryker_abap=>original( '8baa8af2764d' ) = abap_true.
    IF zcl_stryker_abap=>original( '6f2b85b344d4' ) = abap_true.
    IF zcl_stryker_abap=>original( '1080e07e0ec1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd8d4853f8c6f' ) = abap_true.
    IF iv_value > 0.
      IF zcl_stryker_abap=>original( 'f3e183d30fb6' ) = abap_true.
      IF zcl_stryker_abap=>original( 'fc4e431e2465' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value > 1.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value <= 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value >= 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD literal_number.
    IF zcl_stryker_abap=>original( '5323d75ee0d9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f7c1ab10d2fc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f44c726638b9' ) = abap_true.
    IF zcl_stryker_abap=>original( '13cc91cc19b8' ) = abap_true.
    IF zcl_stryker_abap=>original( '23002ab6003c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c3e58348596a' ) = abap_true.
    IF zcl_stryker_abap=>original( '4d896402aef0' ) = abap_true.
    rv_result = iv_net * 19 / 100.
    ELSE.
    rv_result = iv_net * 19 / 101.
    ENDIF.
    ELSE.
    rv_result = iv_net * 19 / 99.
    ENDIF.
    ELSE.
    rv_result = iv_net * 19 * 100.
    ENDIF.
    ELSE.
    rv_result = iv_net * 20 / 100.
    ENDIF.
    ELSE.
    rv_result = iv_net * 18 / 100.
    ENDIF.
    ELSE.
    rv_result = iv_net / 19 / 100.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD round_ceil.
    IF zcl_stryker_abap=>original( 'e59ad596ddaf' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bf691ed75759' ) = abap_true.
    rv_result = ceil( iv_value ).
    ELSE.
    rv_result = floor( iv_value ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD round_floor.
    IF zcl_stryker_abap=>original( '30dab48f59db' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e25884075bd9' ) = abap_true.
    rv_result = floor( iv_value ).
    ELSE.
    rv_result = ceil( iv_value ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD round_round.
    IF zcl_stryker_abap=>original( 'ccaf50398f15' ) = abap_true.
    IF zcl_stryker_abap=>original( '5a9adf537e27' ) = abap_true.
    IF zcl_stryker_abap=>original( '03d3a29d58ad' ) = abap_true.
    IF zcl_stryker_abap=>original( '93191bd53569' ) = abap_true.
    rv_result = round( val = iv_value dec = 0 mode = cl_abap_math=>round_half_up ).
    ELSE.
    rv_result = round( val = iv_value dec = 0 mode = cl_abap_math=>round_half_down ).
    ENDIF.
    ELSE.
    rv_result = round( val = iv_value dec = 1 mode = cl_abap_math=>round_half_up ).
    ENDIF.
    ELSE.
    rv_result = trunc( iv_value ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " D) Boolean literals and functions
  " ====================================================================
  METHOD bool_true_literal.
    IF zcl_stryker_abap=>original( '769e5b4c7978' ) = abap_true.
    IF zcl_stryker_abap=>original( '2c99ba1bc4e6' ) = abap_true.
    rv_result = abap_true.
    ELSE.
    rv_result = abap_false.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_false_literal.
    IF zcl_stryker_abap=>original( '7edcd537a99a' ) = abap_true.
    IF zcl_stryker_abap=>original( '94a770b23e09' ) = abap_true.
    rv_result = abap_false.
    ELSE.
    rv_result = abap_true.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_char_x.
    IF zcl_stryker_abap=>original( '23f9bc463259' ) = abap_true.
    IF zcl_stryker_abap=>original( '0132f75e0f6e' ) = abap_true.
    rv_result = 'X'.
    ELSE.
    rv_result = ' '.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_char_space.
    IF zcl_stryker_abap=>original( '1faca9d66f7f' ) = abap_true.
    IF zcl_stryker_abap=>original( '200be906ab0d' ) = abap_true.
    rv_result = ' '.
    ELSE.
    rv_result = 'X'.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_not_removal.
    IF zcl_stryker_abap=>original( '1a651ee90f97' ) = abap_true.
    IF zcl_stryker_abap=>original( '146ebfd6f516' ) = abap_true.
    IF zcl_stryker_abap=>original( '57df5767a183' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f10c85ea0cdc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd99319370b8e' ) = abap_true.
    IF NOT ( iv_a = iv_b ).
      IF zcl_stryker_abap=>original( 'cb03a63d137f' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b320528c4cda' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF NOT ( iv_a <> iv_b ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF  ( iv_a = iv_b ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_xsdbool.
    IF zcl_stryker_abap=>original( 'b232420f6f52' ) = abap_true.
    IF zcl_stryker_abap=>original( '84407254ab2b' ) = abap_true.
    IF zcl_stryker_abap=>original( '0306afdc1600' ) = abap_true.
    rv_result = xsdbool( iv_a > iv_b ).
    ELSE.
    rv_result = xsdbool( iv_a <= iv_b ).
    ENDIF.
    ELSE.
    rv_result = xsdbool( iv_a >= iv_b ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD bool_boolc.
    IF zcl_stryker_abap=>original( 'bdbbb3030a3c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a60a68511183' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ba58b8c63757' ) = abap_true.
    rv_result = boolc( iv_a > iv_b ).
    ELSE.
    rv_result = boolc( iv_a <= iv_b ).
    ENDIF.
    ELSE.
    rv_result = boolc( iv_a >= iv_b ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " E) Comparison operators
  " ====================================================================
  METHOD eq_less_than.
    IF zcl_stryker_abap=>original( '0af782717771' ) = abap_true.
    IF zcl_stryker_abap=>original( '80ae557b1ee5' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fb5ad269508b' ) = abap_true.
    IF zcl_stryker_abap=>original( '1c089998c9d3' ) = abap_true.
    IF zcl_stryker_abap=>original( '4cb1aa7986fa' ) = abap_true.
    IF iv_a < iv_b.
      IF zcl_stryker_abap=>original( 'd34150110203' ) = abap_true.
      IF zcl_stryker_abap=>original( '2d853b55586e' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a >= iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <= iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_less_equal.
    IF zcl_stryker_abap=>original( '71b87153ffcf' ) = abap_true.
    IF zcl_stryker_abap=>original( '5fee923e8fff' ) = abap_true.
    IF zcl_stryker_abap=>original( '83b8fe88490a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a12374617115' ) = abap_true.
    IF zcl_stryker_abap=>original( '6436e8eca60a' ) = abap_true.
    IF iv_a <= iv_b.
      IF zcl_stryker_abap=>original( '865fd5f6889e' ) = abap_true.
      IF zcl_stryker_abap=>original( 'da14a6ba0e53' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a > iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a < iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_greater_than.
    IF zcl_stryker_abap=>original( '808360adc662' ) = abap_true.
    IF zcl_stryker_abap=>original( '3dad7664369f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd21f7d4899f9' ) = abap_true.
    IF zcl_stryker_abap=>original( '5755c4de8d42' ) = abap_true.
    IF zcl_stryker_abap=>original( '77a58f774612' ) = abap_true.
    IF iv_a > iv_b.
      IF zcl_stryker_abap=>original( 'ad907250e368' ) = abap_true.
      IF zcl_stryker_abap=>original( 'e4cc9d88378b' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <= iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a >= iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_greater_equal.
    IF zcl_stryker_abap=>original( '427d550c24fd' ) = abap_true.
    IF zcl_stryker_abap=>original( '985adcc2fc07' ) = abap_true.
    IF zcl_stryker_abap=>original( '3516a6c7970f' ) = abap_true.
    IF zcl_stryker_abap=>original( '1d5456b442db' ) = abap_true.
    IF zcl_stryker_abap=>original( '6967c520e4f9' ) = abap_true.
    IF iv_a >= iv_b.
      IF zcl_stryker_abap=>original( '2cfaa3ba4c9e' ) = abap_true.
      IF zcl_stryker_abap=>original( '99083e338e28' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a < iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a > iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_equal.
    IF zcl_stryker_abap=>original( 'c8e23befdf57' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dee7b1a73943' ) = abap_true.
    IF zcl_stryker_abap=>original( '7ba375882bef' ) = abap_true.
    IF zcl_stryker_abap=>original( 'db87e9a777f3' ) = abap_true.
    IF iv_a = iv_b.
      IF zcl_stryker_abap=>original( '9b6faa7ce2c0' ) = abap_true.
      IF zcl_stryker_abap=>original( 'c8652aefa338' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <> iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_not_equal.
    IF zcl_stryker_abap=>original( '5d890bf1bd63' ) = abap_true.
    IF zcl_stryker_abap=>original( '52e7bba0bdc9' ) = abap_true.
    IF zcl_stryker_abap=>original( '64d44ad96676' ) = abap_true.
    IF zcl_stryker_abap=>original( '028f355f6bf6' ) = abap_true.
    IF iv_a <> iv_b.
      IF zcl_stryker_abap=>original( '07ad3e8f22b9' ) = abap_true.
      IF zcl_stryker_abap=>original( '85c162f4897f' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_lt_keyword.
    IF zcl_stryker_abap=>original( '21f579f8f45a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ec6f45dbb6c1' ) = abap_true.
    IF zcl_stryker_abap=>original( '0c0a7625df10' ) = abap_true.
    IF zcl_stryker_abap=>original( '6045e79162b6' ) = abap_true.
    IF zcl_stryker_abap=>original( 'db61d54e9c01' ) = abap_true.
    IF iv_a LT iv_b.
      IF zcl_stryker_abap=>original( 'b74f0ee8723b' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bb817cbf0ccf' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a GE iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a LE iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_le_keyword.
    IF zcl_stryker_abap=>original( '4992585b2517' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f1d32de095eb' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cc1b3c5c394a' ) = abap_true.
    IF zcl_stryker_abap=>original( '1d2543347ac6' ) = abap_true.
    IF zcl_stryker_abap=>original( '7484f39c131f' ) = abap_true.
    IF iv_a LE iv_b.
      IF zcl_stryker_abap=>original( '060bb0dc6734' ) = abap_true.
      IF zcl_stryker_abap=>original( '849eff4f7c02' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a GT iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a LT iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_gt_keyword.
    IF zcl_stryker_abap=>original( '8c2dd466e605' ) = abap_true.
    IF zcl_stryker_abap=>original( '72457bb3d0a9' ) = abap_true.
    IF zcl_stryker_abap=>original( '0e2684376331' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a6d945cc83de' ) = abap_true.
    IF zcl_stryker_abap=>original( '63bc7d8a3929' ) = abap_true.
    IF iv_a GT iv_b.
      IF zcl_stryker_abap=>original( 'adaf44c2e431' ) = abap_true.
      IF zcl_stryker_abap=>original( '73aaa83287bf' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a LE iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a GE iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_ge_keyword.
    IF zcl_stryker_abap=>original( '670908b617bb' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b5f20f70c64f' ) = abap_true.
    IF zcl_stryker_abap=>original( '4db99e7e1eb0' ) = abap_true.
    IF zcl_stryker_abap=>original( '610a478023a6' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd548768a648e' ) = abap_true.
    IF iv_a GE iv_b.
      IF zcl_stryker_abap=>original( '7defe2d9e29f' ) = abap_true.
      IF zcl_stryker_abap=>original( 'c659a788a0e8' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a LT iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a GT iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_eq_keyword.
    IF zcl_stryker_abap=>original( 'e82b63bfa610' ) = abap_true.
    IF zcl_stryker_abap=>original( '02515fa2b539' ) = abap_true.
    IF zcl_stryker_abap=>original( '6c09bc23351b' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c313d87d4262' ) = abap_true.
    IF iv_a EQ iv_b.
      IF zcl_stryker_abap=>original( '0ec5107c6d89' ) = abap_true.
      IF zcl_stryker_abap=>original( 'ec8096206a7b' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a NE iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD eq_ne_keyword.
    IF zcl_stryker_abap=>original( 'c6fd1a8b4f3b' ) = abap_true.
    IF zcl_stryker_abap=>original( '755e062e28f4' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c0adb2a4400a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bb323eab28e0' ) = abap_true.
    IF iv_a NE iv_b.
      IF zcl_stryker_abap=>original( '406bd01243d3' ) = abap_true.
      IF zcl_stryker_abap=>original( '03c559971205' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a EQ iv_b.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " F) Logical operators
  " ====================================================================
  METHOD logic_and.
    IF zcl_stryker_abap=>original( '6c6f819f73ea' ) = abap_true.
    IF zcl_stryker_abap=>original( '713daa4c750e' ) = abap_true.
    IF zcl_stryker_abap=>original( '984405a52b2a' ) = abap_true.
    IF zcl_stryker_abap=>original( '24bb80330238' ) = abap_true.
    IF zcl_stryker_abap=>original( '417b7880d6df' ) = abap_true.
    IF zcl_stryker_abap=>original( '9b4192d8a765' ) = abap_true.
    IF zcl_stryker_abap=>original( '518cca3bd58f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cd92a81aedd7' ) = abap_true.
    IF iv_a = abap_true AND iv_b = abap_true.
      IF zcl_stryker_abap=>original( '02b17cfeb09c' ) = abap_true.
      IF zcl_stryker_abap=>original( '101e456e5d10' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true AND iv_b = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true AND iv_b <> abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true OR iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_false AND iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <> abap_true AND iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD logic_or.
    IF zcl_stryker_abap=>original( '9bd87d74c61d' ) = abap_true.
    IF zcl_stryker_abap=>original( '280caf459c87' ) = abap_true.
    IF zcl_stryker_abap=>original( '3310f837d7d7' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c930b102f301' ) = abap_true.
    IF zcl_stryker_abap=>original( '751d835f5bfc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e6e48e52e532' ) = abap_true.
    IF zcl_stryker_abap=>original( '38093c948906' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a9953e7841dd' ) = abap_true.
    IF iv_a = abap_true OR iv_b = abap_true.
      IF zcl_stryker_abap=>original( '48375cb08f27' ) = abap_true.
      IF zcl_stryker_abap=>original( '7c3db141b19e' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true OR iv_b = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true OR iv_b <> abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_true AND iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a = abap_false OR iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <> abap_true OR iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD logic_equiv.
    IF zcl_stryker_abap=>original( '1b587d6a4cf8' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e853baca2690' ) = abap_true.
    IF zcl_stryker_abap=>original( '601fcb86f43d' ) = abap_true.
    IF zcl_stryker_abap=>original( '01585aafd9f9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cdaf4903a673' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd6f3b5321a3d' ) = abap_true.
    IF zcl_stryker_abap=>original( '8193874da3d2' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bdb7b6e45ab5' ) = abap_true.
    IF zcl_stryker_abap=>original( '018d6bfd22fe' ) = abap_true.
    IF ( iv_a = abap_true ) EQUIV ( iv_b = abap_true ).
      IF zcl_stryker_abap=>original( '26af63c755b2' ) = abap_true.
      IF zcl_stryker_abap=>original( '0a1ebaa74df2' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a = abap_true ) EQUIV ( iv_b = abap_false ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a = abap_true ) EQUIV ( iv_b <> abap_true ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a = abap_true ) OR ( iv_b = abap_true ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a = abap_true ) AND ( iv_b = abap_true ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a = abap_false ) EQUIV ( iv_b = abap_true ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF ( iv_a <> abap_true ) EQUIV ( iv_b = abap_true ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " G) Blocks
  " ====================================================================
  METHOD block_method_body.
    IF zcl_stryker_abap=>original( '10646f9b8c57' ) = abap_true.
    IF zcl_stryker_abap=>original( '252b31b2dc6c' ) = abap_true.
    IF zcl_stryker_abap=>original( '6bb7cf007b34' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e8e1a5e99987' ) = abap_true.
    rv_result = iv_value * 2.
    ELSE.
    rv_result = iv_value * 3.
    ENDIF.
    ELSE.
    rv_result = iv_value * 1.
    ENDIF.
    ELSE.
    rv_result = iv_value / 2.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD block_if.
    IF zcl_stryker_abap=>original( '14a6b414dfd7' ) = abap_true.
    IF zcl_stryker_abap=>original( '1ede6e498a68' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e16c876237d5' ) = abap_true.
    IF zcl_stryker_abap=>original( '3cdc74d05711' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c95add4ce71a' ) = abap_true.
    IF iv_flag = abap_true.
      IF zcl_stryker_abap=>original( '84b07c60c9d0' ) = abap_true.
      IF zcl_stryker_abap=>original( '2350f8e2f48d' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bf9626f00ff9' ) = abap_true.
      rv_result = 1.
      ELSE.
      rv_result = 2.
      ENDIF.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_flag = abap_false.
      rv_result = 1.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_flag <> abap_true.
      rv_result = 1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = 1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = 1.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD block_loop.
    IF zcl_stryker_abap=>original( '611706fe1a05' ) = abap_true.
    LOOP AT it_values INTO DATA(lv_value).
      IF zcl_stryker_abap=>original( '5c621b1286f6' ) = abap_true.
      IF zcl_stryker_abap=>original( '7ce8292b9afb' ) = abap_true.
      rv_result += lv_value.
      ELSE.
      rv_result -= lv_value.
      ENDIF.
      ELSE.
      ENDIF.
    ENDLOOP.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD block_do.
    IF zcl_stryker_abap=>original( '69ce111375c1' ) = abap_true.
    IF zcl_stryker_abap=>original( '0c710edbc067' ) = abap_true.
    IF zcl_stryker_abap=>original( '11614369872c' ) = abap_true.
    DO 3 TIMES.
      IF zcl_stryker_abap=>original( '9d6546afb56b' ) = abap_true.
      IF zcl_stryker_abap=>original( 'd17b9c12892d' ) = abap_true.
      rv_result += iv_step.
      ELSE.
      rv_result -= iv_step.
      ENDIF.
      ELSE.
      ENDIF.
    ENDDO.
    ELSE.
    DO 4 TIMES.
      rv_result += iv_step.
    ENDDO.
    ENDIF.
    ELSE.
    DO 2 TIMES.
      rv_result += iv_step.
    ENDDO.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD block_while.
    IF zcl_stryker_abap=>original( '44a5275c6756' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b2769971a151' ) = abap_true.
    DATA(lv_index) = 0.
    ELSE.
    lv_index = 1.
    ENDIF.
    IF zcl_stryker_abap=>original( '85e9cb7fa755' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e024f7ecd69c' ) = abap_true.
    IF zcl_stryker_abap=>original( '213eeb44dd13' ) = abap_true.
    IF zcl_stryker_abap=>original( 'af89a94c70b4' ) = abap_true.
    IF zcl_stryker_abap=>original( '7efa5c88ecf3' ) = abap_true.
    WHILE lv_index < lines( it_values ).
      IF zcl_stryker_abap=>original( '888b8bb6d7c3' ) = abap_true.
      IF zcl_stryker_abap=>original( '6df6c1f8171a' ) = abap_true.
      IF zcl_stryker_abap=>original( '1fe369d11c63' ) = abap_true.
      IF zcl_stryker_abap=>original( '384d0b15a0e4' ) = abap_true.
      lv_index += 1.
      ELSE.
      lv_index += 2.
      ENDIF.
      ELSE.
      lv_index += 0.
      ENDIF.
      ELSE.
      lv_index -= 1.
      ENDIF.
      IF zcl_stryker_abap=>original( '506ce66b899e' ) = abap_true.
      rv_result += it_values[ lv_index ].
      ELSE.
      rv_result -= it_values[ lv_index ].
      ENDIF.
      ELSE.
      ENDIF.
    ENDWHILE.
    ELSE.
    WHILE lv_index < 0.
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE lv_index >= lines( it_values ).
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE lv_index <= lines( it_values ).
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE abap_true = abap_true.
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE abap_true = abap_false.
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " H) Conditions
  " ====================================================================
  METHOD cond_if.
    IF zcl_stryker_abap=>original( '5c6dc685a30c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a86c178bcd92' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f526675fe6f6' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c48cf83d829a' ) = abap_true.
    IF zcl_stryker_abap=>original( '6228ae7296e6' ) = abap_true.
    IF iv_a > iv_b.
      IF zcl_stryker_abap=>original( '8d5ba755b97d' ) = abap_true.
      IF zcl_stryker_abap=>original( '56198c15121f' ) = abap_true.
      IF zcl_stryker_abap=>original( '9782cf3aa354' ) = abap_true.
      rv_result = 1.
      ELSE.
      rv_result = 2.
      ENDIF.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( 'd69fddca891d' ) = abap_true.
      IF zcl_stryker_abap=>original( '14c1456437ae' ) = abap_true.
      IF zcl_stryker_abap=>original( '752434596123' ) = abap_true.
      rv_result = 2.
      ELSE.
      rv_result = 3.
      ENDIF.
      ELSE.
      rv_result = 1.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <= iv_b.
      rv_result = 1.
    ELSE.
      rv_result = 2.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_a >= iv_b.
      rv_result = 1.
    ELSE.
      rv_result = 2.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = 1.
    ELSE.
      rv_result = 2.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = 1.
    ELSE.
      rv_result = 2.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD cond_elseif.
    IF zcl_stryker_abap=>original( 'e53d2e6b93fe' ) = abap_true.
    IF zcl_stryker_abap=>original( '1ff6db7eeb3b' ) = abap_true.
    IF zcl_stryker_abap=>original( '6d6405e70e4e' ) = abap_true.
    IF zcl_stryker_abap=>original( '82acee7bc9db' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fc44e9b64029' ) = abap_true.
    IF zcl_stryker_abap=>original( '050f92c558f1' ) = abap_true.
    IF zcl_stryker_abap=>original( '60e8353e42a5' ) = abap_true.
    IF zcl_stryker_abap=>original( '3862bf7cde0a' ) = abap_true.
    IF zcl_stryker_abap=>original( '8f841efa09cb' ) = abap_true.
    IF zcl_stryker_abap=>original( '2cd842fe9bff' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fcc2f93528be' ) = abap_true.
    IF iv_value < 0.
      IF zcl_stryker_abap=>original( 'a71fb989f1b1' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bf2dd6ef05e8' ) = abap_true.
      IF zcl_stryker_abap=>original( 'f1984760f1f1' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ELSEIF iv_value > 0.
      IF zcl_stryker_abap=>original( '6da3e6f1bc36' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bad614d2a8ff' ) = abap_true.
      IF zcl_stryker_abap=>original( '27cf5b533981' ) = abap_true.
      rv_result = 1.
      ELSE.
      rv_result = 2.
      ENDIF.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( '3461ebaa3026' ) = abap_true.
      IF zcl_stryker_abap=>original( '8d45cfb913b9' ) = abap_true.
      rv_result = 0.
      ELSE.
      rv_result = 1.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF iv_value > 1.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF iv_value <= 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF iv_value >= 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF abap_true = abap_true.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF abap_true = abap_false.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 1.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value >= 0.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value <= 0.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD cond_while.
    IF zcl_stryker_abap=>original( '65829efa90d9' ) = abap_true.
    IF zcl_stryker_abap=>original( '708213eab252' ) = abap_true.
    DATA(lv_counter) = 0.
    ELSE.
    lv_counter = 1.
    ENDIF.
    IF zcl_stryker_abap=>original( 'c36af0eee4f2' ) = abap_true.
    IF zcl_stryker_abap=>original( '4b9b7e40d9ea' ) = abap_true.
    IF zcl_stryker_abap=>original( '85ae80c8799f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'de63d4e39eab' ) = abap_true.
    WHILE lv_counter < iv_limit.
      IF zcl_stryker_abap=>original( 'fb4028d41282' ) = abap_true.
      IF zcl_stryker_abap=>original( '4cfa7e8433f1' ) = abap_true.
      IF zcl_stryker_abap=>original( 'd76db971f0fb' ) = abap_true.
      IF zcl_stryker_abap=>original( '3439a84714ad' ) = abap_true.
      lv_counter += 1.
      ELSE.
      lv_counter += 2.
      ENDIF.
      ELSE.
      lv_counter += 0.
      ENDIF.
      ELSE.
      lv_counter -= 1.
      ENDIF.
      ELSE.
      ENDIF.
    ENDWHILE.
    ELSE.
    WHILE lv_counter >= iv_limit.
      lv_counter += 1.
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE lv_counter <= iv_limit.
      lv_counter += 1.
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE abap_true = abap_true.
      lv_counter += 1.
    ENDWHILE.
    ENDIF.
    ELSE.
    WHILE abap_true = abap_false.
      lv_counter += 1.
    ENDWHILE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'e40606590d72' ) = abap_true.
    rv_result = lv_counter.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD cond_operator.
    IF zcl_stryker_abap=>original( '71614b2f18c6' ) = abap_true.
    IF zcl_stryker_abap=>original( '390e4be9f19f' ) = abap_true.
    IF zcl_stryker_abap=>original( '9f86fe6e1322' ) = abap_true.
    IF zcl_stryker_abap=>original( '6e9e648c4910' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a237b342cfc9' ) = abap_true.
    IF zcl_stryker_abap=>original( '7deb019c5595' ) = abap_true.
    IF zcl_stryker_abap=>original( '0f23ccd4accd' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c1f73efc88a0' ) = abap_true.
    IF zcl_stryker_abap=>original( '9e284c4a76ed' ) = abap_true.
    IF zcl_stryker_abap=>original( 'da22356524fa' ) = abap_true.
    rv_result = COND #( WHEN iv_a > iv_b THEN 1 ELSE 2 ).
    ELSE.
    rv_result = COND #( WHEN iv_a > iv_b THEN 1 ELSE 3 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a > iv_b THEN 1 ELSE 1 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a > iv_b THEN 1  ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a > iv_b THEN 2 ELSE 2 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a > iv_b THEN 0 ELSE 2 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a <= iv_b THEN 1 ELSE 2 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN iv_a >= iv_b THEN 1 ELSE 2 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN abap_true = abap_true THEN 1 ELSE 2 ).
    ENDIF.
    ELSE.
    rv_result = COND #( WHEN abap_true = abap_false THEN 1 ELSE 2 ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD cond_loop_where.
    IF zcl_stryker_abap=>original( 'a3a42521ea3f' ) = abap_true.
    IF zcl_stryker_abap=>original( '8a011c964066' ) = abap_true.
    IF zcl_stryker_abap=>original( '4a6fa11e5bb6' ) = abap_true.
    IF zcl_stryker_abap=>original( '62d1d7138dec' ) = abap_true.
    LOOP AT it_items INTO DATA(ls_item) WHERE category = iv_category.
      IF zcl_stryker_abap=>original( '3e3ab6790470' ) = abap_true.
      IF zcl_stryker_abap=>original( '75164f4a3e6d' ) = abap_true.
      rv_result += ls_item-value.
      ELSE.
      rv_result -= ls_item-value.
      ENDIF.
      ELSE.
      ENDIF.
    ENDLOOP.
    ELSE.
    LOOP AT it_items INTO ls_item WHERE category <> iv_category.
      rv_result += ls_item-value.
    ENDLOOP.
    ENDIF.
    ELSE.
    LOOP AT it_items INTO ls_item WHERE category IS INITIAL AND category IS NOT INITIAL.
      rv_result += ls_item-value.
    ENDLOOP.
    ENDIF.
    ELSE.
    LOOP AT it_items INTO ls_item .
      rv_result += ls_item-value.
    ENDLOOP.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " I) Flow control, loop boundaries, CASE/SWITCH, exceptions
  " ====================================================================
  METHOD flow_exit.
    IF zcl_stryker_abap=>original( 'e635e5e17be2' ) = abap_true.
    LOOP AT it_values INTO DATA(lv_value).
      IF zcl_stryker_abap=>original( '97d2911ee533' ) = abap_true.
      IF zcl_stryker_abap=>original( 'a02817b6cfc7' ) = abap_true.
      IF zcl_stryker_abap=>original( '2a128ba37ea6' ) = abap_true.
      IF zcl_stryker_abap=>original( '2b5dd8f16074' ) = abap_true.
      IF zcl_stryker_abap=>original( '128ccd2d92d5' ) = abap_true.
      IF lv_value > iv_limit.
        IF zcl_stryker_abap=>original( 'ecd0d4e57df5' ) = abap_true.
        IF zcl_stryker_abap=>original( '8bf1d60e71c7' ) = abap_true.
        EXIT.
        ELSE.
        ENDIF.
        ELSE.
        CONTINUE.
        ENDIF.
      ENDIF.
      ELSE.
      IF lv_value <= iv_limit.
        EXIT.
      ENDIF.
      ENDIF.
      ELSE.
      IF lv_value >= iv_limit.
        EXIT.
      ENDIF.
      ENDIF.
      ELSE.
      IF abap_true = abap_true.
        EXIT.
      ENDIF.
      ENDIF.
      ELSE.
      IF abap_true = abap_false.
        EXIT.
      ENDIF.
      ENDIF.
      IF zcl_stryker_abap=>original( '0c029e01d1e6' ) = abap_true.
      rv_result += lv_value.
      ELSE.
      rv_result -= lv_value.
      ENDIF.
      ELSE.
      ENDIF.
    ENDLOOP.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD flow_continue.
    IF zcl_stryker_abap=>original( '676fcc625cd4' ) = abap_true.
    LOOP AT it_values INTO DATA(lv_value).
      IF zcl_stryker_abap=>original( '15d0cf309bdb' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bca8855f4211' ) = abap_true.
      IF zcl_stryker_abap=>original( 'a90a00ad1f97' ) = abap_true.
      IF zcl_stryker_abap=>original( '5134d197e6c5' ) = abap_true.
      IF zcl_stryker_abap=>original( '8525c57442a7' ) = abap_true.
      IF lv_value > iv_limit.
        IF zcl_stryker_abap=>original( 'abf8a21215d4' ) = abap_true.
        IF zcl_stryker_abap=>original( '4014df859eb9' ) = abap_true.
        CONTINUE.
        ELSE.
        ENDIF.
        ELSE.
        EXIT.
        ENDIF.
      ENDIF.
      ELSE.
      IF lv_value <= iv_limit.
        CONTINUE.
      ENDIF.
      ENDIF.
      ELSE.
      IF lv_value >= iv_limit.
        CONTINUE.
      ENDIF.
      ENDIF.
      ELSE.
      IF abap_true = abap_true.
        CONTINUE.
      ENDIF.
      ENDIF.
      ELSE.
      IF abap_true = abap_false.
        CONTINUE.
      ENDIF.
      ENDIF.
      IF zcl_stryker_abap=>original( '3694601346a5' ) = abap_true.
      rv_result += lv_value.
      ELSE.
      rv_result -= lv_value.
      ENDIF.
      ELSE.
      ENDIF.
    ENDLOOP.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD flow_check.
    IF zcl_stryker_abap=>original( '7703a041e9ea' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fb20f351111c' ) = abap_true.
    IF zcl_stryker_abap=>original( '599872954026' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd5b6a4487731' ) = abap_true.
    IF zcl_stryker_abap=>original( '1d7f8ef68a8e' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f6a0a3cd8e24' ) = abap_true.
    CHECK iv_value > 0.
    ELSE.
    CHECK iv_value > 1.
    ENDIF.
    ELSE.
    CHECK iv_value <= 0.
    ENDIF.
    ELSE.
    CHECK iv_value >= 0.
    ENDIF.
    ELSE.
    CHECK abap_true = abap_true.
    ENDIF.
    ELSE.
    CHECK abap_true = abap_false.
    ENDIF.
    IF zcl_stryker_abap=>original( 'a04d78f979d2' ) = abap_true.
    IF zcl_stryker_abap=>original( '3d1fcdb64c46' ) = abap_true.
    IF zcl_stryker_abap=>original( '15019a157530' ) = abap_true.
    rv_result = iv_value * 2.
    ELSE.
    rv_result = iv_value * 3.
    ENDIF.
    ELSE.
    rv_result = iv_value * 1.
    ENDIF.
    ELSE.
    rv_result = iv_value / 2.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD flow_return.
    IF zcl_stryker_abap=>original( '36f949c4bf05' ) = abap_true.
    IF zcl_stryker_abap=>original( '19242af23f69' ) = abap_true.
    IF zcl_stryker_abap=>original( '67f4bc39d7ee' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cb0428b9d0bc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e650e33e9b72' ) = abap_true.
    IF zcl_stryker_abap=>original( '7cdab436c8e1' ) = abap_true.
    IF iv_value < 0.
      IF zcl_stryker_abap=>original( '1a15a1e56ddb' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bd540540ebde' ) = abap_true.
      rv_result = 0.
      ELSE.
      rv_result = 1.
      ENDIF.
      IF zcl_stryker_abap=>original( '78548ff945cf' ) = abap_true.
      RETURN.
      ELSE.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 1.
      rv_result = 0.
      RETURN.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value >= 0.
      rv_result = 0.
      RETURN.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value <= 0.
      rv_result = 0.
      RETURN.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = 0.
      RETURN.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = 0.
      RETURN.
    ENDIF.
    ENDIF.
    IF zcl_stryker_abap=>original( '8780ae85e671' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bf59f535c4ba' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c18db577e5b0' ) = abap_true.
    rv_result = iv_value * 2.
    ELSE.
    rv_result = iv_value * 3.
    ENDIF.
    ELSE.
    rv_result = iv_value * 1.
    ENDIF.
    ELSE.
    rv_result = iv_value / 2.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD loop_do_times.
    IF zcl_stryker_abap=>original( 'dd940c40e0a9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd07b3698b563' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b086afebc510' ) = abap_true.
    DO iv_times TIMES.
      IF zcl_stryker_abap=>original( '6b33b8644275' ) = abap_true.
      IF zcl_stryker_abap=>original( '06dc61b5a1b7' ) = abap_true.
      IF zcl_stryker_abap=>original( '69d35aaf6a78' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b351fba55f39' ) = abap_true.
      rv_result += 1.
      ELSE.
      rv_result += 2.
      ENDIF.
      ELSE.
      rv_result += 0.
      ENDIF.
      ELSE.
      rv_result -= 1.
      ENDIF.
      ELSE.
      ENDIF.
    ENDDO.
    ELSE.
    DO iv_times + 1 TIMES.
      rv_result += 1.
    ENDDO.
    ENDIF.
    ELSE.
    DO iv_times - 1 TIMES.
      rv_result += 1.
    ENDDO.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD loop_from_to.
    IF zcl_stryker_abap=>original( 'fa618d4e90eb' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a36cdb2daf03' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f889c0637c90' ) = abap_true.
    IF zcl_stryker_abap=>original( '4baf7323208c' ) = abap_true.
    IF zcl_stryker_abap=>original( '1bf970f16299' ) = abap_true.
    LOOP AT it_values INTO DATA(lv_value) FROM iv_from TO iv_to.
      IF zcl_stryker_abap=>original( '9318d94c55fb' ) = abap_true.
      IF zcl_stryker_abap=>original( '0ec26c15fb90' ) = abap_true.
      rv_result += lv_value.
      ELSE.
      rv_result -= lv_value.
      ENDIF.
      ELSE.
      ENDIF.
    ENDLOOP.
    ELSE.
    LOOP AT it_values INTO lv_value FROM iv_from TO iv_to + 1.
      rv_result += lv_value.
    ENDLOOP.
    ENDIF.
    ELSE.
    LOOP AT it_values INTO lv_value FROM iv_from TO iv_to - 1.
      rv_result += lv_value.
    ENDLOOP.
    ENDIF.
    ELSE.
    LOOP AT it_values INTO lv_value FROM iv_from + 1 TO iv_to.
      rv_result += lv_value.
    ENDLOOP.
    ENDIF.
    ELSE.
    LOOP AT it_values INTO lv_value FROM iv_from - 1 TO iv_to.
      rv_result += lv_value.
    ENDLOOP.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD case_when.
    IF zcl_stryker_abap=>original( '58a551437902' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ff70dee39f36' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd12137050d85' ) = abap_true.
    IF zcl_stryker_abap=>original( '54dac606ebaa' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ef96458b7bfe' ) = abap_true.
    CASE iv_code.
      WHEN 'A'.
        IF zcl_stryker_abap=>original( '203de87ed7e6' ) = abap_true.
        IF zcl_stryker_abap=>original( '3739cfb17488' ) = abap_true.
        IF zcl_stryker_abap=>original( '36f8b9b49046' ) = abap_true.
        rv_result = 1.
        ELSE.
        rv_result = 2.
        ENDIF.
        ELSE.
        rv_result = 0.
        ENDIF.
        ELSE.
        ENDIF.
      WHEN 'B'.
        IF zcl_stryker_abap=>original( '766ab1855805' ) = abap_true.
        IF zcl_stryker_abap=>original( '6473cff66d3e' ) = abap_true.
        IF zcl_stryker_abap=>original( '5ed673827059' ) = abap_true.
        rv_result = 2.
        ELSE.
        rv_result = 3.
        ENDIF.
        ELSE.
        rv_result = 1.
        ENDIF.
        ELSE.
        ENDIF.
      WHEN OTHERS.
        IF zcl_stryker_abap=>original( '7e2c9f29a7a1' ) = abap_true.
        IF zcl_stryker_abap=>original( '252f7e43ec47' ) = abap_true.
        IF zcl_stryker_abap=>original( '5aec47ca6dfa' ) = abap_true.
        rv_result = 99.
        ELSE.
        rv_result = 100.
        ENDIF.
        ELSE.
        rv_result = 98.
        ENDIF.
        ELSE.
        ENDIF.
    ENDCASE.
    ELSE.
    CASE iv_code.
      WHEN 'A'.
        rv_result = 1.
      WHEN ''.
        rv_result = 2.
      WHEN OTHERS.
        rv_result = 99.
    ENDCASE.
    ENDIF.
    ELSE.
    CASE iv_code.
      WHEN 'A'.
        rv_result = 1.
      
      WHEN OTHERS.
        rv_result = 99.
    ENDCASE.
    ENDIF.
    ELSE.
    CASE iv_code.
      WHEN ''.
        rv_result = 1.
      WHEN 'B'.
        rv_result = 2.
      WHEN OTHERS.
        rv_result = 99.
    ENDCASE.
    ENDIF.
    ELSE.
    CASE iv_code.
      
      WHEN 'B'.
        rv_result = 2.
      WHEN OTHERS.
        rv_result = 99.
    ENDCASE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD switch_operator.
    IF zcl_stryker_abap=>original( '371696323c26' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f3c76aad2e0a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c84cf6bc9975' ) = abap_true.
    IF zcl_stryker_abap=>original( '5b561c76381c' ) = abap_true.
    IF zcl_stryker_abap=>original( '4d05fbf6ba50' ) = abap_true.
    IF zcl_stryker_abap=>original( '2d86eee42355' ) = abap_true.
    IF zcl_stryker_abap=>original( '25d8ca448624' ) = abap_true.
    IF zcl_stryker_abap=>original( '9fb97a9def56' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e3bce28c7660' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f42087da7ca9' ) = abap_true.
    IF zcl_stryker_abap=>original( '657f0161b4d5' ) = abap_true.
    IF zcl_stryker_abap=>original( '782cb6470f3b' ) = abap_true.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 2
                          ELSE 99 ).
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 2
                          ELSE 100 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 2
                          ELSE 98 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 2
                           ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 3
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 1
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN '' THEN 2
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 2
                          WHEN 'B' THEN 2
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 0
                          WHEN 'B' THEN 2
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          WHEN '' THEN 1
                          WHEN 'B' THEN 2
                          ELSE 99 ).
    ENDIF.
    ELSE.
    rv_result = SWITCH #( iv_code
                          
                          WHEN 'B' THEN 2
                          ELSE 99 ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD exc_raise.
    IF zcl_stryker_abap=>original( '981d285977a8' ) = abap_true.
    IF zcl_stryker_abap=>original( '4fadbbe2cf83' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bbb0687be215' ) = abap_true.
    IF zcl_stryker_abap=>original( '4b1af3b843ab' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e4f332c3dc19' ) = abap_true.
    IF zcl_stryker_abap=>original( '8a887f566bbc' ) = abap_true.
    IF iv_value < 0.
      IF zcl_stryker_abap=>original( '08edf893489c' ) = abap_true.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value < 1.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value >= 0.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_value <= 0.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    ENDIF.
    IF zcl_stryker_abap=>original( 'ee1dfc5caf15' ) = abap_true.
    rv_result = iv_value.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD exc_catch_specific.
    IF zcl_stryker_abap=>original( 'ebb57de67784' ) = abap_true.
    IF zcl_stryker_abap=>original( '7f9b54027ccd' ) = abap_true.
    TRY.
        IF zcl_stryker_abap=>original( '8e096baf35c7' ) = abap_true.
        IF zcl_stryker_abap=>original( 'a937612a2428' ) = abap_true.
        IF zcl_stryker_abap=>original( 'a43635dd1332' ) = abap_true.
        IF zcl_stryker_abap=>original( 'dc0020447bf7' ) = abap_true.
        rv_result = 100 / iv_divisor.
        ELSE.
        rv_result = 100 * iv_divisor.
        ENDIF.
        ELSE.
        rv_result = 101 / iv_divisor.
        ENDIF.
        ELSE.
        rv_result = 99 / iv_divisor.
        ENDIF.
        ELSE.
        ENDIF.
      CATCH cx_sy_zerodivide.
        IF zcl_stryker_abap=>original( '9a107b1fd05b' ) = abap_true.
        IF zcl_stryker_abap=>original( 'd9c48cf47a7c' ) = abap_true.
        IF zcl_stryker_abap=>original( 'dac91458d203' ) = abap_true.
        rv_result = -1.
        ELSE.
        rv_result = 0.
        ENDIF.
        ELSE.
        rv_result = -2.
        ENDIF.
        ELSE.
        ENDIF.
    ENDTRY.
    ELSE.
    TRY.
        rv_result = 100 / iv_divisor.
      CATCH cx_root.
        rv_result = -1.
    ENDTRY.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " J) Initial, reference, parameter and sy-subrc checks
  " ====================================================================
  METHOD init_is_initial.
    IF zcl_stryker_abap=>original( '07575cd7a5f7' ) = abap_true.
    DATA(lv_variable) = iv_value.
    IF zcl_stryker_abap=>original( '2f6cbd3eec71' ) = abap_true.
    IF zcl_stryker_abap=>original( '592502917d92' ) = abap_true.
    IF zcl_stryker_abap=>original( '2d56f25ff994' ) = abap_true.
    IF lv_variable IS INITIAL.
      IF zcl_stryker_abap=>original( '3e8c48f20cad' ) = abap_true.
      IF zcl_stryker_abap=>original( '22ab9b3310e0' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF lv_variable IS NOT INITIAL.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD init_is_not_initial.
    IF zcl_stryker_abap=>original( '8d0c1514979a' ) = abap_true.
    DATA(lv_variable) = iv_value.
    IF zcl_stryker_abap=>original( 'a3c19e5da810' ) = abap_true.
    IF zcl_stryker_abap=>original( '0e69da97c6f3' ) = abap_true.
    IF zcl_stryker_abap=>original( '8762d55172a2' ) = abap_true.
    IF lv_variable IS NOT INITIAL.
      IF zcl_stryker_abap=>original( '4fa595e46317' ) = abap_true.
      IF zcl_stryker_abap=>original( '7f1af5fa70b3' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF lv_variable IS INITIAL.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD ref_is_bound.
    IF zcl_stryker_abap=>original( '8be49cdacfc0' ) = abap_true.
    IF zcl_stryker_abap=>original( '8d410d12d9e6' ) = abap_true.
    IF zcl_stryker_abap=>original( '7dbfb9528fcd' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c1de129eafba' ) = abap_true.
    IF ir_value IS BOUND.
      IF zcl_stryker_abap=>original( '208f081446d4' ) = abap_true.
      rv_result = ir_value->*.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( '24f94c04c716' ) = abap_true.
      IF zcl_stryker_abap=>original( '4e2e031ca1c3' ) = abap_true.
      IF zcl_stryker_abap=>original( '6dbe365e403a' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF ir_value IS NOT BOUND.
      rv_result = ir_value->*.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = ir_value->*.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = ir_value->*.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD ref_is_not_bound.
    IF zcl_stryker_abap=>original( '7f9380d0c6de' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dbdbb1238786' ) = abap_true.
    IF zcl_stryker_abap=>original( '8d9c5ef56790' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dac5d6d56f28' ) = abap_true.
    IF ir_value IS NOT BOUND.
      IF zcl_stryker_abap=>original( '43b0b159074e' ) = abap_true.
      IF zcl_stryker_abap=>original( 'e9d48ce78ff0' ) = abap_true.
      IF zcl_stryker_abap=>original( '48e8aeb49106' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( '1edb17cba349' ) = abap_true.
      rv_result = ir_value->*.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF ir_value IS BOUND.
      rv_result = -1.
    ELSE.
      rv_result = ir_value->*.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = -1.
    ELSE.
      rv_result = ir_value->*.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = -1.
    ELSE.
      rv_result = ir_value->*.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD fs_is_assigned.
    IF zcl_stryker_abap=>original( '62d64d74a60c' ) = abap_true.
    ASSIGN it_values[ iv_index ] TO FIELD-SYMBOL(<lv_value>).
    IF zcl_stryker_abap=>original( 'b3879faa51ee' ) = abap_true.
    IF zcl_stryker_abap=>original( '91305bf43593' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b8724256a09d' ) = abap_true.
    IF <lv_value> IS ASSIGNED.
      IF zcl_stryker_abap=>original( 'cfa445c5fb38' ) = abap_true.
      rv_result = <lv_value>.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( '1b48038193a4' ) = abap_true.
      IF zcl_stryker_abap=>original( 'e59a3c6b4527' ) = abap_true.
      IF zcl_stryker_abap=>original( 'a58e7a4ee8a2' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF <lv_value> IS NOT ASSIGNED.
      rv_result = <lv_value>.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = <lv_value>.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = <lv_value>.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD fs_is_not_assigned.
    IF zcl_stryker_abap=>original( '76bff3455a9a' ) = abap_true.
    ASSIGN it_values[ iv_index ] TO FIELD-SYMBOL(<lv_value>).
    IF zcl_stryker_abap=>original( 'ab68e5ac2523' ) = abap_true.
    IF zcl_stryker_abap=>original( '912e15caff41' ) = abap_true.
    IF zcl_stryker_abap=>original( '9ee9100e198a' ) = abap_true.
    IF <lv_value> IS NOT ASSIGNED.
      IF zcl_stryker_abap=>original( '6ef6c88da5b0' ) = abap_true.
      IF zcl_stryker_abap=>original( 'a0d272742488' ) = abap_true.
      IF zcl_stryker_abap=>original( '5a6dd9fc9e2e' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( '2d730af30b51' ) = abap_true.
      rv_result = <lv_value>.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF <lv_value> IS ASSIGNED.
      rv_result = -1.
    ELSE.
      rv_result = <lv_value>.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = -1.
    ELSE.
      rv_result = <lv_value>.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = -1.
    ELSE.
      rv_result = <lv_value>.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD param_is_supplied.
    IF zcl_stryker_abap=>original( '21cbb492b450' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a8f59ce67790' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f1a6bdc096d8' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cf7482a3d830' ) = abap_true.
    IF iv_value IS SUPPLIED.
      IF zcl_stryker_abap=>original( '9102c6ef3dba' ) = abap_true.
      IF zcl_stryker_abap=>original( '76f584586f70' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value IS NOT SUPPLIED.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD param_is_not_supplied.
    IF zcl_stryker_abap=>original( 'b5ae365e2af7' ) = abap_true.
    IF zcl_stryker_abap=>original( '7de72f7da2f9' ) = abap_true.
    IF zcl_stryker_abap=>original( '4f42474e7bb0' ) = abap_true.
    IF zcl_stryker_abap=>original( '053a86b49f34' ) = abap_true.
    IF iv_value IS NOT SUPPLIED.
      IF zcl_stryker_abap=>original( '69419696f71a' ) = abap_true.
      IF zcl_stryker_abap=>original( '41c42821ed02' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value IS SUPPLIED.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD subrc_equal_zero.
    IF zcl_stryker_abap=>original( '70beb12036f1' ) = abap_true.
    READ TABLE it_values WITH KEY table_line = iv_value TRANSPORTING NO FIELDS.
    IF zcl_stryker_abap=>original( 'ef75b4952045' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f362bcf19b1f' ) = abap_true.
    IF zcl_stryker_abap=>original( '6d4cf6ff5f7b' ) = abap_true.
    IF zcl_stryker_abap=>original( '521cc7a11e88' ) = abap_true.
    IF sy-subrc = 0.
      IF zcl_stryker_abap=>original( '5540e9bb1c31' ) = abap_true.
      IF zcl_stryker_abap=>original( '8852aaae027d' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc = 1.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc <> 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD subrc_not_equal_zero.
    IF zcl_stryker_abap=>original( 'c722faca2faf' ) = abap_true.
    READ TABLE it_values WITH KEY table_line = iv_value TRANSPORTING NO FIELDS.
    IF zcl_stryker_abap=>original( '01a620f09c2d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd8217c369a9b' ) = abap_true.
    IF zcl_stryker_abap=>original( '9c0ec764c744' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ab133c1f4a9e' ) = abap_true.
    IF sy-subrc <> 0.
      IF zcl_stryker_abap=>original( '3dbb71ff2491' ) = abap_true.
      IF zcl_stryker_abap=>original( '176e46c451f1' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc <> 1.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc = 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " K) Intervals and range tables
  " ====================================================================
  METHOD interval_between.
    IF zcl_stryker_abap=>original( 'c1529d28ccbe' ) = abap_true.
    IF zcl_stryker_abap=>original( '5f78cb66c13b' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ec9914d69fed' ) = abap_true.
    IF zcl_stryker_abap=>original( '253c3fb83532' ) = abap_true.
    IF iv_value BETWEEN iv_low AND iv_high.
      IF zcl_stryker_abap=>original( 'dd6f42be833e' ) = abap_true.
      IF zcl_stryker_abap=>original( '9e3534e03845' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value NOT BETWEEN iv_low AND iv_high.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD interval_not_between.
    IF zcl_stryker_abap=>original( '35ed25e983af' ) = abap_true.
    IF zcl_stryker_abap=>original( '4d9925f82b73' ) = abap_true.
    IF zcl_stryker_abap=>original( '9d96a59f2eef' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b7a32ddb84ca' ) = abap_true.
    IF iv_value NOT BETWEEN iv_low AND iv_high.
      IF zcl_stryker_abap=>original( '457f6ab8884e' ) = abap_true.
      IF zcl_stryker_abap=>original( '4edc9e23b9cd' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value BETWEEN iv_low AND iv_high.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD range_in.
    IF zcl_stryker_abap=>original( '90217b82c7ac' ) = abap_true.
    IF zcl_stryker_abap=>original( '133f96fc48b8' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e07846a506b5' ) = abap_true.
    IF zcl_stryker_abap=>original( '0107e59b1d69' ) = abap_true.
    IF iv_value IN it_range.
      IF zcl_stryker_abap=>original( '9a0dc4eaed5c' ) = abap_true.
      IF zcl_stryker_abap=>original( '26b29cf6db19' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value NOT IN it_range.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD range_not_in.
    IF zcl_stryker_abap=>original( 'e608e6f558ea' ) = abap_true.
    IF zcl_stryker_abap=>original( '8f0d820ae9fe' ) = abap_true.
    IF zcl_stryker_abap=>original( 'be7973a8d8b3' ) = abap_true.
    IF zcl_stryker_abap=>original( '3f168dfbd228' ) = abap_true.
    IF iv_value NOT IN it_range.
      IF zcl_stryker_abap=>original( '3dab30e6fb3d' ) = abap_true.
      IF zcl_stryker_abap=>original( '87ccab0b016d' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_value IN it_range.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " L) String literals
  " ====================================================================
  METHOD str_text_literal.
    IF zcl_stryker_abap=>original( 'dbd2f6f6414b' ) = abap_true.
    IF zcl_stryker_abap=>original( '51830c6d0c45' ) = abap_true.
    rv_result = 'Hello'.
    ELSE.
    rv_result = ''.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD str_string_literal.
    IF zcl_stryker_abap=>original( '0f30ca557e4b' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a74eb851edf6' ) = abap_true.
    rv_result = `Hello`.
    ELSE.
    rv_result = ``.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD str_empty_literal.
    IF zcl_stryker_abap=>original( 'a5bc44ded4b2' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b646b7379e14' ) = abap_true.
    IF zcl_stryker_abap=>original( '3041e3ecede0' ) = abap_true.
    IF zcl_stryker_abap=>original( '9341340139de' ) = abap_true.
    IF zcl_stryker_abap=>original( '6d57eb00ef59' ) = abap_true.
    IF iv_text = ``.
      IF zcl_stryker_abap=>original( 'b2674fe56c37' ) = abap_true.
      IF zcl_stryker_abap=>original( 'e5f2d8e2b45a' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text = `Stryker was here!`.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_text <> ``.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD str_template.
    IF zcl_stryker_abap=>original( 'd9a91bc74947' ) = abap_true.
    IF zcl_stryker_abap=>original( '16e7b30145d7' ) = abap_true.
    rv_result = |Hello { iv_name }|.
    ELSE.
    rv_result = ||.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " M) Built-in functions and string functions
  " ====================================================================
  METHOD meth_to_upper.
    IF zcl_stryker_abap=>original( '267cecf89f3b' ) = abap_true.
    IF zcl_stryker_abap=>original( '7303266b930a' ) = abap_true.
    rv_result = to_upper( iv_text ).
    ELSE.
    rv_result = to_lower( iv_text ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_to_lower.
    IF zcl_stryker_abap=>original( 'b6dbdef18dbd' ) = abap_true.
    IF zcl_stryker_abap=>original( '3cb6b704f14f' ) = abap_true.
    rv_result = to_lower( iv_text ).
    ELSE.
    rv_result = to_upper( iv_text ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_substring.
    IF zcl_stryker_abap=>original( '619ec650eea2' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd78c5810b671' ) = abap_true.
    IF zcl_stryker_abap=>original( '5ba5029cacfc' ) = abap_true.
    IF zcl_stryker_abap=>original( '883a13aa0785' ) = abap_true.
    IF zcl_stryker_abap=>original( '7a7040f53f89' ) = abap_true.
    rv_result = substring( val = iv_text off = 0 len = 3 ).
    ELSE.
    rv_result = substring( val = iv_text off = 0 len = 4 ).
    ENDIF.
    ELSE.
    rv_result = substring( val = iv_text off = 0 len = 2 ).
    ENDIF.
    ELSE.
    rv_result = substring( val = iv_text off = 1 len = 3 ).
    ENDIF.
    ELSE.
    rv_result = iv_text.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_reverse.
    IF zcl_stryker_abap=>original( '3a93233dd1c1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a56a73948be4' ) = abap_true.
    rv_result = reverse( iv_text ).
    ELSE.
    rv_result = iv_text.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_nmin.
    IF zcl_stryker_abap=>original( 'aa5f42b3b051' ) = abap_true.
    IF zcl_stryker_abap=>original( '980617d46cb7' ) = abap_true.
    rv_result = nmin( val1 = iv_a val2 = iv_b ).
    ELSE.
    rv_result = nmax( val1 = iv_a val2 = iv_b ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_nmax.
    IF zcl_stryker_abap=>original( 'e7352622e5c6' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd605cd49d430' ) = abap_true.
    rv_result = nmax( val1 = iv_a val2 = iv_b ).
    ELSE.
    rv_result = nmin( val1 = iv_a val2 = iv_b ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_condense.
    IF zcl_stryker_abap=>original( '419d81ece83f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e072cfc03726' ) = abap_true.
    rv_result = condense( iv_text ).
    ELSE.
    rv_result = iv_text.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_shift_left.
    IF zcl_stryker_abap=>original( '7125a9d60e91' ) = abap_true.
    IF zcl_stryker_abap=>original( '0543a518810a' ) = abap_true.
    IF zcl_stryker_abap=>original( '1ce9ab8c5aba' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c7efe750a1f6' ) = abap_true.
    rv_result = shift_left( val = iv_text circular = 2 ).
    ELSE.
    rv_result = shift_left( val = iv_text circular = 3 ).
    ENDIF.
    ELSE.
    rv_result = shift_left( val = iv_text circular = 1 ).
    ENDIF.
    ELSE.
    rv_result = shift_right( val = iv_text circular = 2 ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_shift_right.
    IF zcl_stryker_abap=>original( 'fd82f02a6576' ) = abap_true.
    IF zcl_stryker_abap=>original( '943ef9d1d517' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a52908fb85d2' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e024be2918c0' ) = abap_true.
    rv_result = shift_right( val = iv_text circular = 2 ).
    ELSE.
    rv_result = shift_right( val = iv_text circular = 3 ).
    ENDIF.
    ELSE.
    rv_result = shift_right( val = iv_text circular = 1 ).
    ENDIF.
    ELSE.
    rv_result = shift_left( val = iv_text circular = 2 ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_substring_before.
    IF zcl_stryker_abap=>original( 'a0b38aefc4a6' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ced370dd45bc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c468414ab060' ) = abap_true.
    rv_result = substring_before( val = iv_text sub = `-` ).
    ELSE.
    rv_result = substring_before( val = iv_text sub = `` ).
    ENDIF.
    ELSE.
    rv_result = substring_after( val = iv_text sub = `-` ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_substring_after.
    IF zcl_stryker_abap=>original( 'd7ca61fee040' ) = abap_true.
    IF zcl_stryker_abap=>original( '5128e5e91a1c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b88cb1fead4a' ) = abap_true.
    rv_result = substring_after( val = iv_text sub = `-` ).
    ELSE.
    rv_result = substring_after( val = iv_text sub = `` ).
    ENDIF.
    ELSE.
    rv_result = substring_before( val = iv_text sub = `-` ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_translate_upper.
    IF zcl_stryker_abap=>original( 'b7b9cfc2b3b9' ) = abap_true.
    IF zcl_stryker_abap=>original( '6d10a4ad8980' ) = abap_true.
    rv_result = iv_text.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'f6789232533f' ) = abap_true.
    TRANSLATE rv_result TO UPPER CASE.
    ELSE.
    TRANSLATE rv_result TO LOWER CASE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_translate_lower.
    IF zcl_stryker_abap=>original( 'bb82f2dde520' ) = abap_true.
    IF zcl_stryker_abap=>original( '1310298feb45' ) = abap_true.
    rv_result = iv_text.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'abbc69e26216' ) = abap_true.
    TRANSLATE rv_result TO LOWER CASE.
    ELSE.
    TRANSLATE rv_result TO UPPER CASE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_replace_all.
    IF zcl_stryker_abap=>original( '94efe405f6aa' ) = abap_true.
    IF zcl_stryker_abap=>original( '13a9c494c94b' ) = abap_true.
    rv_result = iv_text.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '7a5795d255da' ) = abap_true.
    IF zcl_stryker_abap=>original( 'df10114b754c' ) = abap_true.
    IF zcl_stryker_abap=>original( '08ccb7703fbd' ) = abap_true.
    REPLACE ALL OCCURRENCES OF `a` IN rv_result WITH `o`.
    ELSE.
    REPLACE ALL OCCURRENCES OF `a` IN rv_result WITH ``.
    ENDIF.
    ELSE.
    REPLACE ALL OCCURRENCES OF `` IN rv_result WITH `o`.
    ENDIF.
    ELSE.
    REPLACE FIRST OCCURRENCE OF `a` IN rv_result WITH `o`.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_replace_first.
    IF zcl_stryker_abap=>original( '58fff4e66f00' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a32197c79b83' ) = abap_true.
    rv_result = iv_text.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '580d3d6fba3f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ee2b4bb21a39' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ee82e120be30' ) = abap_true.
    REPLACE FIRST OCCURRENCE OF `a` IN rv_result WITH `o`.
    ELSE.
    REPLACE FIRST OCCURRENCE OF `a` IN rv_result WITH ``.
    ENDIF.
    ELSE.
    REPLACE FIRST OCCURRENCE OF `` IN rv_result WITH `o`.
    ENDIF.
    ELSE.
    REPLACE ALL OCCURRENCES OF `a` IN rv_result WITH `o`.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strf_strlen.
    IF zcl_stryker_abap=>original( '74cd92ee8753' ) = abap_true.
    IF zcl_stryker_abap=>original( 'da251dab0b6b' ) = abap_true.
    rv_result = strlen( iv_text ).
    ELSE.
    rv_result = 0.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " N) String comparison operators and patterns
  " ====================================================================
  METHOD strcmp_co.
    IF zcl_stryker_abap=>original( '0bd6c93706e7' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ddd33cdc3bfe' ) = abap_true.
    IF zcl_stryker_abap=>original( '57c9413618dd' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e3ca4e18742d' ) = abap_true.
    IF iv_text CO iv_operand.
      IF zcl_stryker_abap=>original( '54b2e55f3833' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b9c874ffa561' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CN iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cn.
    IF zcl_stryker_abap=>original( 'd7625638187d' ) = abap_true.
    IF zcl_stryker_abap=>original( '7aae010a6edc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f12e3dad213f' ) = abap_true.
    IF zcl_stryker_abap=>original( '44d5d2a92aef' ) = abap_true.
    IF iv_text CN iv_operand.
      IF zcl_stryker_abap=>original( 'e1707179efba' ) = abap_true.
      IF zcl_stryker_abap=>original( 'd9d1d453467e' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CO iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_ca.
    IF zcl_stryker_abap=>original( 'bbad8369bc6b' ) = abap_true.
    IF zcl_stryker_abap=>original( '6246970d4930' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f0be54ddea28' ) = abap_true.
    IF zcl_stryker_abap=>original( '66700fe50722' ) = abap_true.
    IF iv_text CA iv_operand.
      IF zcl_stryker_abap=>original( 'e246352ae0a1' ) = abap_true.
      IF zcl_stryker_abap=>original( '1ec1be0ad877' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text NA iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_na.
    IF zcl_stryker_abap=>original( '4bd3c4b10f53' ) = abap_true.
    IF zcl_stryker_abap=>original( '693d19a96b40' ) = abap_true.
    IF zcl_stryker_abap=>original( '69aec620669e' ) = abap_true.
    IF zcl_stryker_abap=>original( '6412e80e8ff4' ) = abap_true.
    IF iv_text NA iv_operand.
      IF zcl_stryker_abap=>original( '095661cb84fd' ) = abap_true.
      IF zcl_stryker_abap=>original( 'a8c3d1aac56d' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CA iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cs.
    IF zcl_stryker_abap=>original( '8bbe6c8bb36d' ) = abap_true.
    IF zcl_stryker_abap=>original( '5d5fe2089608' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cca120f744be' ) = abap_true.
    IF zcl_stryker_abap=>original( '24e242ce0aa1' ) = abap_true.
    IF iv_text CS iv_operand.
      IF zcl_stryker_abap=>original( '0c41b7af94d1' ) = abap_true.
      IF zcl_stryker_abap=>original( '184fc31f2f56' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text NS iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_ns.
    IF zcl_stryker_abap=>original( 'd079f08bb2fa' ) = abap_true.
    IF zcl_stryker_abap=>original( '442e39f6f3ab' ) = abap_true.
    IF zcl_stryker_abap=>original( '1eebf6d3748a' ) = abap_true.
    IF zcl_stryker_abap=>original( '8c3127d72c7f' ) = abap_true.
    IF iv_text NS iv_operand.
      IF zcl_stryker_abap=>original( '56c83542ec3f' ) = abap_true.
      IF zcl_stryker_abap=>original( '8eb5e08277a0' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CS iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cp.
    IF zcl_stryker_abap=>original( '54834823f0af' ) = abap_true.
    IF zcl_stryker_abap=>original( '661c736ae3c2' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b8fbc8b99567' ) = abap_true.
    IF zcl_stryker_abap=>original( '9e3c6b4c3113' ) = abap_true.
    IF iv_text CP iv_operand.
      IF zcl_stryker_abap=>original( '5cb9f12c05a4' ) = abap_true.
      IF zcl_stryker_abap=>original( '51eb6d3587e9' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text NP iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_np.
    IF zcl_stryker_abap=>original( '545a4cad202f' ) = abap_true.
    IF zcl_stryker_abap=>original( '029d4d0ae1cb' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fdb0b03826ca' ) = abap_true.
    IF zcl_stryker_abap=>original( 'cf1cd0761e8f' ) = abap_true.
    IF iv_text NP iv_operand.
      IF zcl_stryker_abap=>original( '015e7842f5d6' ) = abap_true.
      IF zcl_stryker_abap=>original( 'bb47cc5b015f' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CP iv_operand.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD pattern_starts_with.
    IF zcl_stryker_abap=>original( '9e51df798994' ) = abap_true.
    IF zcl_stryker_abap=>original( '311cb89259d3' ) = abap_true.
    IF zcl_stryker_abap=>original( '18897d52f8b9' ) = abap_true.
    IF zcl_stryker_abap=>original( '54c5ca2f0cc7' ) = abap_true.
    IF zcl_stryker_abap=>original( '1157d8e129c2' ) = abap_true.
    IF zcl_stryker_abap=>original( '7734b246f348' ) = abap_true.
    IF iv_text CP 'abc*'.
      IF zcl_stryker_abap=>original( 'd619fb8ae986' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b4247f95abc9' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CP ''.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CP '*abc'.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_text NP 'abc*'.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD pattern_ends_with.
    IF zcl_stryker_abap=>original( '29dfbafd41ce' ) = abap_true.
    IF zcl_stryker_abap=>original( '9e8f6b0fdcfa' ) = abap_true.
    IF zcl_stryker_abap=>original( '26111de7725c' ) = abap_true.
    IF zcl_stryker_abap=>original( '924c98a4fab2' ) = abap_true.
    IF zcl_stryker_abap=>original( '7b5d5a60a450' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e8586d221de6' ) = abap_true.
    IF iv_text CP '*abc'.
      IF zcl_stryker_abap=>original( '775583e624e9' ) = abap_true.
      IF zcl_stryker_abap=>original( '77811b520933' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CP ''.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_text CP 'abc*'.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF iv_text NP '*abc'.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " O) Regular expressions (PCRE)
  "    contains( )  = match anywhere in the text
  "    matches( )   = the whole text must match (for quantifiers)
  " ====================================================================
  METHOD regex_anchor_start.
    IF zcl_stryker_abap=>original( 'ad6e62d3b151' ) = abap_true.
    IF zcl_stryker_abap=>original( 'df22a786178a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f575a0b3e751' ) = abap_true.
    IF zcl_stryker_abap=>original( '870639c2dee7' ) = abap_true.
    IF contains( val = iv_text pcre = `^abc` ).
      IF zcl_stryker_abap=>original( '88066b123404' ) = abap_true.
      IF zcl_stryker_abap=>original( 'ae98f3875311' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_anchor_end.
    IF zcl_stryker_abap=>original( '0b51e0f1e012' ) = abap_true.
    IF zcl_stryker_abap=>original( '4992ab203197' ) = abap_true.
    IF zcl_stryker_abap=>original( '2ff065f47c91' ) = abap_true.
    IF zcl_stryker_abap=>original( '73431ed614d4' ) = abap_true.
    IF contains( val = iv_text pcre = `abc$` ).
      IF zcl_stryker_abap=>original( '02e5feaef94b' ) = abap_true.
      IF zcl_stryker_abap=>original( 'be0907ad576c' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_char_class.
    IF zcl_stryker_abap=>original( '47230aece815' ) = abap_true.
    IF zcl_stryker_abap=>original( '089f6e05e022' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bd153ab56681' ) = abap_true.
    IF zcl_stryker_abap=>original( '9cea80f08804' ) = abap_true.
    IF contains( val = iv_text pcre = `[abc]` ).
      IF zcl_stryker_abap=>original( '961fa669e947' ) = abap_true.
      IF zcl_stryker_abap=>original( 'fa53f2fcd839' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `[^abc]` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negated_char_class.
    IF zcl_stryker_abap=>original( 'f7804e744206' ) = abap_true.
    IF zcl_stryker_abap=>original( '656eb79067ce' ) = abap_true.
    IF zcl_stryker_abap=>original( '080a4121f44d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b2894c0047d9' ) = abap_true.
    IF contains( val = iv_text pcre = `[^abc]` ).
      IF zcl_stryker_abap=>original( 'c22f47d81d18' ) = abap_true.
      IF zcl_stryker_abap=>original( '39ad65954c21' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `[abc]` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_digit.
    IF zcl_stryker_abap=>original( '64f8efc93106' ) = abap_true.
    IF zcl_stryker_abap=>original( '7a715890c980' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f287a338c7da' ) = abap_true.
    IF zcl_stryker_abap=>original( 'da25beb16861' ) = abap_true.
    IF contains( val = iv_text pcre = `\d` ).
      IF zcl_stryker_abap=>original( '322c081b2c12' ) = abap_true.
      IF zcl_stryker_abap=>original( 'aee6cddce79f' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\D` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_digit.
    IF zcl_stryker_abap=>original( '86c4c244344e' ) = abap_true.
    IF zcl_stryker_abap=>original( '7a6d51e78667' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c3b585f91774' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e132bafdf9d3' ) = abap_true.
    IF contains( val = iv_text pcre = `\D` ).
      IF zcl_stryker_abap=>original( '03d9a83014dc' ) = abap_true.
      IF zcl_stryker_abap=>original( 'e8f0dcaca181' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\d` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_whitespace.
    IF zcl_stryker_abap=>original( 'cf3867a90924' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f1562103b481' ) = abap_true.
    IF zcl_stryker_abap=>original( '0c4944f8de04' ) = abap_true.
    IF zcl_stryker_abap=>original( '58ba9cf7aa9c' ) = abap_true.
    IF contains( val = iv_text pcre = `\s` ).
      IF zcl_stryker_abap=>original( 'afa903c33391' ) = abap_true.
      IF zcl_stryker_abap=>original( '6fc3e4eec432' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\S` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_whitespace.
    IF zcl_stryker_abap=>original( '23a13987f459' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ce0ce0b8d597' ) = abap_true.
    IF zcl_stryker_abap=>original( '1bbe9c6838e7' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f63b313a2de7' ) = abap_true.
    IF contains( val = iv_text pcre = `\S` ).
      IF zcl_stryker_abap=>original( 'de720551de68' ) = abap_true.
      IF zcl_stryker_abap=>original( '5965185abaac' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\s` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_word_char.
    IF zcl_stryker_abap=>original( '83ae5fbbcaa5' ) = abap_true.
    IF zcl_stryker_abap=>original( '92eb6a63af8d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a59f944dca37' ) = abap_true.
    IF zcl_stryker_abap=>original( '7d99fa4cdb6c' ) = abap_true.
    IF contains( val = iv_text pcre = `\w` ).
      IF zcl_stryker_abap=>original( 'a9a4087b5303' ) = abap_true.
      IF zcl_stryker_abap=>original( '51905e0219ce' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\W` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_word_char.
    IF zcl_stryker_abap=>original( 'c5ffd423172a' ) = abap_true.
    IF zcl_stryker_abap=>original( '326c1696761d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b7778a061106' ) = abap_true.
    IF zcl_stryker_abap=>original( '6c094ab79c71' ) = abap_true.
    IF contains( val = iv_text pcre = `\W` ).
      IF zcl_stryker_abap=>original( '1ba21963323a' ) = abap_true.
      IF zcl_stryker_abap=>original( '1757ede46a45' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\w` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_optional.
    IF zcl_stryker_abap=>original( 'a6f7fb2acda1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f8c26090248a' ) = abap_true.
    IF zcl_stryker_abap=>original( '431a8f25d53f' ) = abap_true.
    IF zcl_stryker_abap=>original( '734c38414167' ) = abap_true.
    IF matches( val = iv_text pcre = `colou?r` ).
      IF zcl_stryker_abap=>original( 'c94804a6bfd5' ) = abap_true.
      IF zcl_stryker_abap=>original( '5b23fc452fea' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `colour` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_star.
    IF zcl_stryker_abap=>original( '6057848f3208' ) = abap_true.
    IF zcl_stryker_abap=>original( '079be965bfcf' ) = abap_true.
    IF zcl_stryker_abap=>original( '3f4599aa0aeb' ) = abap_true.
    IF zcl_stryker_abap=>original( '9b97414d1c80' ) = abap_true.
    IF matches( val = iv_text pcre = `ab*c` ).
      IF zcl_stryker_abap=>original( 'e71780efe917' ) = abap_true.
      IF zcl_stryker_abap=>original( '9320f4b4ba7a' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_plus.
    IF zcl_stryker_abap=>original( 'bdc8a78ae9b9' ) = abap_true.
    IF zcl_stryker_abap=>original( '2e9969d320ac' ) = abap_true.
    IF zcl_stryker_abap=>original( '6486701ffef2' ) = abap_true.
    IF zcl_stryker_abap=>original( '9e72368c1502' ) = abap_true.
    IF matches( val = iv_text pcre = `ab+c` ).
      IF zcl_stryker_abap=>original( '7970ff0eda6e' ) = abap_true.
      IF zcl_stryker_abap=>original( 'c6eec49840da' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_range.
    IF zcl_stryker_abap=>original( '5716aae07cac' ) = abap_true.
    IF zcl_stryker_abap=>original( '27f50b93f14d' ) = abap_true.
    IF zcl_stryker_abap=>original( '703b4bee37a4' ) = abap_true.
    IF zcl_stryker_abap=>original( '5f9e8e48fa00' ) = abap_true.
    IF matches( val = iv_text pcre = `ab{1,3}c` ).
      IF zcl_stryker_abap=>original( '810c8890a2ef' ) = abap_true.
      IF zcl_stryker_abap=>original( '9c3579554e53' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_lazy.
    IF zcl_stryker_abap=>original( 'e7ffaf740608' ) = abap_true.
    IF zcl_stryker_abap=>original( '020d021c5fff' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e1533018610a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b008ca760790' ) = abap_true.
    IF matches( val = iv_text pcre = `ab+?c` ).
      IF zcl_stryker_abap=>original( '7d02db2f7c22' ) = abap_true.
      IF zcl_stryker_abap=>original( '67a265b87ab5' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_possessive.
    IF zcl_stryker_abap=>original( '98a9d374939c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ea85befeba88' ) = abap_true.
    IF zcl_stryker_abap=>original( '3e986ae0e495' ) = abap_true.
    IF zcl_stryker_abap=>original( '94a719281f84' ) = abap_true.
    IF matches( val = iv_text pcre = `ab++c` ).
      IF zcl_stryker_abap=>original( 'fe77e1714372' ) = abap_true.
      IF zcl_stryker_abap=>original( '1829c9a42144' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF matches( val = iv_text pcre = `abc` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_lookahead.
    IF zcl_stryker_abap=>original( '04f65507acb2' ) = abap_true.
    IF zcl_stryker_abap=>original( '547ec346af0d' ) = abap_true.
    IF zcl_stryker_abap=>original( '9b9961e349d9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f26761b4cb50' ) = abap_true.
    IF contains( val = iv_text pcre = `foo(?=bar)` ).
      IF zcl_stryker_abap=>original( '4f9a0593862e' ) = abap_true.
      IF zcl_stryker_abap=>original( 'ed032cae7eff' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `foo(?!bar)` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negative_lookahead.
    IF zcl_stryker_abap=>original( '217f5fc25528' ) = abap_true.
    IF zcl_stryker_abap=>original( '9a85a10591b1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f55b6c2befff' ) = abap_true.
    IF zcl_stryker_abap=>original( '67323fb56285' ) = abap_true.
    IF contains( val = iv_text pcre = `foo(?!bar)` ).
      IF zcl_stryker_abap=>original( '47f3d6fb2af1' ) = abap_true.
      IF zcl_stryker_abap=>original( '30dae138cb9c' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `foo(?=bar)` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_lookbehind.
    IF zcl_stryker_abap=>original( '422ca5ff5df5' ) = abap_true.
    IF zcl_stryker_abap=>original( '4073714165e3' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd42eeae7d1c5' ) = abap_true.
    IF zcl_stryker_abap=>original( '33776cf9c860' ) = abap_true.
    IF zcl_stryker_abap=>original( '9681e281f016' ) = abap_true.
    IF zcl_stryker_abap=>original( '8468307fc41a' ) = abap_true.
    IF contains( val = iv_text pcre = `(?<=EUR )\d+` ).
      IF zcl_stryker_abap=>original( '691a5d750c6b' ) = abap_true.
      IF zcl_stryker_abap=>original( 'cd3e7b1b0654' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<=EUR )\d` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<=EUR )\D+` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<!EUR )\d+` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negative_lookbehind.
    IF zcl_stryker_abap=>original( '5a26baa3af62' ) = abap_true.
    IF zcl_stryker_abap=>original( '4ec3523c1758' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd912a237c0dd' ) = abap_true.
    IF zcl_stryker_abap=>original( '85ff5795ae55' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f58c64496ce2' ) = abap_true.
    IF zcl_stryker_abap=>original( '2ca4fac18275' ) = abap_true.
    IF contains( val = iv_text pcre = `(?<!EUR )\b\d+` ).
      IF zcl_stryker_abap=>original( 'a3f2d9e63552' ) = abap_true.
      IF zcl_stryker_abap=>original( '6962bd9a0c9c' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<!EUR )\b\d` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<!EUR )\b\D+` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `(?<=EUR )\b\d+` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_unicode_property.
    IF zcl_stryker_abap=>original( '1d54a6bc721c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e09d5fe30097' ) = abap_true.
    IF zcl_stryker_abap=>original( '7a940e7e5852' ) = abap_true.
    IF zcl_stryker_abap=>original( '093ef77de564' ) = abap_true.
    IF contains( val = iv_text pcre = `\p{Lu}` ).
      IF zcl_stryker_abap=>original( '22c72bf539bc' ) = abap_true.
      IF zcl_stryker_abap=>original( '2fa97f4cd8cf' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF contains( val = iv_text pcre = `\P{Lu}` ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_find_statement.
    IF zcl_stryker_abap=>original( 'e20fdd387494' ) = abap_true.
    IF zcl_stryker_abap=>original( '03ed6a47da62' ) = abap_true.
    IF zcl_stryker_abap=>original( '8b158640cf44' ) = abap_true.
    FIND PCRE `\d+` IN iv_text MATCH OFFSET DATA(lv_offset).
    ELSE.
    FIND PCRE `\d` IN iv_text MATCH OFFSET lv_offset.
    ENDIF.
    ELSE.
    FIND PCRE `\D+` IN iv_text MATCH OFFSET lv_offset.
    ENDIF.
    IF zcl_stryker_abap=>original( 'a5436a2bb490' ) = abap_true.
    IF zcl_stryker_abap=>original( '0211b0c1ef51' ) = abap_true.
    IF zcl_stryker_abap=>original( '43346421770c' ) = abap_true.
    IF zcl_stryker_abap=>original( '20c8db5068ce' ) = abap_true.
    IF sy-subrc = 0.
      IF zcl_stryker_abap=>original( '186dd835c6d0' ) = abap_true.
      rv_result = lv_offset.
      ELSE.
      ENDIF.
    ELSE.
      IF zcl_stryker_abap=>original( 'c8aadade347e' ) = abap_true.
      IF zcl_stryker_abap=>original( '205c8023fb41' ) = abap_true.
      IF zcl_stryker_abap=>original( '3a75963dae8a' ) = abap_true.
      rv_result = -1.
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      rv_result = -2.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc = 1.
      rv_result = lv_offset.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc <> 0.
      rv_result = lv_offset.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = lv_offset.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = lv_offset.
    ELSE.
      rv_result = -1.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD regex_replace_statement.
    IF zcl_stryker_abap=>original( '52f0d06440de' ) = abap_true.
    IF zcl_stryker_abap=>original( '0767041f1419' ) = abap_true.
    rv_result = iv_text.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'e55719737a5f' ) = abap_true.
    IF zcl_stryker_abap=>original( '4582e06fa601' ) = abap_true.
    IF zcl_stryker_abap=>original( '0ecd5de3a4cc' ) = abap_true.
    IF zcl_stryker_abap=>original( '336cde306a37' ) = abap_true.
    REPLACE ALL OCCURRENCES OF PCRE `\s+` IN rv_result WITH ` `.
    ELSE.
    REPLACE ALL OCCURRENCES OF PCRE `\s+` IN rv_result WITH ``.
    ENDIF.
    ELSE.
    REPLACE ALL OCCURRENCES OF PCRE `\s` IN rv_result WITH ` `.
    ENDIF.
    ELSE.
    REPLACE ALL OCCURRENCES OF PCRE `\S+` IN rv_result WITH ` `.
    ENDIF.
    ELSE.
    REPLACE FIRST OCCURRENCE OF PCRE `\s+` IN rv_result WITH ` `.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " P) Internal tables, structures, constructor expressions
  " ====================================================================
  METHOD array_value_constructor.
    IF zcl_stryker_abap=>original( '4685a4a6ddee' ) = abap_true.
    IF zcl_stryker_abap=>original( '1ea67807ea6a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e5e09ec2d1c7' ) = abap_true.
    IF zcl_stryker_abap=>original( '74071c972319' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fbcf3e246244' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f711abebb98f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e96b1d1a2738' ) = abap_true.
    IF zcl_stryker_abap=>original( 'da07acbc7a63' ) = abap_true.
    rv_result = VALUE #( ( 1 ) ( 2 ) ( 3 ) ).
    ELSE.
    rv_result = VALUE #( ( 1 ) ( 2 ) ( 4 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ( 1 ) ( 2 ) ( 2 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ( 1 ) ( 3 ) ( 3 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ( 1 ) ( 1 ) ( 3 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ( 2 ) ( 2 ) ( 3 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ( 0 ) ( 2 ) ( 3 ) ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD struct_value_constructor.
    IF zcl_stryker_abap=>original( 'f98656ad0418' ) = abap_true.
    IF zcl_stryker_abap=>original( '44a6ad4eb0eb' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b68039c188ba' ) = abap_true.
    IF zcl_stryker_abap=>original( 'db74bc95d43d' ) = abap_true.
    IF zcl_stryker_abap=>original( '47ca62da654b' ) = abap_true.
    rv_result = VALUE #( category = 'A' value = 42 ).
    ELSE.
    rv_result = VALUE #( category = 'A' value = 43 ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( category = 'A' value = 41 ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( category = '' value = 42 ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD meth_filter.
    IF zcl_stryker_abap=>original( '78bc8401d497' ) = abap_true.
    IF zcl_stryker_abap=>original( '24975ca4cfa7' ) = abap_true.
    IF zcl_stryker_abap=>original( '2805318b29d7' ) = abap_true.
    rv_result = FILTER #( it_items WHERE category = iv_category ).
    ELSE.
    rv_result = FILTER #( it_items WHERE category <> iv_category ).
    ENDIF.
    ELSE.
    rv_result = it_items.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_sort_ascending.
    IF zcl_stryker_abap=>original( 'c7d8c689a28e' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c04ec71dd2c3' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '2c66ee78c14b' ) = abap_true.
    IF zcl_stryker_abap=>original( '54d12a683b8d' ) = abap_true.
    SORT rv_result BY table_line ASCENDING.
    ELSE.
    SORT rv_result BY table_line DESCENDING.
    ENDIF.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_sort_descending.
    IF zcl_stryker_abap=>original( '91a5439593b4' ) = abap_true.
    IF zcl_stryker_abap=>original( '74fcc9b0ac79' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '853351184d0a' ) = abap_true.
    IF zcl_stryker_abap=>original( '02244668c295' ) = abap_true.
    SORT rv_result BY table_line DESCENDING.
    ELSE.
    SORT rv_result BY table_line ASCENDING.
    ENDIF.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_read_binary_search.
    IF zcl_stryker_abap=>original( 'f3c1da0a824e' ) = abap_true.
    DATA(lt_sorted) = it_values.
    IF zcl_stryker_abap=>original( 'fe3e6efd90fe' ) = abap_true.
    IF zcl_stryker_abap=>original( '646099d37813' ) = abap_true.
    SORT lt_sorted BY table_line.
    ELSE.
    SORT lt_sorted BY table_line DESCENDING.
    ENDIF.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'fb58ce13c74c' ) = abap_true.
    READ TABLE lt_sorted WITH KEY table_line = iv_value BINARY SEARCH TRANSPORTING NO FIELDS.
    ELSE.
    READ TABLE lt_sorted WITH KEY table_line = iv_value  TRANSPORTING NO FIELDS.
    ENDIF.
    IF zcl_stryker_abap=>original( '4db9396945a7' ) = abap_true.
    IF zcl_stryker_abap=>original( '593822a33176' ) = abap_true.
    IF zcl_stryker_abap=>original( '0da23f6ea0d6' ) = abap_true.
    IF zcl_stryker_abap=>original( '85772f459d71' ) = abap_true.
    IF sy-subrc = 0.
      IF zcl_stryker_abap=>original( '8156ecc79cba' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b530a61eed74' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc = 1.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc <> 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_first_line.
    IF zcl_stryker_abap=>original( '1c02d76981fd' ) = abap_true.
    IF zcl_stryker_abap=>original( '7ace7ada8f9a' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dba614db4ed0' ) = abap_true.
    IF zcl_stryker_abap=>original( '4ef9f83d575e' ) = abap_true.
    rv_result = it_values[ 1 ].
    ELSE.
    rv_result = it_values[ 2 ].
    ENDIF.
    ELSE.
    rv_result = it_values[ 0 ].
    ENDIF.
    ELSE.
    rv_result = it_values[ lines( it_values ) ].
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_last_line.
    IF zcl_stryker_abap=>original( '9a733e0b76b5' ) = abap_true.
    IF zcl_stryker_abap=>original( 'fa94cfafc15f' ) = abap_true.
    rv_result = it_values[ lines( it_values ) ].
    ELSE.
    rv_result = it_values[ 1 ].
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_line_exists.
    IF zcl_stryker_abap=>original( '6dfabd9c1bc9' ) = abap_true.
    IF zcl_stryker_abap=>original( '93c42e0a6b64' ) = abap_true.
    IF zcl_stryker_abap=>original( '8b32f311746c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f2f0c70cf4a4' ) = abap_true.
    IF line_exists( it_values[ table_line = iv_value ] ).
      IF zcl_stryker_abap=>original( '005802d612b5' ) = abap_true.
      IF zcl_stryker_abap=>original( '12389ea4c0f3' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF NOT line_exists( it_values[ table_line = iv_value ] ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_not_line_exists.
    IF zcl_stryker_abap=>original( '0799ed11eb33' ) = abap_true.
    IF zcl_stryker_abap=>original( '4e03353fdbc0' ) = abap_true.
    IF zcl_stryker_abap=>original( '359b8a81db32' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b191b381bfe9' ) = abap_true.
    IF NOT line_exists( it_values[ table_line = iv_value ] ).
      IF zcl_stryker_abap=>original( '19a94ecb2b3f' ) = abap_true.
      IF zcl_stryker_abap=>original( '3b9dd0758cf0' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF  line_exists( it_values[ table_line = iv_value ] ).
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_append.
    IF zcl_stryker_abap=>original( 'c3b4c7309ab9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e733abeb1d6b' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '59c8d74bc402' ) = abap_true.
    IF zcl_stryker_abap=>original( '4259308adad8' ) = abap_true.
    APPEND iv_value TO rv_result.
    ELSE.
    ENDIF.
    ELSE.
    INSERT iv_value INTO rv_result INDEX 1.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_insert_index_1.
    IF zcl_stryker_abap=>original( 'e247796da377' ) = abap_true.
    IF zcl_stryker_abap=>original( '8f76465e0d61' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'be1838d87c58' ) = abap_true.
    IF zcl_stryker_abap=>original( '16bf39cd0e5c' ) = abap_true.
    IF zcl_stryker_abap=>original( '6ca9b301cd23' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ca125effd91f' ) = abap_true.
    INSERT iv_value INTO rv_result INDEX 1.
    ELSE.
    INSERT iv_value INTO rv_result INDEX 2.
    ENDIF.
    ELSE.
    INSERT iv_value INTO rv_result INDEX 0.
    ENDIF.
    ELSE.
    ENDIF.
    ELSE.
    APPEND iv_value TO rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_insert.
    IF zcl_stryker_abap=>original( 'e178d7b94479' ) = abap_true.
    IF zcl_stryker_abap=>original( '9278a1297d63' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '298ec2fd502a' ) = abap_true.
    INSERT iv_value INTO TABLE rv_result.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_collect.
    IF zcl_stryker_abap=>original( '84562baff4cf' ) = abap_true.
    IF zcl_stryker_abap=>original( '6286769b5fa5' ) = abap_true.
    rv_result = it_items.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '10a53842908c' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c81726c4ac0b' ) = abap_true.
    COLLECT is_item INTO rv_result.
    ELSE.
    ENDIF.
    ELSE.
    APPEND is_item TO rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_modify.
    IF zcl_stryker_abap=>original( '9d95da6b128d' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a092f3dd0e61' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'd05a2829b35b' ) = abap_true.
    MODIFY rv_result FROM iv_value INDEX iv_index.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_delete.
    IF zcl_stryker_abap=>original( 'c7d4c5229491' ) = abap_true.
    IF zcl_stryker_abap=>original( '1414f68bd00b' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'a42721dba2e1' ) = abap_true.
    IF zcl_stryker_abap=>original( '35465db32e6b' ) = abap_true.
    DELETE rv_result WHERE table_line = iv_value.
    ELSE.
    DELETE rv_result WHERE table_line <> iv_value.
    ENDIF.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD itab_delete_adj_duplicates.
    IF zcl_stryker_abap=>original( '04bcc8ac5129' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd5e144df7057' ) = abap_true.
    rv_result = it_values.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( 'bf0bf1b2d73b' ) = abap_true.
    IF zcl_stryker_abap=>original( '25d60eb7bc71' ) = abap_true.
    SORT rv_result BY table_line.
    ELSE.
    SORT rv_result BY table_line DESCENDING.
    ENDIF.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '6a50dcefcf07' ) = abap_true.
    DELETE ADJACENT DUPLICATES FROM rv_result COMPARING table_line.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD texpr_optional.
    IF zcl_stryker_abap=>original( '40f71e47753b' ) = abap_true.
    IF zcl_stryker_abap=>original( '748a4fc43993' ) = abap_true.
    rv_result = VALUE #( it_values[ iv_index ] OPTIONAL ).
    ELSE.
    rv_result = it_values[ iv_index ].
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD texpr_default.
    IF zcl_stryker_abap=>original( '1e5c77eacea3' ) = abap_true.
    IF zcl_stryker_abap=>original( '8959d5a0c98e' ) = abap_true.
    IF zcl_stryker_abap=>original( '4877e79b03bc' ) = abap_true.
    IF zcl_stryker_abap=>original( '04b0d9ef506f' ) = abap_true.
    rv_result = VALUE #( it_values[ iv_index ] DEFAULT -1 ).
    ELSE.
    rv_result = VALUE #( it_values[ iv_index ] DEFAULT 0 ).
    ENDIF.
    ELSE.
    rv_result = VALUE #( it_values[ iv_index ] DEFAULT -2 ).
    ENDIF.
    ELSE.
    rv_result = it_values[ iv_index ].
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD ctor_value_base.
    IF zcl_stryker_abap=>original( '986acd93a32b' ) = abap_true.
    IF zcl_stryker_abap=>original( '7e218e5997ec' ) = abap_true.
    rv_result = VALUE #( BASE it_values ( iv_value ) ).
    ELSE.
    rv_result = VALUE #(  ( iv_value ) ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD ctor_corresponding_mapping.
    IF zcl_stryker_abap=>original( '3bfb1d320b98' ) = abap_true.
    IF zcl_stryker_abap=>original( '581982ceca3f' ) = abap_true.
    rv_result = CORRESPONDING #( is_item MAPPING cat = category amount = value ).
    ELSE.
    rv_result = CORRESPONDING #( is_item  ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD ctor_reduce_sum.
    IF zcl_stryker_abap=>original( '2764cc5c36a8' ) = abap_true.
    IF zcl_stryker_abap=>original( '979d5c153588' ) = abap_true.
    IF zcl_stryker_abap=>original( '98bdffd9ede2' ) = abap_true.
    IF zcl_stryker_abap=>original( '5dd11814cf95' ) = abap_true.
    rv_result = REDUCE i( INIT lv_sum = 0
                          FOR lv_value IN it_values
                          NEXT lv_sum = lv_sum + lv_value ).
    ELSE.
    rv_result = REDUCE i( INIT lv_sum = 0
                          FOR lv_value IN it_values
                          NEXT lv_sum = lv_sum + 1 ).
    ENDIF.
    ELSE.
    rv_result = REDUCE i( INIT lv_sum = 0
                          FOR lv_value IN it_values
                          NEXT lv_sum = lv_sum - lv_value ).
    ENDIF.
    ELSE.
    rv_result = REDUCE i( INIT lv_sum = 1
                          FOR lv_value IN it_values
                          NEXT lv_sum = lv_sum + lv_value ).
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " Q) Open SQL
  " ====================================================================
  METHOD sql_where_and.
    IF zcl_stryker_abap=>original( 'd0e2431eb4e0' ) = abap_true.
    IF zcl_stryker_abap=>original( '9961c78ae23e' ) = abap_true.
    IF zcl_stryker_abap=>original( 'a67265f27a95' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e6cfe42de594' ) = abap_true.
    IF zcl_stryker_abap=>original( 'b387d1a6ebb7' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f6c4e7adc656' ) = abap_true.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid
        AND connid = @iv_connid
      INTO @rv_result.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid
        AND connid <> @iv_connid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid
        
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid
        OR connid = @iv_connid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid <> @iv_carrid
        AND connid = @iv_connid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE  connid = @iv_connid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_where_or.
    IF zcl_stryker_abap=>original( '74797261d2d6' ) = abap_true.
    IF zcl_stryker_abap=>original( '9502115bee10' ) = abap_true.
    IF zcl_stryker_abap=>original( '26ced4a6d78a' ) = abap_true.
    IF zcl_stryker_abap=>original( '84afb7073327' ) = abap_true.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid_1
         OR carrid = @iv_carrid_2
      INTO @rv_result.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid_1
         OR carrid <> @iv_carrid_2
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid_1
         AND carrid = @iv_carrid_2
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE carrid <> @iv_carrid_1
         OR carrid = @iv_carrid_2
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_where_comparison.
    IF zcl_stryker_abap=>original( '62dd5d729a70' ) = abap_true.
    IF zcl_stryker_abap=>original( '430f5f3cb36d' ) = abap_true.
    IF zcl_stryker_abap=>original( '38019233cea7' ) = abap_true.
    SELECT COUNT(*) FROM sflight
      WHERE price > @iv_min_price
      INTO @rv_result.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE price <= @iv_min_price
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM sflight
      WHERE price >= @iv_min_price
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_select_single.
    IF zcl_stryker_abap=>original( 'd3338c79ac44' ) = abap_true.
    IF zcl_stryker_abap=>original( '6fc9fb54c2b5' ) = abap_true.
    IF zcl_stryker_abap=>original( '12de1b982594' ) = abap_true.
    SELECT SINGLE carrname FROM scarr
      WHERE carrid = @iv_carrid
      INTO @rv_result.
    ELSE.
    SELECT SINGLE carrname FROM scarr
      WHERE carrid <> @iv_carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
    ELSE.
    SELECT carrname FROM scarr
      WHERE carrid = @iv_carrid
      INTO @rv_result UP TO 1 ROWS. ENDSELECT.
    ENDIF.
  ENDMETHOD.

  METHOD sql_up_to_rows.
    IF zcl_stryker_abap=>original( '3763d08cdc87' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e1b9af608e2e' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e2f66993e2b1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e17d14a5e26f' ) = abap_true.
    IF zcl_stryker_abap=>original( '9dc538a742d1' ) = abap_true.
    IF zcl_stryker_abap=>original( 'dbf4f86448a4' ) = abap_true.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid, fldate
      INTO TABLE @DATA(lt_flights)
      UP TO 2 ROWS.
    ELSE.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid, fldate
      INTO TABLE @lt_flights
      UP TO 3 ROWS.
    ENDIF.
    ELSE.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid, fldate
      INTO TABLE @lt_flights
      UP TO 1 ROWS.
    ENDIF.
    ELSE.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid, fldate DESCENDING
      INTO TABLE @lt_flights
      UP TO 2 ROWS.
    ENDIF.
    ELSE.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid DESCENDING, fldate
      INTO TABLE @lt_flights
      UP TO 2 ROWS.
    ENDIF.
    ELSE.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid DESCENDING, connid, fldate
      INTO TABLE @lt_flights
      UP TO 2 ROWS.
    ENDIF.
    IF zcl_stryker_abap=>original( '0b5797441834' ) = abap_true.
    rv_result = lines( lt_flights ).
    ELSE.
    rv_result = 0.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_distinct.
    IF zcl_stryker_abap=>original( '8376c12b31fd' ) = abap_true.
    IF zcl_stryker_abap=>original( '96a93cbac531' ) = abap_true.
    SELECT DISTINCT carrid FROM sflight
      INTO TABLE @DATA(lt_carriers).
    ELSE.
    SELECT  carrid FROM sflight
      INTO TABLE @lt_carriers.
    ENDIF.
    IF zcl_stryker_abap=>original( 'd6ba598aace7' ) = abap_true.
    rv_result = lines( lt_carriers ).
    ELSE.
    rv_result = 0.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_order_by_ascending.
    IF zcl_stryker_abap=>original( 'f2e4a0fde4c2' ) = abap_true.
    IF zcl_stryker_abap=>original( '015125b06725' ) = abap_true.
    SELECT price FROM sflight
      ORDER BY price ASCENDING
      INTO TABLE @rv_result.
    ELSE.
    SELECT price FROM sflight
      ORDER BY price DESCENDING
      INTO TABLE @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_order_by_descending.
    IF zcl_stryker_abap=>original( 'f71b48f7e5d3' ) = abap_true.
    IF zcl_stryker_abap=>original( '5950c1d03b22' ) = abap_true.
    SELECT price FROM sflight
      ORDER BY price DESCENDING
      INTO TABLE @rv_result.
    ELSE.
    SELECT price FROM sflight
      ORDER BY price ASCENDING
      INTO TABLE @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_sum.
    IF zcl_stryker_abap=>original( '7804176ab298' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c65bd048e485' ) = abap_true.
    IF zcl_stryker_abap=>original( 'aee2ef420b09' ) = abap_true.
    SELECT SUM( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
    ELSE.
    SELECT SUM( seatsocc ) FROM sflight
      WHERE carrid <> @iv_carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_count.
    IF zcl_stryker_abap=>original( '90948167c9bd' ) = abap_true.
    IF zcl_stryker_abap=>original( '2784f3d14746' ) = abap_true.
    IF zcl_stryker_abap=>original( '135dc93272f8' ) = abap_true.
    SELECT COUNT( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
    ELSE.
    SELECT COUNT( seatsocc ) FROM sflight
      WHERE carrid <> @iv_carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT SUM( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_min.
    IF zcl_stryker_abap=>original( '0aa090d34c90' ) = abap_true.
    IF zcl_stryker_abap=>original( '2d42e33d2564' ) = abap_true.
    SELECT MIN( price ) FROM sflight
      INTO @rv_result.
    ELSE.
    SELECT MAX( price ) FROM sflight
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_max.
    IF zcl_stryker_abap=>original( '82425917d313' ) = abap_true.
    IF zcl_stryker_abap=>original( 'bd85a3614b54' ) = abap_true.
    SELECT MAX( price ) FROM sflight
      INTO @rv_result.
    ELSE.
    SELECT MIN( price ) FROM sflight
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_inner_join.
    IF zcl_stryker_abap=>original( '71522b636a4f' ) = abap_true.
    IF zcl_stryker_abap=>original( '33722ec73da2' ) = abap_true.
    IF zcl_stryker_abap=>original( '16c8e096d65e' ) = abap_true.
    SELECT COUNT(*) FROM scarr AS c
      INNER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
    ELSE.
    SELECT COUNT(*) FROM scarr AS c
      INNER JOIN spfli AS p ON p~carrid <> c~carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM scarr AS c
      LEFT OUTER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_left_outer_join.
    IF zcl_stryker_abap=>original( '9680f981c4ef' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e18416823816' ) = abap_true.
    IF zcl_stryker_abap=>original( '7f670cc11856' ) = abap_true.
    SELECT COUNT(*) FROM scarr AS c
      LEFT OUTER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
    ELSE.
    SELECT COUNT(*) FROM scarr AS c
      LEFT OUTER JOIN spfli AS p ON p~carrid <> c~carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    SELECT COUNT(*) FROM scarr AS c
      INNER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD sql_for_all_entries.
    IF zcl_stryker_abap=>original( 'bcbf88e26d4f' ) = abap_true.
    IF zcl_stryker_abap=>original( 'e50f8e54c078' ) = abap_true.
    IF zcl_stryker_abap=>original( '9261c5f65d04' ) = abap_true.
    IF zcl_stryker_abap=>original( 'd7d70f0fc7fc' ) = abap_true.
    IF it_carrids IS NOT INITIAL.
      IF zcl_stryker_abap=>original( '478d4a582b24' ) = abap_true.
      IF zcl_stryker_abap=>original( 'b0b1528f9151' ) = abap_true.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid = @it_carrids-table_line
        INTO TABLE @DATA(lt_connections).
      ELSE.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid <> @it_carrids-table_line
        INTO TABLE @lt_connections.
      ENDIF.
      IF zcl_stryker_abap=>original( '7ad86bf53855' ) = abap_true.
      rv_result = lines( lt_connections ).
      ELSE.
      rv_result = 0.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF it_carrids IS INITIAL.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid = @it_carrids-table_line
        INTO TABLE @lt_connections.
      rv_result = lines( lt_connections ).
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid = @it_carrids-table_line
        INTO TABLE @lt_connections.
      rv_result = lines( lt_connections ).
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid = @it_carrids-table_line
        INTO TABLE @lt_connections.
      rv_result = lines( lt_connections ).
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " R) Authorisations and side effects
  " ====================================================================
  METHOD auth_check.
    IF zcl_stryker_abap=>original( '3000034993ff' ) = abap_true.
    IF zcl_stryker_abap=>original( '018cd7266778' ) = abap_true.
    AUTHORITY-CHECK OBJECT 'S_CARRID' FOR USER iv_user
      ID 'CARRID' FIELD iv_carrid
      ID 'ACTVT'  FIELD '03'.
    ELSE.
    ENDIF.
    IF zcl_stryker_abap=>original( '6589e3ded333' ) = abap_true.
    IF zcl_stryker_abap=>original( 'f8c2db1a30f5' ) = abap_true.
    IF zcl_stryker_abap=>original( '11d64cee9aa9' ) = abap_true.
    IF zcl_stryker_abap=>original( 'de03f4da48ce' ) = abap_true.
    IF sy-subrc = 0.
      IF zcl_stryker_abap=>original( '2d6ba1cde7f3' ) = abap_true.
      IF zcl_stryker_abap=>original( '69cea06b506a' ) = abap_true.
      rv_result = abap_true.
      ELSE.
      rv_result = abap_false.
      ENDIF.
      ELSE.
      ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc = 1.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF sy-subrc <> 0.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_true.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    IF abap_true = abap_false.
      rv_result = abap_true.
    ENDIF.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD tx_commit.
    IF zcl_stryker_abap=>original( '6f0f6356e4ea' ) = abap_true.
    do_commit( ).
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD tx_rollback.
    IF zcl_stryker_abap=>original( '312e86c853c2' ) = abap_true.
    do_rollback( ).
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD msg_type_error.
    IF zcl_stryker_abap=>original( '61eda09a818e' ) = abap_true.
    IF zcl_stryker_abap=>original( 'c872798cdb26' ) = abap_true.
    IF zcl_stryker_abap=>original( 'ebbf1fc129cc' ) = abap_true.
    IF zcl_stryker_abap=>original( 'eae434f62062' ) = abap_true.
    MESSAGE e001(00) WITH 'Mutation' INTO DATA(lv_message) ##NEEDED.
    ELSE.
    MESSAGE e001(00) WITH '' INTO lv_message ##NEEDED.
    ENDIF.
    ELSE.
    MESSAGE w001(00) WITH 'Mutation' INTO lv_message ##NEEDED.
    ENDIF.
    ELSE.
    MESSAGE i001(00) WITH 'Mutation' INTO lv_message ##NEEDED.
    ENDIF.
    IF zcl_stryker_abap=>original( '96f9a29184f4' ) = abap_true.
    rv_result = sy-msgty.
    ELSE.
    ENDIF.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD do_commit.
    IF zcl_stryker_abap=>original( '1078b032d024' ) = abap_true.
    COMMIT WORK.
    ELSE.
    ENDIF.
  ENDMETHOD.

  METHOD do_rollback.
    IF zcl_stryker_abap=>original( '5a44abf1e4af' ) = abap_true.
    ROLLBACK WORK.
    ELSE.
    ENDIF.
  ENDMETHOD.

ENDCLASS.
