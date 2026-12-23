# Compatibility matrix: ZCL_MUTATION_TARGETS on the abaplint transpiler

Which methods of the fixture run correctly on Node.js, and whether their mutants can be killed there.

## Environment (pinned)

| Component | Version |
|---|---|
| Node.js | 24.22.2 |
| `@abaplint/transpiler-cli`, `@abaplint/runtime` | 2.15.6 |
| `@abaplint/database-sqlite` | 2.14.35 |
| `@abaplint/cli`, `@abaplint/core` | 2.120.153 |
| open-abap (Git) | `73e0289030c33db171ef4f5b038d8251eb26d5ed` |
| `@stryker-mutator/core` | 10.1.1 |
| `weapon-regex` | 2.0.6 |

Checked by `npm run test:e2e`; results in `packages/pipeline/.stryker-abap/e2e-baseline/` (see [`reference/pipeline.md`](reference/pipeline.md)).

## Prerequisites for the fixture to transpile at all

- **No downport needed:** the transpiler processes the fixture's 7.55 syntax directly.
- **DDIC stubs required:** SCARR, SPFLI, SFLIGHT (TABL) and the data elements S_CARR_ID, S_CONN_ID, S_CARRNAME, S_CURRCODE, S_DATE, S_PRICE, S_SEATSOCC (DTEL) are missing in open-abap. Minimal abapGit stubs are in `fixtures/mutation-targets/ddic-stubs/` (for the transpiler only, do not import them into the SAP system).
- **SQL test doubles:** open-abap ships `cl_osql_test_environment` (SQLite, in-memory schema `double`). All 15 Open SQL tests run green with it, including JOIN, aggregates, `DISTINCT`, `UP TO`, `ORDER BY` and `FOR ALL ENTRIES`.
- `COMMIT WORK`/`ROLLBACK WORK` (via the fixture's test double) and `MESSAGE … INTO` run.

## Summary

| | Count |
|---|---|
| Test methods (= fixture methods) | 171 |
| green | 170 |
| red | 1 (`auth_check`) |

`auth_check` is red by default because open-abap allows every authorisation without configuration
([KI-5](known-issues.md)). With `abap.authorityCheck: true` it is green.

**How to read the column "Mutant killable?":** if a test is red, the method is already wrong without mutation, and Stryker stops because the dry run is not green. If it is green, mutants are killable in principle.

## Matrix per method

All 178 applicable rows of `mutator_mapping.md` are assigned to exactly one method. The n/a rows 15, 28, 47, 50, 61, 90 and 91 are left out on purpose.

| # | Method | Test class | Mapping rows | Status | Mutant killable? | Cause | Workaround |
|---|---|---|---|---|---|---|---|
| 1 | `arith_addition` | ltc_operators | 1 | ✅ green | yes |  |  |
| 2 | `arith_subtraction` | ltc_operators | 2 | ✅ green | yes |  |  |
| 3 | `arith_multiplication` | ltc_operators | 3 | ✅ green | yes |  |  |
| 4 | `arith_division` | ltc_operators | 4 | ✅ green | yes |  |  |
| 5 | `arith_modulo` | ltc_operators | 5, 120 | ✅ green | yes |  |  |
| 6 | `arith_div` | ltc_operators | 119 | ✅ green | yes |  |  |
| 7 | `arith_power` | ltc_operators | 121 | ✅ green | yes |  |  |
| 8 | `assign_add_operator` | ltc_operators | 7 | ✅ green | yes |  |  |
| 9 | `assign_subtract_operator` | ltc_operators | 8 | ✅ green | yes |  |  |
| 10 | `assign_multiply_operator` | ltc_operators | 9 | ✅ green | yes |  |  |
| 11 | `assign_divide_operator` | ltc_operators | 10 | ✅ green | yes |  |  |
| 12 | `assign_add_statement` | ltc_operators | 11 | ✅ green | yes |  |  |
| 13 | `assign_subtract_statement` | ltc_operators | 12 | ✅ green | yes |  |  |
| 14 | `assign_multiply_statement` | ltc_operators | 13 | ✅ green | yes |  |  |
| 15 | `assign_divide_statement` | ltc_operators | 14 | ✅ green | yes |  |  |
| 16 | `unary_minus` | ltc_operators | 89 | ✅ green | yes |  |  |
| 17 | `literal_zero` | ltc_operators | 125 | ✅ green | yes |  |  |
| 18 | `literal_number` | ltc_operators | 126 | ✅ green | yes |  |  |
| 19 | `round_ceil` | ltc_operators | 122 | ✅ green | yes |  |  |
| 20 | `round_floor` | ltc_operators | 123 | ✅ green | yes |  |  |
| 21 | `round_round` | ltc_operators | 124 | ✅ green | yes |  |  |
| 22 | `bool_true_literal` | ltc_operators | 23 | ✅ green | yes |  |  |
| 23 | `bool_false_literal` | ltc_operators | 24 | ✅ green | yes |  |  |
| 24 | `bool_char_x` | ltc_operators | 25 | ✅ green | yes |  |  |
| 25 | `bool_char_space` | ltc_operators | 26 | ✅ green | yes |  |  |
| 26 | `bool_not_removal` | ltc_operators | 27 | ✅ green | yes |  |  |
| 27 | `bool_xsdbool` | ltc_operators | 117 | ✅ green | yes |  |  |
| 28 | `bool_boolc` | ltc_operators | 118 | ✅ green | yes |  |  |
| 29 | `eq_less_than` | ltc_operators | 35 | ✅ green | yes |  |  |
| 30 | `eq_less_equal` | ltc_operators | 36 | ✅ green | yes |  |  |
| 31 | `eq_greater_than` | ltc_operators | 37 | ✅ green | yes |  |  |
| 32 | `eq_greater_equal` | ltc_operators | 38 | ✅ green | yes |  |  |
| 33 | `eq_equal` | ltc_operators | 39 | ✅ green | yes |  |  |
| 34 | `eq_not_equal` | ltc_operators | 40 | ✅ green | yes |  |  |
| 35 | `eq_lt_keyword` | ltc_operators | 41 | ✅ green | yes |  |  |
| 36 | `eq_le_keyword` | ltc_operators | 42 | ✅ green | yes |  |  |
| 37 | `eq_gt_keyword` | ltc_operators | 43 | ✅ green | yes |  |  |
| 38 | `eq_ge_keyword` | ltc_operators | 44 | ✅ green | yes |  |  |
| 39 | `eq_eq_keyword` | ltc_operators | 45 | ✅ green | yes |  |  |
| 40 | `eq_ne_keyword` | ltc_operators | 46 | ✅ green | yes |  |  |
| 41 | `logic_and` | ltc_operators | 48 | ✅ green | yes |  |  |
| 42 | `logic_or` | ltc_operators | 49 | ✅ green | yes |  |  |
| 43 | `logic_equiv` | ltc_operators | 116 | ✅ green | yes |  |  |
| 44 | `meth_nmin` | ltc_operators | 53 | ✅ green | yes |  |  |
| 45 | `meth_nmax` | ltc_operators | 54 | ✅ green | yes |  |  |
| 46 | `block_method_body` | ltc_control_flow | 16 | ✅ green | yes |  |  |
| 47 | `block_if` | ltc_control_flow | 17 | ✅ green | yes |  |  |
| 48 | `block_loop` | ltc_control_flow | 18 | ✅ green | yes |  |  |
| 49 | `block_do` | ltc_control_flow | 19 | ✅ green | yes |  |  |
| 50 | `block_while` | ltc_control_flow | 20 | ✅ green | yes |  |  |
| 51 | `cond_if` | ltc_control_flow | 29 | ✅ green | yes |  |  |
| 52 | `cond_elseif` | ltc_control_flow | 30 | ✅ green | yes |  |  |
| 53 | `cond_while` | ltc_control_flow | 31 | ✅ green | yes |  |  |
| 54 | `cond_operator` | ltc_control_flow | 33, 136 | ✅ green | yes |  |  |
| 55 | `cond_loop_where` | ltc_control_flow | 34, 129 | ✅ green | yes |  |  |
| 56 | `flow_exit` | ltc_control_flow | 130 | ✅ green | yes |  |  |
| 57 | `flow_continue` | ltc_control_flow | 131 | ✅ green | yes |  |  |
| 58 | `flow_check` | ltc_control_flow | 32, 132 | ✅ green | yes |  |  |
| 59 | `flow_return` | ltc_control_flow | 133 | ✅ green | yes |  |  |
| 60 | `loop_do_times` | ltc_control_flow | 127 | ✅ green | yes |  |  |
| 61 | `loop_from_to` | ltc_control_flow | 128 | ✅ green | yes |  |  |
| 62 | `case_when` | ltc_control_flow | 21, 134 | ✅ green | yes |  |  |
| 63 | `switch_operator` | ltc_control_flow | 135 | ✅ green | yes |  |  |
| 64 | `exc_raise` | ltc_control_flow | 137 | ✅ green | yes |  |  |
| 65 | `exc_catch_specific` | ltc_control_flow | 22, 138 | ✅ green | yes (138 equivalent, see below) |  |  |
| 66 | `init_is_initial` | ltc_control_flow | 92 | ✅ green | yes |  |  |
| 67 | `init_is_not_initial` | ltc_control_flow | 93 | ✅ green | yes |  |  |
| 68 | `ref_is_bound` | ltc_control_flow | 94 | ✅ green | yes |  |  |
| 69 | `ref_is_not_bound` | ltc_control_flow | 95 | ✅ green | yes |  |  |
| 70 | `fs_is_assigned` | ltc_control_flow | 96 | ✅ green | yes |  |  |
| 71 | `fs_is_not_assigned` | ltc_control_flow | 97 | ✅ green | yes |  |  |
| 72 | `param_is_supplied` | ltc_control_flow | 98 | ✅ green | yes |  |  |
| 73 | `param_is_not_supplied` | ltc_control_flow | 99 | ✅ green | yes |  |  |
| 74 | `subrc_equal_zero` | ltc_control_flow | 100 | ✅ green | yes |  |  |
| 75 | `subrc_not_equal_zero` | ltc_control_flow | 101 | ✅ green | yes |  |  |
| 76 | `interval_between` | ltc_control_flow | 112 | ✅ green | yes |  |  |
| 77 | `interval_not_between` | ltc_control_flow | 113 | ✅ green | yes |  |  |
| 78 | `range_in` | ltc_control_flow | 114 | ✅ green | yes |  |  |
| 79 | `range_not_in` | ltc_control_flow | 115 | ✅ green | yes |  |  |
| 80 | `str_text_literal` | ltc_strings | 85 | ✅ green | yes |  |  |
| 81 | `str_string_literal` | ltc_strings | 86 | ✅ green | yes |  |  |
| 82 | `str_empty_literal` | ltc_strings | 87 | ✅ green | yes |  |  |
| 83 | `str_template` | ltc_strings | 88 | ✅ green | yes |  |  |
| 84 | `meth_to_upper` | ltc_strings | 51 | ✅ green | yes |  |  |
| 85 | `meth_to_lower` | ltc_strings | 52 | ✅ green | yes |  |  |
| 86 | `meth_substring` | ltc_strings | 55 | ✅ green | yes |  |  |
| 87 | `meth_reverse` | ltc_strings | 56 | ✅ green | yes |  |  |
| 88 | `strf_condense` | ltc_strings | 158 | ✅ green | yes |  |  |
| 89 | `strf_shift_left` | ltc_strings | 159 | ✅ green | yes |  |  |
| 90 | `strf_shift_right` | ltc_strings | 160 | ✅ green | yes |  |  |
| 91 | `strf_substring_before` | ltc_strings | 161 | ✅ green | yes |  |  |
| 92 | `strf_substring_after` | ltc_strings | 162 | ✅ green | yes |  |  |
| 93 | `strf_translate_upper` | ltc_strings | 163 | ✅ green | yes |  |  |
| 94 | `strf_translate_lower` | ltc_strings | 164 | ✅ green | yes |  |  |
| 95 | `strf_replace_all` | ltc_strings | 165 | ✅ green | yes |  |  |
| 96 | `strf_replace_first` | ltc_strings | 166 | ✅ green | yes |  |  |
| 97 | `strcmp_co` | ltc_strings | 102 | ✅ green | yes |  |  |
| 98 | `strcmp_cn` | ltc_strings | 103 | ✅ green | yes |  |  |
| 99 | `strcmp_ca` | ltc_strings | 104 | ✅ green | yes |  |  |
| 100 | `strcmp_na` | ltc_strings | 105 | ✅ green | yes |  |  |
| 101 | `strcmp_cs` | ltc_strings | 106 | ✅ green | yes |  |  |
| 102 | `strcmp_ns` | ltc_strings | 107 | ✅ green | yes |  |  |
| 103 | `strcmp_cp` | ltc_strings | 108 | ✅ green | yes |  |  |
| 104 | `strcmp_np` | ltc_strings | 109 | ✅ green | yes |  |  |
| 105 | `pattern_starts_with` | ltc_strings | 110 | ✅ green | yes |  |  |
| 106 | `pattern_ends_with` | ltc_strings | 111 | ✅ green | yes |  |  |
| 107 | `regex_anchor_start` | ltc_strings | 62 | ✅ green | yes |  |  |
| 108 | `regex_anchor_end` | ltc_strings | 63 | ✅ green | yes |  |  |
| 109 | `regex_char_class` | ltc_strings | 64 | ✅ green | yes |  |  |
| 110 | `regex_negated_char_class` | ltc_strings | 65 | ✅ green | yes |  |  |
| 111 | `regex_digit` | ltc_strings | 66 | ✅ green | yes |  |  |
| 112 | `regex_non_digit` | ltc_strings | 67 | ✅ green | yes |  |  |
| 113 | `regex_whitespace` | ltc_strings | 68 | ✅ green | yes |  |  |
| 114 | `regex_non_whitespace` | ltc_strings | 69 | ✅ green | yes |  |  |
| 115 | `regex_word_char` | ltc_strings | 70 | ✅ green | yes |  |  |
| 116 | `regex_non_word_char` | ltc_strings | 71 | ✅ green | yes |  |  |
| 117 | `regex_quantifier_optional` | ltc_strings | 72 | ✅ green | yes |  |  |
| 118 | `regex_quantifier_star` | ltc_strings | 73 | ✅ green | yes |  |  |
| 119 | `regex_quantifier_plus` | ltc_strings | 74 | ✅ green | yes |  |  |
| 120 | `regex_quantifier_range` | ltc_strings | 75 | ✅ green | yes |  |  |
| 121 | `regex_quantifier_lazy` | ltc_strings | 76 | ✅ green | yes |  |  |
| 122 | `regex_quantifier_possessive` | ltc_strings | 77 | ✅ green | yes |  |  |
| 123 | `regex_lookahead` | ltc_strings | 78 | ✅ green | yes |  |  |
| 124 | `regex_negative_lookahead` | ltc_strings | 79 | ✅ green | yes |  |  |
| 125 | `regex_lookbehind` | ltc_strings | 80 | ✅ green | yes |  |  |
| 126 | `regex_negative_lookbehind` | ltc_strings | 81 | ✅ green | yes |  |  |
| 127 | `regex_unicode_property` | ltc_strings | 82 | ✅ green | yes |  |  |
| 128 | `regex_find_statement` | ltc_strings | 83 | ✅ green | yes |  |  |
| 129 | `regex_replace_statement` | ltc_strings | 84 | ✅ green | yes |  |  |
| 130 | `array_value_constructor` | ltc_internal_tables | 6 | ✅ green | yes |  |  |
| 131 | `struct_value_constructor` | ltc_internal_tables | 60 | ✅ green | yes |  |  |
| 132 | `meth_filter` | ltc_internal_tables | 58 | ✅ green | yes |  |  |
| 133 | `itab_sort_ascending` | ltc_internal_tables | 57, 139 | ✅ green | yes |  |  |
| 134 | `itab_sort_descending` | ltc_internal_tables | 140 | ✅ green | yes |  |  |
| 135 | `itab_read_binary_search` | ltc_internal_tables | 141 | ✅ green | removing `SORT` yes, removing `BINARY SEARCH` no (equivalent, off) |  |  |
| 136 | `itab_first_line` | ltc_internal_tables | 142 | ✅ green | yes |  |  |
| 137 | `itab_last_line` | ltc_internal_tables | 143 | ✅ green | yes |  |  |
| 138 | `itab_line_exists` | ltc_internal_tables | 144 | ✅ green | yes |  |  |
| 139 | `itab_not_line_exists` | ltc_internal_tables | 145 | ✅ green | yes |  |  |
| 140 | `itab_append` | ltc_internal_tables | 146 | ✅ green | yes |  |  |
| 141 | `itab_insert_index_1` | ltc_internal_tables | 147 | ✅ green | yes |  |  |
| 142 | `itab_insert` | ltc_internal_tables | 148 | ✅ green | yes |  |  |
| 143 | `itab_collect` | ltc_internal_tables | 149 | ✅ green | yes |  |  |
| 144 | `itab_modify` | ltc_internal_tables | 150 | ✅ green | yes |  |  |
| 145 | `itab_delete` | ltc_internal_tables | 151 | ✅ green | yes |  |  |
| 146 | `itab_delete_adj_duplicates` | ltc_internal_tables | 59, 152 | ✅ green | yes |  |  |
| 147 | `texpr_optional` | ltc_internal_tables | 153 | ✅ green | yes |  |  |
| 148 | `texpr_default` | ltc_internal_tables | 154 | ✅ green | yes |  |  |
| 149 | `ctor_value_base` | ltc_internal_tables | 155 | ✅ green | yes |  |  |
| 150 | `ctor_corresponding_mapping` | ltc_internal_tables | 156 | ✅ green | yes |  |  |
| 151 | `ctor_reduce_sum` | ltc_internal_tables | 157 | ✅ green | yes |  |  |
| 152 | `sql_where_and` | ltc_open_sql | 167 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 153 | `sql_where_or` | ltc_open_sql | 168 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 154 | `sql_where_comparison` | ltc_open_sql | 169 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 155 | `sql_select_single` | ltc_open_sql | 170 | ✅ green | no (equivalent, off) |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 156 | `sql_up_to_rows` | ltc_open_sql | 171 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 157 | `sql_distinct` | ltc_open_sql | 172 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 158 | `sql_order_by_ascending` | ltc_open_sql | 173 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 159 | `sql_order_by_descending` | ltc_open_sql | 174 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 160 | `sql_sum` | ltc_open_sql | 175 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 161 | `sql_count` | ltc_open_sql | 176 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 162 | `sql_min` | ltc_open_sql | 177 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 163 | `sql_max` | ltc_open_sql | 178 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 164 | `sql_inner_join` | ltc_open_sql | 179 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 165 | `sql_left_outer_join` | ltc_open_sql | 180 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 166 | `sql_for_all_entries` | ltc_open_sql | 181 | ✅ green | yes |  | SQL via open-abap `cl_osql_test_environment` (SQLite) + `fixtures/mutation-targets/ddic-stubs` |
| 167 | `auth_check` | ltc_side_effects | 182 | ❌ red | no | KI-5: `AUTHORITY-CHECK` succeeds by default | `abap.authorityCheck: true` |
| 168 | `tx_commit` | ltc_side_effects | 183 | ✅ green | only removing the call |  | the test double redefines `do_commit`/`do_rollback`: removing the call in `tx_*` is killable, removing `COMMIT WORK`/`ROLLBACK WORK` in `do_*` is never executed (NoCoverage), as expected (ADR-001) |
| 169 | `tx_rollback` | ltc_side_effects | 184 | ✅ green | only removing the call |  | the test double redefines `do_commit`/`do_rollback`: removing the call in `tx_*` is killable, removing `COMMIT WORK`/`ROLLBACK WORK` in `do_*` is never executed (NoCoverage), as expected (ADR-001) |
| 170 | `msg_type_error` | ltc_side_effects | 185 | ✅ green | yes |  | `MESSAGE e001(00) WITH … INTO DATA(…)` sets sy-msgty correctly in open-abap |
| 171 | `strf_strlen` | ltc_strings | 187 | ✅ green | yes |  |  |

## Mutation run

`stryker-abap run` on the fixture with all default operators (`npm run test:e2e`): 908 mutants, 0 of them
compile errors; 878 Killed, 2 Timeout, 24 Survived, 4 NoCoverage, score 96.92 %. The end-to-end test checks every
mutation of table 2 (`expected-table2.ts`): it is in the report and is killed by the test of its method, with these
exceptions:

| Row | Method | Mutation | Status | Reason |
|---|---|---|---|---|
| 138 | `exc_catch_specific` | `CATCH cx_sy_zerodivide` → `CATCH cx_root` | Survived | Equivalent: `100 / iv_divisor` (type `i`) can only raise `cx_sy_zerodivide`; a broader `CATCH` changes nothing |
| 183 | `do_commit` | Remove `COMMIT WORK` | NoCoverage | The test double redefines `do_commit`, expected (see row 168 above); appears as `BlockStatement.MethodBodyRemoval` |
| 184 | `do_rollback` | Remove `ROLLBACK WORK` | NoCoverage | as row 183 |
| 221 | `sql_up_to_rows` | `ORDER BY carrid, connid, fldate` → `DESCENDING` (3 mutants) | Survived | The test only counts the rows; the order does not matter for it. Killed in `sql_order_default` of `fixtures/statement-targets` |
| 141 | `itab_read_binary_search` | Remove `BINARY SEARCH` | not in the run | equivalent, off by default |
| 170 | `sql_select_single` | `SELECT SINGLE` → `UP TO 1 ROWS … ENDSELECT` | not in the run | equivalent, off by default |

Further survivors: `AbapNumericLiteral.ZeroToOne` in `flow_return` (`< 0` → `< 1` is the same
as `<= 0` for integers, and for `0` both branches return `0`: equivalent, like `EqualityOperator.LessThanBoundary`
there) and in `auth_check` (`sy-subrc = 1` is visible only with an authorised user; the test deliberately checks only
the non-existent user, see row 167 above). The timeout is `+= 1` → `+= 0` in `cond_while` (endless loop, counts as
killed).
