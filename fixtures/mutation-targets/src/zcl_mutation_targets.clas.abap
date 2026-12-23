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
    rv_result = iv_a + iv_b.
  ENDMETHOD.

  METHOD arith_subtraction.
    rv_result = iv_a - iv_b.
  ENDMETHOD.

  METHOD arith_multiplication.
    rv_result = iv_a * iv_b.
  ENDMETHOD.

  METHOD arith_division.
    rv_result = iv_a / iv_b.
  ENDMETHOD.

  METHOD arith_modulo.
    rv_result = iv_a MOD iv_b.
  ENDMETHOD.

  METHOD arith_div.
    rv_result = iv_a DIV iv_b.
  ENDMETHOD.

  METHOD arith_power.
    rv_result = iv_a ** iv_b.
  ENDMETHOD.

  " ====================================================================
  " B) Assignments
  " ====================================================================
  METHOD assign_add_operator.
    rv_result = iv_start.
    rv_result += iv_value.
  ENDMETHOD.

  METHOD assign_subtract_operator.
    rv_result = iv_start.
    rv_result -= iv_value.
  ENDMETHOD.

  METHOD assign_multiply_operator.
    rv_result = iv_start.
    rv_result *= iv_value.
  ENDMETHOD.

  METHOD assign_divide_operator.
    rv_result = iv_start.
    rv_result /= iv_value.
  ENDMETHOD.

  METHOD assign_add_statement.
    rv_result = iv_start.
    ADD iv_value TO rv_result.
  ENDMETHOD.

  METHOD assign_subtract_statement.
    rv_result = iv_start.
    SUBTRACT iv_value FROM rv_result.
  ENDMETHOD.

  METHOD assign_multiply_statement.
    rv_result = iv_start.
    MULTIPLY rv_result BY iv_value.
  ENDMETHOD.

  METHOD assign_divide_statement.
    rv_result = iv_start.
    DIVIDE rv_result BY iv_value.
  ENDMETHOD.

  " ====================================================================
  " C) Unary, numeric literals, rounding
  " ====================================================================
  METHOD unary_minus.
    rv_result = - iv_value.
  ENDMETHOD.

  METHOD literal_zero.
    IF iv_value > 0.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD literal_number.
    rv_result = iv_net * 19 / 100.
  ENDMETHOD.

  METHOD round_ceil.
    rv_result = ceil( iv_value ).
  ENDMETHOD.

  METHOD round_floor.
    rv_result = floor( iv_value ).
  ENDMETHOD.

  METHOD round_round.
    rv_result = round( val = iv_value dec = 0 mode = cl_abap_math=>round_half_up ).
  ENDMETHOD.

  " ====================================================================
  " D) Boolean literals and functions
  " ====================================================================
  METHOD bool_true_literal.
    rv_result = abap_true.
  ENDMETHOD.

  METHOD bool_false_literal.
    rv_result = abap_false.
  ENDMETHOD.

  METHOD bool_char_x.
    rv_result = 'X'.
  ENDMETHOD.

  METHOD bool_char_space.
    rv_result = ' '.
  ENDMETHOD.

  METHOD bool_not_removal.
    IF NOT ( iv_a = iv_b ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD bool_xsdbool.
    rv_result = xsdbool( iv_a > iv_b ).
  ENDMETHOD.

  METHOD bool_boolc.
    rv_result = boolc( iv_a > iv_b ).
  ENDMETHOD.

  " ====================================================================
  " E) Comparison operators
  " ====================================================================
  METHOD eq_less_than.
    IF iv_a < iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_less_equal.
    IF iv_a <= iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_greater_than.
    IF iv_a > iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_greater_equal.
    IF iv_a >= iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_equal.
    IF iv_a = iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_not_equal.
    IF iv_a <> iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_lt_keyword.
    IF iv_a LT iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_le_keyword.
    IF iv_a LE iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_gt_keyword.
    IF iv_a GT iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_ge_keyword.
    IF iv_a GE iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_eq_keyword.
    IF iv_a EQ iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD eq_ne_keyword.
    IF iv_a NE iv_b.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " F) Logical operators
  " ====================================================================
  METHOD logic_and.
    IF iv_a = abap_true AND iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD logic_or.
    IF iv_a = abap_true OR iv_b = abap_true.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD logic_equiv.
    IF ( iv_a = abap_true ) EQUIV ( iv_b = abap_true ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " G) Blocks
  " ====================================================================
  METHOD block_method_body.
    rv_result = iv_value * 2.
  ENDMETHOD.

  METHOD block_if.
    IF iv_flag = abap_true.
      rv_result = 1.
    ENDIF.
  ENDMETHOD.

  METHOD block_loop.
    LOOP AT it_values INTO DATA(lv_value).
      rv_result += lv_value.
    ENDLOOP.
  ENDMETHOD.

  METHOD block_do.
    DO 3 TIMES.
      rv_result += iv_step.
    ENDDO.
  ENDMETHOD.

  METHOD block_while.
    DATA(lv_index) = 0.
    WHILE lv_index < lines( it_values ).
      lv_index += 1.
      rv_result += it_values[ lv_index ].
    ENDWHILE.
  ENDMETHOD.

  " ====================================================================
  " H) Conditions
  " ====================================================================
  METHOD cond_if.
    IF iv_a > iv_b.
      rv_result = 1.
    ELSE.
      rv_result = 2.
    ENDIF.
  ENDMETHOD.

  METHOD cond_elseif.
    IF iv_value < 0.
      rv_result = -1.
    ELSEIF iv_value > 0.
      rv_result = 1.
    ELSE.
      rv_result = 0.
    ENDIF.
  ENDMETHOD.

  METHOD cond_while.
    DATA(lv_counter) = 0.
    WHILE lv_counter < iv_limit.
      lv_counter += 1.
    ENDWHILE.
    rv_result = lv_counter.
  ENDMETHOD.

  METHOD cond_operator.
    rv_result = COND #( WHEN iv_a > iv_b THEN 1 ELSE 2 ).
  ENDMETHOD.

  METHOD cond_loop_where.
    LOOP AT it_items INTO DATA(ls_item) WHERE category = iv_category.
      rv_result += ls_item-value.
    ENDLOOP.
  ENDMETHOD.

  " ====================================================================
  " I) Flow control, loop boundaries, CASE/SWITCH, exceptions
  " ====================================================================
  METHOD flow_exit.
    LOOP AT it_values INTO DATA(lv_value).
      IF lv_value > iv_limit.
        EXIT.
      ENDIF.
      rv_result += lv_value.
    ENDLOOP.
  ENDMETHOD.

  METHOD flow_continue.
    LOOP AT it_values INTO DATA(lv_value).
      IF lv_value > iv_limit.
        CONTINUE.
      ENDIF.
      rv_result += lv_value.
    ENDLOOP.
  ENDMETHOD.

  METHOD flow_check.
    CHECK iv_value > 0.
    rv_result = iv_value * 2.
  ENDMETHOD.

  METHOD flow_return.
    IF iv_value < 0.
      rv_result = 0.
      RETURN.
    ENDIF.
    rv_result = iv_value * 2.
  ENDMETHOD.

  METHOD loop_do_times.
    DO iv_times TIMES.
      rv_result += 1.
    ENDDO.
  ENDMETHOD.

  METHOD loop_from_to.
    LOOP AT it_values INTO DATA(lv_value) FROM iv_from TO iv_to.
      rv_result += lv_value.
    ENDLOOP.
  ENDMETHOD.

  METHOD case_when.
    CASE iv_code.
      WHEN 'A'.
        rv_result = 1.
      WHEN 'B'.
        rv_result = 2.
      WHEN OTHERS.
        rv_result = 99.
    ENDCASE.
  ENDMETHOD.

  METHOD switch_operator.
    rv_result = SWITCH #( iv_code
                          WHEN 'A' THEN 1
                          WHEN 'B' THEN 2
                          ELSE 99 ).
  ENDMETHOD.

  METHOD exc_raise.
    IF iv_value < 0.
      RAISE EXCEPTION TYPE cx_parameter_invalid_range.
    ENDIF.
    rv_result = iv_value.
  ENDMETHOD.

  METHOD exc_catch_specific.
    TRY.
        rv_result = 100 / iv_divisor.
      CATCH cx_sy_zerodivide.
        rv_result = -1.
    ENDTRY.
  ENDMETHOD.

  " ====================================================================
  " J) Initial, reference, parameter and sy-subrc checks
  " ====================================================================
  METHOD init_is_initial.
    DATA(lv_variable) = iv_value.
    IF lv_variable IS INITIAL.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD init_is_not_initial.
    DATA(lv_variable) = iv_value.
    IF lv_variable IS NOT INITIAL.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD ref_is_bound.
    IF ir_value IS BOUND.
      rv_result = ir_value->*.
    ELSE.
      rv_result = -1.
    ENDIF.
  ENDMETHOD.

  METHOD ref_is_not_bound.
    IF ir_value IS NOT BOUND.
      rv_result = -1.
    ELSE.
      rv_result = ir_value->*.
    ENDIF.
  ENDMETHOD.

  METHOD fs_is_assigned.
    ASSIGN it_values[ iv_index ] TO FIELD-SYMBOL(<lv_value>).
    IF <lv_value> IS ASSIGNED.
      rv_result = <lv_value>.
    ELSE.
      rv_result = -1.
    ENDIF.
  ENDMETHOD.

  METHOD fs_is_not_assigned.
    ASSIGN it_values[ iv_index ] TO FIELD-SYMBOL(<lv_value>).
    IF <lv_value> IS NOT ASSIGNED.
      rv_result = -1.
    ELSE.
      rv_result = <lv_value>.
    ENDIF.
  ENDMETHOD.

  METHOD param_is_supplied.
    IF iv_value IS SUPPLIED.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD param_is_not_supplied.
    IF iv_value IS NOT SUPPLIED.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD subrc_equal_zero.
    READ TABLE it_values WITH KEY table_line = iv_value TRANSPORTING NO FIELDS.
    IF sy-subrc = 0.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD subrc_not_equal_zero.
    READ TABLE it_values WITH KEY table_line = iv_value TRANSPORTING NO FIELDS.
    IF sy-subrc <> 0.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " K) Intervals and range tables
  " ====================================================================
  METHOD interval_between.
    IF iv_value BETWEEN iv_low AND iv_high.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD interval_not_between.
    IF iv_value NOT BETWEEN iv_low AND iv_high.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD range_in.
    IF iv_value IN it_range.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD range_not_in.
    IF iv_value NOT IN it_range.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " L) String literals
  " ====================================================================
  METHOD str_text_literal.
    rv_result = 'Hello'.
  ENDMETHOD.

  METHOD str_string_literal.
    rv_result = `Hello`.
  ENDMETHOD.

  METHOD str_empty_literal.
    IF iv_text = ``.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD str_template.
    rv_result = |Hello { iv_name }|.
  ENDMETHOD.

  " ====================================================================
  " M) Built-in functions and string functions
  " ====================================================================
  METHOD meth_to_upper.
    rv_result = to_upper( iv_text ).
  ENDMETHOD.

  METHOD meth_to_lower.
    rv_result = to_lower( iv_text ).
  ENDMETHOD.

  METHOD meth_substring.
    rv_result = substring( val = iv_text off = 0 len = 3 ).
  ENDMETHOD.

  METHOD meth_reverse.
    rv_result = reverse( iv_text ).
  ENDMETHOD.

  METHOD meth_nmin.
    rv_result = nmin( val1 = iv_a val2 = iv_b ).
  ENDMETHOD.

  METHOD meth_nmax.
    rv_result = nmax( val1 = iv_a val2 = iv_b ).
  ENDMETHOD.

  METHOD strf_condense.
    rv_result = condense( iv_text ).
  ENDMETHOD.

  METHOD strf_shift_left.
    rv_result = shift_left( val = iv_text circular = 2 ).
  ENDMETHOD.

  METHOD strf_shift_right.
    rv_result = shift_right( val = iv_text circular = 2 ).
  ENDMETHOD.

  METHOD strf_substring_before.
    rv_result = substring_before( val = iv_text sub = `-` ).
  ENDMETHOD.

  METHOD strf_substring_after.
    rv_result = substring_after( val = iv_text sub = `-` ).
  ENDMETHOD.

  METHOD strf_translate_upper.
    rv_result = iv_text.
    TRANSLATE rv_result TO UPPER CASE.
  ENDMETHOD.

  METHOD strf_translate_lower.
    rv_result = iv_text.
    TRANSLATE rv_result TO LOWER CASE.
  ENDMETHOD.

  METHOD strf_replace_all.
    rv_result = iv_text.
    REPLACE ALL OCCURRENCES OF `a` IN rv_result WITH `o`.
  ENDMETHOD.

  METHOD strf_replace_first.
    rv_result = iv_text.
    REPLACE FIRST OCCURRENCE OF `a` IN rv_result WITH `o`.
  ENDMETHOD.

  METHOD strf_strlen.
    rv_result = strlen( iv_text ).
  ENDMETHOD.

  " ====================================================================
  " N) String comparison operators and patterns
  " ====================================================================
  METHOD strcmp_co.
    IF iv_text CO iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cn.
    IF iv_text CN iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_ca.
    IF iv_text CA iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_na.
    IF iv_text NA iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cs.
    IF iv_text CS iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_ns.
    IF iv_text NS iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_cp.
    IF iv_text CP iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD strcmp_np.
    IF iv_text NP iv_operand.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD pattern_starts_with.
    IF iv_text CP 'abc*'.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD pattern_ends_with.
    IF iv_text CP '*abc'.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " O) Regular expressions (PCRE)
  "    contains( )  = match anywhere in the text
  "    matches( )   = the whole text must match (for quantifiers)
  " ====================================================================
  METHOD regex_anchor_start.
    IF contains( val = iv_text pcre = `^abc` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_anchor_end.
    IF contains( val = iv_text pcre = `abc$` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_char_class.
    IF contains( val = iv_text pcre = `[abc]` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negated_char_class.
    IF contains( val = iv_text pcre = `[^abc]` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_digit.
    IF contains( val = iv_text pcre = `\d` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_digit.
    IF contains( val = iv_text pcre = `\D` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_whitespace.
    IF contains( val = iv_text pcre = `\s` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_whitespace.
    IF contains( val = iv_text pcre = `\S` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_word_char.
    IF contains( val = iv_text pcre = `\w` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_non_word_char.
    IF contains( val = iv_text pcre = `\W` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_optional.
    IF matches( val = iv_text pcre = `colou?r` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_star.
    IF matches( val = iv_text pcre = `ab*c` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_plus.
    IF matches( val = iv_text pcre = `ab+c` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_range.
    IF matches( val = iv_text pcre = `ab{1,3}c` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_lazy.
    IF matches( val = iv_text pcre = `ab+?c` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_quantifier_possessive.
    IF matches( val = iv_text pcre = `ab++c` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_lookahead.
    IF contains( val = iv_text pcre = `foo(?=bar)` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negative_lookahead.
    IF contains( val = iv_text pcre = `foo(?!bar)` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_lookbehind.
    IF contains( val = iv_text pcre = `(?<=EUR )\d+` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_negative_lookbehind.
    IF contains( val = iv_text pcre = `(?<!EUR )\b\d+` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_unicode_property.
    IF contains( val = iv_text pcre = `\p{Lu}` ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD regex_find_statement.
    FIND PCRE `\d+` IN iv_text MATCH OFFSET DATA(lv_offset).
    IF sy-subrc = 0.
      rv_result = lv_offset.
    ELSE.
      rv_result = -1.
    ENDIF.
  ENDMETHOD.

  METHOD regex_replace_statement.
    rv_result = iv_text.
    REPLACE ALL OCCURRENCES OF PCRE `\s+` IN rv_result WITH ` `.
  ENDMETHOD.

  " ====================================================================
  " P) Internal tables, structures, constructor expressions
  " ====================================================================
  METHOD array_value_constructor.
    rv_result = VALUE #( ( 1 ) ( 2 ) ( 3 ) ).
  ENDMETHOD.

  METHOD struct_value_constructor.
    rv_result = VALUE #( category = 'A' value = 42 ).
  ENDMETHOD.

  METHOD meth_filter.
    rv_result = FILTER #( it_items WHERE category = iv_category ).
  ENDMETHOD.

  METHOD itab_sort_ascending.
    rv_result = it_values.
    SORT rv_result BY table_line ASCENDING.
  ENDMETHOD.

  METHOD itab_sort_descending.
    rv_result = it_values.
    SORT rv_result BY table_line DESCENDING.
  ENDMETHOD.

  METHOD itab_read_binary_search.
    DATA(lt_sorted) = it_values.
    SORT lt_sorted BY table_line.
    READ TABLE lt_sorted WITH KEY table_line = iv_value BINARY SEARCH TRANSPORTING NO FIELDS.
    IF sy-subrc = 0.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD itab_first_line.
    rv_result = it_values[ 1 ].
  ENDMETHOD.

  METHOD itab_last_line.
    rv_result = it_values[ lines( it_values ) ].
  ENDMETHOD.

  METHOD itab_line_exists.
    IF line_exists( it_values[ table_line = iv_value ] ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD itab_not_line_exists.
    IF NOT line_exists( it_values[ table_line = iv_value ] ).
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD itab_append.
    rv_result = it_values.
    APPEND iv_value TO rv_result.
  ENDMETHOD.

  METHOD itab_insert_index_1.
    rv_result = it_values.
    INSERT iv_value INTO rv_result INDEX 1.
  ENDMETHOD.

  METHOD itab_insert.
    rv_result = it_values.
    INSERT iv_value INTO TABLE rv_result.
  ENDMETHOD.

  METHOD itab_collect.
    rv_result = it_items.
    COLLECT is_item INTO rv_result.
  ENDMETHOD.

  METHOD itab_modify.
    rv_result = it_values.
    MODIFY rv_result FROM iv_value INDEX iv_index.
  ENDMETHOD.

  METHOD itab_delete.
    rv_result = it_values.
    DELETE rv_result WHERE table_line = iv_value.
  ENDMETHOD.

  METHOD itab_delete_adj_duplicates.
    rv_result = it_values.
    SORT rv_result BY table_line.
    DELETE ADJACENT DUPLICATES FROM rv_result COMPARING table_line.
  ENDMETHOD.

  METHOD texpr_optional.
    rv_result = VALUE #( it_values[ iv_index ] OPTIONAL ).
  ENDMETHOD.

  METHOD texpr_default.
    rv_result = VALUE #( it_values[ iv_index ] DEFAULT -1 ).
  ENDMETHOD.

  METHOD ctor_value_base.
    rv_result = VALUE #( BASE it_values ( iv_value ) ).
  ENDMETHOD.

  METHOD ctor_corresponding_mapping.
    rv_result = CORRESPONDING #( is_item MAPPING cat = category amount = value ).
  ENDMETHOD.

  METHOD ctor_reduce_sum.
    rv_result = REDUCE i( INIT lv_sum = 0
                          FOR lv_value IN it_values
                          NEXT lv_sum = lv_sum + lv_value ).
  ENDMETHOD.

  " ====================================================================
  " Q) Open SQL
  " ====================================================================
  METHOD sql_where_and.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid
        AND connid = @iv_connid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_where_or.
    SELECT COUNT(*) FROM sflight
      WHERE carrid = @iv_carrid_1
         OR carrid = @iv_carrid_2
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_where_comparison.
    SELECT COUNT(*) FROM sflight
      WHERE price > @iv_min_price
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_select_single.
    SELECT SINGLE carrname FROM scarr
      WHERE carrid = @iv_carrid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_up_to_rows.
    SELECT carrid, connid, fldate FROM sflight
      ORDER BY carrid, connid, fldate
      INTO TABLE @DATA(lt_flights)
      UP TO 2 ROWS.
    rv_result = lines( lt_flights ).
  ENDMETHOD.

  METHOD sql_distinct.
    SELECT DISTINCT carrid FROM sflight
      INTO TABLE @DATA(lt_carriers).
    rv_result = lines( lt_carriers ).
  ENDMETHOD.

  METHOD sql_order_by_ascending.
    SELECT price FROM sflight
      ORDER BY price ASCENDING
      INTO TABLE @rv_result.
  ENDMETHOD.

  METHOD sql_order_by_descending.
    SELECT price FROM sflight
      ORDER BY price DESCENDING
      INTO TABLE @rv_result.
  ENDMETHOD.

  METHOD sql_sum.
    SELECT SUM( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_count.
    SELECT COUNT( seatsocc ) FROM sflight
      WHERE carrid = @iv_carrid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_min.
    SELECT MIN( price ) FROM sflight
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_max.
    SELECT MAX( price ) FROM sflight
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_inner_join.
    SELECT COUNT(*) FROM scarr AS c
      INNER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_left_outer_join.
    SELECT COUNT(*) FROM scarr AS c
      LEFT OUTER JOIN spfli AS p ON p~carrid = c~carrid
      INTO @rv_result.
  ENDMETHOD.

  METHOD sql_for_all_entries.
    IF it_carrids IS NOT INITIAL.
      SELECT carrid, connid FROM spfli
        FOR ALL ENTRIES IN @it_carrids
        WHERE carrid = @it_carrids-table_line
        INTO TABLE @DATA(lt_connections).
      rv_result = lines( lt_connections ).
    ENDIF.
  ENDMETHOD.

  " ====================================================================
  " R) Authorisations and side effects
  " ====================================================================
  METHOD auth_check.
    AUTHORITY-CHECK OBJECT 'S_CARRID' FOR USER iv_user
      ID 'CARRID' FIELD iv_carrid
      ID 'ACTVT'  FIELD '03'.
    IF sy-subrc = 0.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD tx_commit.
    do_commit( ).
  ENDMETHOD.

  METHOD tx_rollback.
    do_rollback( ).
  ENDMETHOD.

  METHOD msg_type_error.
    MESSAGE e001(00) WITH 'Mutation' INTO DATA(lv_message) ##NEEDED.
    rv_result = sy-msgty.
  ENDMETHOD.

  METHOD do_commit.
    COMMIT WORK.
  ENDMETHOD.

  METHOD do_rollback.
    ROLLBACK WORK.
  ENDMETHOD.

ENDCLASS.
