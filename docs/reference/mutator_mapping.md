# Mutator mapping for ZCL_MUTATION_TARGETS

Each row names a mutator, the method of the class `ZCL_MUTATION_TARGETS` that represents the unmutated behaviour, and the local test class that calls this method. The test methods have the same names as the methods of the class.

**Legend origin:** Stryker = taken over from Stryker's list · ABAP = missing in Stryker, ABAP-specific · n/a = not applicable in ABAP

**Operator:** group and operator of stryker-abap that produce the row's mutation. With `Group` or `Group.Operator` they can be switched on and off in `abap.mutators` and `mutator.excludedMutations`; *(off)* = off by default, can be turned on only via `Group.Operator` in `include`. A fixture method can trigger further mutations (e.g. `BlockStatement.MethodBodyRemoval`); the complete expectations are in `packages/engine/test/mutators/expected-table1.ts` and `expected-regex.ts`; all operators are shown by `stryker-abap list-mutators` and the [`mutators.md`](mutators.md) generated from it (with the examples of this table). For section 2 the expectations are in `expected-table2.ts`.

**Test classes:** `ltc_operators`, `ltc_control_flow`, `ltc_strings`, `ltc_internal_tables`, `ltc_open_sql`, `ltc_side_effects`

## 1. Mutators taken over from Stryker

| # | Category | Mutation (original → mutated) | Origin | Method | Test class | Operator |
|---|---|---|---|---|---|---|
| 1 | Arithmetic Operator | `a + b` → `a - b` | Stryker | `arith_addition` | ltc_operators | `ArithmeticOperator.AdditionNegation` |
| 2 | Arithmetic Operator | `a - b` → `a + b` | Stryker | `arith_subtraction` | ltc_operators | `ArithmeticOperator.SubtractionNegation` |
| 3 | Arithmetic Operator | `a * b` → `a / b` | Stryker | `arith_multiplication` | ltc_operators | `ArithmeticOperator.MultiplicationNegation` |
| 4 | Arithmetic Operator | `a / b` → `a * b` | Stryker | `arith_division` | ltc_operators | `ArithmeticOperator.DivisionNegation` |
| 5 | Arithmetic Operator | `a MOD b` → `a * b` | Stryker | `arith_modulo` | ltc_operators | `ArithmeticOperator.RemainderToMultiplication` |
| 6 | Array Declaration | `VALUE #( ( 1 ) ( 2 ) ( 3 ) )` → `VALUE #( )` | Stryker | `array_value_constructor` | ltc_internal_tables | `ArrayDeclaration.ValueConstructorItemsRemoval` |
| 7 | Assignment Expression | `x += y` → `x -= y` | Stryker | `assign_add_operator` | ltc_operators | `AssignmentOperator.AdditionAssignmentNegation` |
| 8 | Assignment Expression | `x -= y` → `x += y` | Stryker | `assign_subtract_operator` | ltc_operators | `AssignmentOperator.SubtractionAssignmentNegation` |
| 9 | Assignment Expression | `x *= y` → `x /= y` | Stryker | `assign_multiply_operator` | ltc_operators | `AssignmentOperator.MultiplicationAssignmentNegation` |
| 10 | Assignment Expression | `x /= y` → `x *= y` | Stryker | `assign_divide_operator` | ltc_operators | `AssignmentOperator.DivisionAssignmentNegation` |
| 11 | Assignment Expression | `ADD y TO x` → `SUBTRACT y FROM x` | Stryker | `assign_add_statement` | ltc_operators | `AssignmentOperator.AddToSubtract` |
| 12 | Assignment Expression | `SUBTRACT y FROM x` → `ADD y TO x` | Stryker | `assign_subtract_statement` | ltc_operators | `AssignmentOperator.SubtractToAdd` |
| 13 | Assignment Expression | `MULTIPLY x BY y` → `DIVIDE x BY y` | Stryker | `assign_multiply_statement` | ltc_operators | `AssignmentOperator.MultiplyToDivide` |
| 14 | Assignment Expression | `DIVIDE x BY y` → `MULTIPLY x BY y` | Stryker | `assign_divide_statement` | ltc_operators | `AssignmentOperator.DivideToMultiply` |
| 15 | Assignment Expression | `<<=`, `>>=`, `>>>=`, `&=`, `\|=`, `??=` | n/a | – | – | – |
| 16 | Block Statement | Empty the method body | Stryker | `block_method_body` | ltc_control_flow | `BlockStatement.MethodBodyRemoval` |
| 17 | Block Statement | Empty `IF … ENDIF` | Stryker | `block_if` | ltc_control_flow | `BlockStatement.IfBodyRemoval` |
| 18 | Block Statement | Empty `LOOP … ENDLOOP` | Stryker | `block_loop` | ltc_control_flow | `BlockStatement.LoopBodyRemoval` |
| 19 | Block Statement | Empty `DO … ENDDO` | Stryker | `block_do` | ltc_control_flow | `BlockStatement.DoBodyRemoval` |
| 20 | Block Statement | Empty `WHILE … ENDWHILE` ⚠️ | Stryker | `block_while` | ltc_control_flow | `BlockStatement.WhileBodyRemoval` *(off)* |
| 21 | Block Statement | Empty the `WHEN` block in `CASE` | Stryker | `case_when` | ltc_control_flow | `BlockStatement.WhenBodyRemoval` |
| 22 | Block Statement | Empty the `TRY` block | Stryker | `exc_catch_specific` | ltc_control_flow | `BlockStatement.TryBodyRemoval` |
| 23 | Boolean Literal | `abap_true` → `abap_false` | Stryker | `bool_true_literal` | ltc_operators | `BooleanLiteral.TrueNegation` |
| 24 | Boolean Literal | `abap_false` → `abap_true` | Stryker | `bool_false_literal` | ltc_operators | `BooleanLiteral.FalseNegation` |
| 25 | Boolean Literal | `'X'` → `' '` | Stryker | `bool_char_x` | ltc_operators | `BooleanLiteral.CharTrueNegation` |
| 26 | Boolean Literal | `' '` → `'X'` | Stryker | `bool_char_space` | ltc_operators | `BooleanLiteral.CharFalseNegation` |
| 27 | Boolean Literal | `NOT ( a = b )` → `a = b` | Stryker | `bool_not_removal` | ltc_operators | `BooleanLiteral.NotRemoval` |
| 28 | Checked Statement | `checked( … )` → without | n/a | – | – | – |
| 29 | Conditional Expression | `IF a > b` → `IF true` / `IF false` | Stryker | `cond_if` | ltc_control_flow | `ConditionalExpression.IfConditionToTrue`, `ConditionalExpression.IfConditionToFalse` |
| 30 | Conditional Expression | `ELSEIF cond` → `ELSEIF true` / `false` | Stryker | `cond_elseif` | ltc_control_flow | `ConditionalExpression.ElseIfConditionToTrue`, `ConditionalExpression.ElseIfConditionToFalse` |
| 31 | Conditional Expression | `WHILE cond` → `WHILE false` (or `true` ⚠️) | Stryker | `cond_while` | ltc_control_flow | `ConditionalExpression.WhileConditionToTrue` *(off)*, `ConditionalExpression.WhileConditionToFalse` |
| 32 | Conditional Expression | `CHECK cond` → `CHECK true` / `false` | Stryker | `flow_check` | ltc_control_flow | `ConditionalExpression.CheckConditionToTrue`, `ConditionalExpression.CheckConditionToFalse` |
| 33 | Conditional Expression | `COND #( WHEN cond … )` → `WHEN true` / `false` | Stryker | `cond_operator` | ltc_control_flow | `ConditionalExpression.WhenConditionToTrue`, `ConditionalExpression.WhenConditionToFalse` |
| 34 | Conditional Expression | `LOOP … WHERE cond` → `WHERE true` / `false` | Stryker | `cond_loop_where` | ltc_control_flow | `ConditionalExpression.LoopWhereConditionToTrue`, `ConditionalExpression.LoopWhereConditionToFalse` |
| 35 | Equality Operator | `a < b` → `a <= b` / `a >= b` | Stryker | `eq_less_than` | ltc_operators | `EqualityOperator.LessThanBoundary`, `EqualityOperator.LessThanNegation` |
| 36 | Equality Operator | `a <= b` → `a < b` / `a > b` | Stryker | `eq_less_equal` | ltc_operators | `EqualityOperator.LessThanEqualBoundary`, `EqualityOperator.LessThanEqualNegation` |
| 37 | Equality Operator | `a > b` → `a >= b` / `a <= b` | Stryker | `eq_greater_than` | ltc_operators | `EqualityOperator.GreaterThanBoundary`, `EqualityOperator.GreaterThanNegation` |
| 38 | Equality Operator | `a >= b` → `a > b` / `a < b` | Stryker | `eq_greater_equal` | ltc_operators | `EqualityOperator.GreaterThanEqualBoundary`, `EqualityOperator.GreaterThanEqualNegation` |
| 39 | Equality Operator | `a = b` → `a <> b` | Stryker | `eq_equal` | ltc_operators | `EqualityOperator.EqualityNegation` |
| 40 | Equality Operator | `a <> b` → `a = b` | Stryker | `eq_not_equal` | ltc_operators | `EqualityOperator.InequalityNegation` |
| 41 | Equality Operator | `a LT b` → `a LE b` / `a GE b` | Stryker | `eq_lt_keyword` | ltc_operators | `EqualityOperator.LessThanBoundary`, `EqualityOperator.LessThanNegation` |
| 42 | Equality Operator | `a LE b` → `a LT b` / `a GT b` | Stryker | `eq_le_keyword` | ltc_operators | `EqualityOperator.LessThanEqualBoundary`, `EqualityOperator.LessThanEqualNegation` |
| 43 | Equality Operator | `a GT b` → `a GE b` / `a LE b` | Stryker | `eq_gt_keyword` | ltc_operators | `EqualityOperator.GreaterThanBoundary`, `EqualityOperator.GreaterThanNegation` |
| 44 | Equality Operator | `a GE b` → `a GT b` / `a LT b` | Stryker | `eq_ge_keyword` | ltc_operators | `EqualityOperator.GreaterThanEqualBoundary`, `EqualityOperator.GreaterThanEqualNegation` |
| 45 | Equality Operator | `a EQ b` → `a NE b` | Stryker | `eq_eq_keyword` | ltc_operators | `EqualityOperator.EqualityNegation` |
| 46 | Equality Operator | `a NE b` → `a EQ b` | Stryker | `eq_ne_keyword` | ltc_operators | `EqualityOperator.InequalityNegation` |
| 47 | Equality Operator | `===`, `!==` | n/a | – | – | – |
| 48 | Logical Operator | `AND` → `OR` | Stryker | `logic_and` | ltc_operators | `LogicalOperator.AndNegation` |
| 49 | Logical Operator | `OR` → `AND` | Stryker | `logic_or` | ltc_operators | `LogicalOperator.OrNegation` |
| 50 | Logical Operator | `??` → `AND` | n/a | – | – | – |
| 51 | Method Expression | `to_upper( )` → `to_lower( )` | Stryker | `meth_to_upper` | ltc_strings | `MethodExpression.ToUpperToLower` |
| 52 | Method Expression | `to_lower( )` → `to_upper( )` | Stryker | `meth_to_lower` | ltc_strings | `MethodExpression.ToLowerToUpper` |
| 53 | Method Expression | `nmin( )` → `nmax( )` | Stryker | `meth_nmin` | ltc_operators | `MethodExpression.NminToNmax` |
| 54 | Method Expression | `nmax( )` → `nmin( )` | Stryker | `meth_nmax` | ltc_operators | `MethodExpression.NmaxToNmin` |
| 55 | Method Expression | Remove `substring( )` | Stryker | `meth_substring` | ltc_strings | `MethodExpression.SubstringRemoval` |
| 56 | Method Expression | Remove `reverse( )` | Stryker | `meth_reverse` | ltc_strings | `MethodExpression.ReverseRemoval` |
| 57 | Method Expression | Remove `SORT` | Stryker | `itab_sort_ascending` | ltc_internal_tables | `MethodExpression.SortRemoval` |
| 58 | Method Expression | Remove `FILTER #( )` | Stryker | `meth_filter` | ltc_internal_tables | `MethodExpression.FilterRemoval` |
| 59 | Method Expression | Remove `DELETE ADJACENT DUPLICATES` (Distinct) | Stryker | `itab_delete_adj_duplicates` | ltc_internal_tables | `MethodExpression.DeleteAdjacentDuplicatesRemoval` |
| 60 | Object Literal | `VALUE #( category = 'A' value = 42 )` → `VALUE #( )` | Stryker | `struct_value_constructor` | ltc_internal_tables | `ObjectLiteral.ValueConstructorFieldsRemoval` |
| 61 | Optional Chaining | `foo?.bar` → `foo.bar` | n/a | – | – | – |
| 62 | Regex | `^abc` → `abc` | Stryker | `regex_anchor_start` | ltc_strings | `Regex.AnchorStartRemoval` |
| 63 | Regex | `abc$` → `abc` | Stryker | `regex_anchor_end` | ltc_strings | `Regex.AnchorEndRemoval` |
| 64 | Regex | `[abc]` → `[^abc]` | Stryker | `regex_char_class` | ltc_strings | `Regex.CharacterClassNegation` |
| 65 | Regex | `[^abc]` → `[abc]` | Stryker | `regex_negated_char_class` | ltc_strings | `Regex.CharacterClassNegation` |
| 66 | Regex | `\d` → `\D` | Stryker | `regex_digit` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 67 | Regex | `\D` → `\d` | Stryker | `regex_non_digit` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 68 | Regex | `\s` → `\S` | Stryker | `regex_whitespace` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 69 | Regex | `\S` → `\s` | Stryker | `regex_non_whitespace` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 70 | Regex | `\w` → `\W` | Stryker | `regex_word_char` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 71 | Regex | `\W` → `\w` | Stryker | `regex_non_word_char` | ltc_strings | `Regex.PredefinedCharacterClassNegation` |
| 72 | Regex | `u?` → `u` | Stryker | `regex_quantifier_optional` | ltc_strings | `Regex.QuantifierRemoval` |
| 73 | Regex | `b*` → `b` | Stryker | `regex_quantifier_star` | ltc_strings | `Regex.QuantifierRemoval` |
| 74 | Regex | `b+` → `b` | Stryker | `regex_quantifier_plus` | ltc_strings | `Regex.QuantifierRemoval` |
| 75 | Regex | `b{1,3}` → `b` | Stryker | `regex_quantifier_range` | ltc_strings | `Regex.QuantifierRemoval` |
| 76 | Regex | `b+?` → `b` | Stryker | `regex_quantifier_lazy` | ltc_strings | `Regex.QuantifierRemoval` |
| 77 | Regex | `b++` → `b` | Stryker | `regex_quantifier_possessive` | ltc_strings | `Regex.QuantifierRemoval` |
| 78 | Regex | `(?=bar)` → `(?!bar)` | Stryker | `regex_lookahead` | ltc_strings | `Regex.LookaroundNegation` |
| 79 | Regex | `(?!bar)` → `(?=bar)` | Stryker | `regex_negative_lookahead` | ltc_strings | `Regex.LookaroundNegation` |
| 80 | Regex | `(?<=EUR )` → `(?<!EUR )` | Stryker | `regex_lookbehind` | ltc_strings | `Regex.LookaroundNegation` |
| 81 | Regex | `(?<!EUR )` → `(?<=EUR )` | Stryker | `regex_negative_lookbehind` | ltc_strings | `Regex.LookaroundNegation` |
| 82 | Regex | `\p{Lu}` → `\P{Lu}` | Stryker | `regex_unicode_property` | ltc_strings | `Regex.UnicodeCharacterClassNegation` |
| 83 | Regex | Mutate the pattern in `FIND PCRE` | Stryker | `regex_find_statement` | ltc_strings | `Regex.PredefinedCharacterClassNegation`, `Regex.QuantifierRemoval` |
| 84 | Regex | Mutate the pattern in `REPLACE … PCRE` | Stryker | `regex_replace_statement` | ltc_strings | `Regex.PredefinedCharacterClassNegation`, `Regex.QuantifierRemoval` |
| 85 | String Literal | `'Hello'` → `''` | Stryker | `str_text_literal` | ltc_strings | `StringLiteral.FilledStringToEmpty` |
| 86 | String Literal | `` `Hello` `` → ` `` ` | Stryker | `str_string_literal` | ltc_strings | `StringLiteral.FilledStringToEmpty` |
| 87 | String Literal | ` `` ` → `` `Stryker was here!` `` | Stryker | `str_empty_literal` | ltc_strings | `StringLiteral.EmptyStringToFilled` |
| 88 | String Literal | `\|Hello { name }\|` → `\|\|` | Stryker | `str_template` | ltc_strings | `StringLiteral.TemplateToEmpty` |
| 89 | Unary Operator | `- a` → `a` | Stryker | `unary_minus` | ltc_operators | `UnaryOperator.MinusRemoval` |
| 90 | Unary Operator | `+a` → `-a` | n/a | – | – | – |
| 91 | Update Operator | `a++`, `a--`, `++a`, `--a` | n/a | – | – | – |

## 2. ABAP-specific mutators missing in Stryker

| # | Category | Mutation (original → mutated) | Origin | Method | Test class | Operator |
|---|---|---|---|---|---|---|
| 92 | Initial check | `IF lv_variable IS INITIAL` → `IS NOT INITIAL` | ABAP | `init_is_initial` | ltc_control_flow | `AbapInitialCheck.IsInitialNegation` |
| 93 | Initial check | `IF lv_variable IS NOT INITIAL` → `IS INITIAL` | ABAP | `init_is_not_initial` | ltc_control_flow | `AbapInitialCheck.IsNotInitialNegation` |
| 94 | References | `IS BOUND` → `IS NOT BOUND` / remove the check | ABAP | `ref_is_bound` | ltc_control_flow | `AbapReferenceCheck.IsBoundNegation`, `AbapReferenceCheck.BoundCheckRemoval` ¹ |
| 95 | References | `IS NOT BOUND` → `IS BOUND` | ABAP | `ref_is_not_bound` | ltc_control_flow | `AbapReferenceCheck.IsNotBoundNegation`, `AbapReferenceCheck.BoundCheckRemoval` ¹ |
| 96 | Field symbols | `IS ASSIGNED` → `IS NOT ASSIGNED` / remove the check | ABAP | `fs_is_assigned` | ltc_control_flow | `AbapReferenceCheck.IsAssignedNegation`, `AbapReferenceCheck.AssignedCheckRemoval` ¹ |
| 97 | Field symbols | `IS NOT ASSIGNED` → `IS ASSIGNED` | ABAP | `fs_is_not_assigned` | ltc_control_flow | `AbapReferenceCheck.IsNotAssignedNegation`, `AbapReferenceCheck.AssignedCheckRemoval` ¹ |
| 98 | Optional parameters | `IS SUPPLIED` → `IS NOT SUPPLIED` | ABAP | `param_is_supplied` | ltc_control_flow | `AbapSuppliedCheck.IsSuppliedNegation` |
| 99 | Optional parameters | `IS NOT SUPPLIED` → `IS SUPPLIED` | ABAP | `param_is_not_supplied` | ltc_control_flow | `AbapSuppliedCheck.IsNotSuppliedNegation` |
| 100 | Return code | `sy-subrc = 0` → `sy-subrc <> 0` / remove the check | ABAP | `subrc_equal_zero` | ltc_control_flow | `AbapSubrc.SubrcEqualityNegation` ¹, `AbapSubrc.SubrcCheckRemoval` ¹ |
| 101 | Return code | `sy-subrc <> 0` → `sy-subrc = 0` | ABAP | `subrc_not_equal_zero` | ltc_control_flow | `AbapSubrc.SubrcInequalityNegation` ¹, `AbapSubrc.SubrcCheckRemoval` ¹ |
| 102 | String comparison | `CO` → `CN` | ABAP | `strcmp_co` | ltc_strings | `AbapStringCompare.CoToCn` |
| 103 | String comparison | `CN` → `CO` | ABAP | `strcmp_cn` | ltc_strings | `AbapStringCompare.CnToCo` |
| 104 | String comparison | `CA` → `NA` | ABAP | `strcmp_ca` | ltc_strings | `AbapStringCompare.CaToNa` |
| 105 | String comparison | `NA` → `CA` | ABAP | `strcmp_na` | ltc_strings | `AbapStringCompare.NaToCa` |
| 106 | String comparison | `CS` → `NS` | ABAP | `strcmp_cs` | ltc_strings | `AbapStringCompare.CsToNs` |
| 107 | String comparison | `NS` → `CS` | ABAP | `strcmp_ns` | ltc_strings | `AbapStringCompare.NsToCs` |
| 108 | String comparison | `CP` → `NP` | ABAP | `strcmp_cp` | ltc_strings | `AbapStringCompare.CpToNp` |
| 109 | String comparison | `NP` → `CP` | ABAP | `strcmp_np` | ltc_strings | `AbapStringCompare.NpToCp` |
| 110 | Pattern | `CP 'abc*'` → `CP '*abc'` | ABAP | `pattern_starts_with` | ltc_strings | `AbapPattern.PrefixToSuffix` |
| 111 | Pattern | `CP '*abc'` → `CP 'abc*'` | ABAP | `pattern_ends_with` | ltc_strings | `AbapPattern.SuffixToPrefix` |
| 112 | Interval | `BETWEEN` → `NOT BETWEEN` | ABAP | `interval_between` | ltc_control_flow | `AbapInterval.BetweenNegation` |
| 113 | Interval | `NOT BETWEEN` → `BETWEEN` | ABAP | `interval_not_between` | ltc_control_flow | `AbapInterval.NotBetweenNegation` |
| 114 | Range table | `IN lt_range` → `NOT IN lt_range` | ABAP | `range_in` | ltc_control_flow | `AbapInterval.InNegation` |
| 115 | Range table | `NOT IN lt_range` → `IN lt_range` | ABAP | `range_not_in` | ltc_control_flow | `AbapInterval.NotInNegation` |
| 116 | Logical equivalence | `EQUIV` → `AND` / `OR` | ABAP | `logic_equiv` | ltc_operators | `AbapEquiv.EquivToAnd`, `AbapEquiv.EquivToOr` |
| 117 | Boolean function | `xsdbool( c )` → `xsdbool( NOT c )` | ABAP | `bool_xsdbool` | ltc_operators | `AbapBoolFunction.ConditionNegation` ¹ |
| 118 | Boolean function | `boolc( c )` → `boolc( NOT c )` | ABAP | `bool_boolc` | ltc_operators | `AbapBoolFunction.ConditionNegation` ¹ |
| 119 | Integer arithmetic | `DIV` → `MOD` / `/` | ABAP | `arith_div` | ltc_operators | `AbapIntegerArithmetic.DivToMod`, `AbapIntegerArithmetic.DivToDivision` |
| 120 | Integer arithmetic | `MOD` → `DIV` | ABAP | `arith_modulo` | ltc_operators | `AbapIntegerArithmetic.ModToDiv` |
| 121 | Integer arithmetic | `a ** b` → `a * b` | ABAP | `arith_power` | ltc_operators | `AbapIntegerArithmetic.PowerToMultiplication` |
| 122 | Rounding | `ceil( )` → `floor( )` | ABAP | `round_ceil` | ltc_operators | `AbapRounding.CeilToFloor` |
| 123 | Rounding | `floor( )` → `ceil( )` | ABAP | `round_floor` | ltc_operators | `AbapRounding.FloorToCeil` |
| 124 | Rounding | `round( )` → `trunc( )` / change the rounding mode | ABAP | `round_round` | ltc_operators | `AbapRounding.RoundToTrunc`, `AbapRounding.RoundingModeChange` |
| 125 | Numeric literal | `0` → `1` | ABAP | `literal_zero` | ltc_operators | `AbapNumericLiteral.ZeroToOne` |
| 126 | Numeric literal | `19` → `18` / `20` | ABAP | `literal_number` | ltc_operators | `AbapNumericLiteral.NumberDecrement`, `AbapNumericLiteral.NumberIncrement` |
| 127 | Loop boundary | `DO n TIMES` → `DO n - 1 TIMES` / `n + 1` | ABAP | `loop_do_times` | ltc_control_flow | `AbapLoopBoundary.DoTimesDecrement`, `AbapLoopBoundary.DoTimesIncrement` |
| 128 | Loop boundary | `LOOP … FROM x TO y` → boundaries ±1 | ABAP | `loop_from_to` | ltc_control_flow | `AbapLoopBoundary.FromDecrement`, `…FromIncrement`, `…ToDecrement`, `…ToIncrement` |
| 129 | Loop boundary | Remove the `WHERE` clause in `LOOP` | ABAP | `cond_loop_where` | ltc_control_flow | `AbapLoopBoundary.WhereRemoval` ¹ |
| 130 | Flow control | `EXIT` → `CONTINUE` | ABAP | `flow_exit` | ltc_control_flow | `AbapFlowControl.ExitToContinue` |
| 131 | Flow control | `CONTINUE` → `EXIT` | ABAP | `flow_continue` | ltc_control_flow | `AbapFlowControl.ContinueToExit` |
| 132 | Flow control | Remove `CHECK` | ABAP | `flow_check` | ltc_control_flow | `AbapFlowControl.CheckRemoval` ¹ |
| 133 | Flow control | Remove `RETURN` | ABAP | `flow_return` | ltc_control_flow | `AbapFlowControl.ReturnRemoval` |
| 134 | CASE | Remove a `WHEN` branch / remove `WHEN OTHERS` | ABAP | `case_when` | ltc_control_flow | `AbapCaseSwitch.CaseWhenRemoval`, `AbapCaseSwitch.CaseWhenOthersRemoval` ¹ |
| 135 | SWITCH | Remove a `WHEN` branch / change the `ELSE` value | ABAP | `switch_operator` | ltc_control_flow | `AbapCaseSwitch.SwitchWhenRemoval`, `AbapCaseSwitch.ElseValueRemoval` |
| 136 | COND | Change the `ELSE` value / remove | ABAP | `cond_operator` | ltc_control_flow | `AbapCaseSwitch.ElseValueRemoval` ² |
| 137 | Exceptions | Remove `RAISE EXCEPTION` | ABAP | `exc_raise` | ltc_control_flow | `AbapException.RaiseRemoval` ¹ |
| 138 | Exceptions | `CATCH cx_sy_zerodivide` → `CATCH cx_root` | ABAP | `exc_catch_specific` | ltc_control_flow | `AbapException.CatchToCxRoot` |
| 139 | Tables: sorting | `SORT … ASCENDING` → `DESCENDING` | ABAP | `itab_sort_ascending` | ltc_internal_tables | `AbapItabSort.AscendingToDescending` |
| 140 | Tables: sorting | `SORT … DESCENDING` → `ASCENDING` | ABAP | `itab_sort_descending` | ltc_internal_tables | `AbapItabSort.DescendingToAscending` |
| 141 | Tables: reading | Remove `BINARY SEARCH` ⓔ / remove the `SORT` before it | ABAP | `itab_read_binary_search` | ltc_internal_tables | `AbapItabRead.BinarySearchRemoval` *(off)*; `SORT` before it: `MethodExpression.SortRemoval` |
| 142 | Tables: reading | `itab[ 1 ]` → `itab[ lines( itab ) ]` | ABAP | `itab_first_line` | ltc_internal_tables | `AbapItabRead.FirstToLastLine` |
| 143 | Tables: reading | `itab[ lines( itab ) ]` → `itab[ 1 ]` | ABAP | `itab_last_line` | ltc_internal_tables | `AbapItabRead.LastToFirstLine` |
| 144 | Tables: reading | `line_exists( )` → `NOT line_exists( )` | ABAP | `itab_line_exists` | ltc_internal_tables | `AbapItabRead.LineExistsNegation` |
| 145 | Tables: reading | `NOT line_exists( )` → `line_exists( )` | ABAP | `itab_not_line_exists` | ltc_internal_tables | `AbapItabRead.NotLineExistsNegation` ¹ |
| 146 | Tables: modifying | `APPEND` → `INSERT … INDEX 1` / remove | ABAP | `itab_append` | ltc_internal_tables | `AbapItabModify.AppendToInsertFirst`, `AbapItabModify.AppendRemoval` |
| 147 | Tables: modifying | `INSERT … INDEX 1` → `APPEND` / remove | ABAP | `itab_insert_index_1` | ltc_internal_tables | `AbapItabModify.InsertFirstToAppend`, `AbapItabModify.InsertRemoval` |
| 148 | Tables: modifying | Remove `INSERT … INTO TABLE` | ABAP | `itab_insert` | ltc_internal_tables | `AbapItabModify.InsertRemoval` |
| 149 | Tables: modifying | `COLLECT` → `APPEND` | ABAP | `itab_collect` | ltc_internal_tables | `AbapItabModify.CollectToAppend` |
| 150 | Tables: modifying | Remove `MODIFY` | ABAP | `itab_modify` | ltc_internal_tables | `AbapItabModify.ModifyRemoval` |
| 151 | Tables: modifying | Remove `DELETE` | ABAP | `itab_delete` | ltc_internal_tables | `AbapItabModify.DeleteRemoval` |
| 152 | Tables: modifying | Remove `DELETE ADJACENT DUPLICATES` | ABAP | `itab_delete_adj_duplicates` | ltc_internal_tables | `AbapItabModify.DeleteAdjacentDuplicatesRemoval` ¹ |
| 153 | Table expression | Remove `OPTIONAL` | ABAP | `texpr_optional` | ltc_internal_tables | `AbapTableExpression.OptionalRemoval` ³ |
| 154 | Table expression | Remove `DEFAULT` | ABAP | `texpr_default` | ltc_internal_tables | `AbapTableExpression.DefaultRemoval` ³ |
| 155 | Constructor | Remove `BASE` in `VALUE #( BASE … )` | ABAP | `ctor_value_base` | ltc_internal_tables | `AbapConstructor.BaseRemoval` |
| 156 | Constructor | Remove `MAPPING` in `CORRESPONDING #( )` | ABAP | `ctor_corresponding_mapping` | ltc_internal_tables | `AbapConstructor.MappingRemoval` |
| 157 | Constructor | `REDUCE`: `INIT` 0 → 1 / sum → count | ABAP | `ctor_reduce_sum` | ltc_internal_tables | `AbapNumericLiteral.ZeroToOne` (INIT), `AbapConstructor.ReduceSumToCount` |
| 158 | String function | Remove `condense( )` | ABAP | `strf_condense` | ltc_strings | `AbapStringFunction.CondenseRemoval` |
| 159 | String function | `shift_left( )` → `shift_right( )` | ABAP | `strf_shift_left` | ltc_strings | `AbapStringFunction.ShiftLeftToRight` |
| 160 | String function | `shift_right( )` → `shift_left( )` | ABAP | `strf_shift_right` | ltc_strings | `AbapStringFunction.ShiftRightToLeft` |
| 161 | String function | `substring_before( )` → `substring_after( )` | ABAP | `strf_substring_before` | ltc_strings | `AbapStringFunction.SubstringBeforeToAfter` |
| 162 | String function | `substring_after( )` → `substring_before( )` | ABAP | `strf_substring_after` | ltc_strings | `AbapStringFunction.SubstringAfterToBefore` |
| 163 | String function | `TRANSLATE … TO UPPER CASE` → `LOWER CASE` | ABAP | `strf_translate_upper` | ltc_strings | `AbapStringFunction.TranslateUpperToLower` |
| 164 | String function | `TRANSLATE … TO LOWER CASE` → `UPPER CASE` | ABAP | `strf_translate_lower` | ltc_strings | `AbapStringFunction.TranslateLowerToUpper` |
| 165 | String function | `REPLACE ALL OCCURRENCES` → `REPLACE FIRST OCCURRENCE` | ABAP | `strf_replace_all` | ltc_strings | `AbapStringFunction.ReplaceAllToFirst` |
| 166 | String function | `REPLACE FIRST OCCURRENCE` → `REPLACE ALL OCCURRENCES` | ABAP | `strf_replace_first` | ltc_strings | `AbapStringFunction.ReplaceFirstToAll` |
| 167 | Open SQL: WHERE | `AND` → `OR` / remove the condition | ABAP | `sql_where_and` | ltc_open_sql | `AbapSqlWhere.AndToOr`, `AbapSqlWhere.ConditionRemoval` |
| 168 | Open SQL: WHERE | `OR` → `AND` | ABAP | `sql_where_or` | ltc_open_sql | `AbapSqlWhere.OrToAnd` |
| 169 | Open SQL: WHERE | `>` → `>=` / `<=` | ABAP | `sql_where_comparison` | ltc_open_sql | `AbapSqlWhere.GreaterThanBoundary`, `AbapSqlWhere.GreaterThanNegation` (all comparison operators as in `EqualityOperator`) |
| 170 | Open SQL: result | `SELECT SINGLE` → `SELECT … UP TO 1 ROWS` | ABAP | `sql_select_single` | ltc_open_sql | `AbapSqlResult.SingleToUpToOneRows` *(off)* ⓔ |
| 171 | Open SQL: result | `UP TO 2 ROWS` → `1` / `3` | ABAP | `sql_up_to_rows` | ltc_open_sql | `AbapSqlResult.UpToRowsDecrement`, `AbapSqlResult.UpToRowsIncrement` |
| 172 | Open SQL: result | Remove `DISTINCT` | ABAP | `sql_distinct` | ltc_open_sql | `AbapSqlResult.DistinctRemoval` |
| 173 | Open SQL: result | `ORDER BY … ASCENDING` → `DESCENDING` | ABAP | `sql_order_by_ascending` | ltc_open_sql | `AbapSqlResult.AscendingToDescending` |
| 174 | Open SQL: result | `ORDER BY … DESCENDING` → `ASCENDING` | ABAP | `sql_order_by_descending` | ltc_open_sql | `AbapSqlResult.DescendingToAscending` |
| 175 | Open SQL: aggregate | `SUM( )` → `COUNT( )` | ABAP | `sql_sum` | ltc_open_sql | `AbapSqlAggregate.SumToCount` |
| 176 | Open SQL: aggregate | `COUNT( )` → `SUM( )` | ABAP | `sql_count` | ltc_open_sql | `AbapSqlAggregate.CountToSum` |
| 177 | Open SQL: aggregate | `MIN( )` → `MAX( )` | ABAP | `sql_min` | ltc_open_sql | `AbapSqlAggregate.MinToMax` |
| 178 | Open SQL: aggregate | `MAX( )` → `MIN( )` | ABAP | `sql_max` | ltc_open_sql | `AbapSqlAggregate.MaxToMin` |
| 179 | Open SQL: Join | `INNER JOIN` → `LEFT OUTER JOIN` | ABAP | `sql_inner_join` | ltc_open_sql | `AbapSqlJoin.InnerToLeftOuter` |
| 180 | Open SQL: Join | `LEFT OUTER JOIN` → `INNER JOIN` | ABAP | `sql_left_outer_join` | ltc_open_sql | `AbapSqlJoin.LeftOuterToInner` |
| 181 | FOR ALL ENTRIES | Remove the check `IF itab IS NOT INITIAL` before it | ABAP | `sql_for_all_entries` | ltc_open_sql | `AbapForAllEntries.EmptyCheckRemoval` ¹ |
| 182 | Authorisations | Remove `AUTHORITY-CHECK` / invert the `sy-subrc` check | ABAP | `auth_check` | ltc_side_effects | `AbapAuthority.AuthorityCheckRemoval`; `sy-subrc`: `AbapSubrc` ¹ |
| 183 | Side effects | Remove `COMMIT WORK` (call `do_commit( )`) | ABAP | `tx_commit` | ltc_side_effects | `AbapSideEffect.CommitRemoval` ¹ ⁴ |
| 184 | Side effects | Remove `ROLLBACK WORK` (call `do_rollback( )`) | ABAP | `tx_rollback` | ltc_side_effects | `AbapSideEffect.RollbackRemoval` ¹ ⁴ |
| 185 | Side effects | `MESSAGE TYPE 'E'` → `'W'` / `'I'` | ABAP | `msg_type_error` | ltc_side_effects | `AbapSideEffect.ErrorToWarning`, `AbapSideEffect.ErrorToInfo` |
| 186 | Tables: reading | `lines( itab )` → `0` | ABAP | `sql_up_to_rows` | ltc_open_sql | `AbapItabRead.LinesToZero` ⁵ |
| 187 | String function | `strlen( text )` → `0` | ABAP | `strf_strlen` | ltc_strings | `AbapStringFunction.StrlenToZero` ⁵ |

**Footnotes to section 2:**

1. Same range and same text as a mutation of a Stryker group (e.g. `AbapSubrc.SubrcEqualityNegation` = `EqualityOperator.EqualityNegation`, `AbapLoopBoundary.WhereRemoval` = `ConditionalExpression.LoopWhereConditionToTrue`). Only one mutant results from it, and it belongs to the Stryker group. The ABAP group takes it over when the Stryker group is excluded, and at places the Stryker group does not hit (`IF a = 1 AND sy-subrc = 0` and so on).
2. "Change the `ELSE` value" is already covered for literals by `AbapNumericLiteral` and `StringLiteral`. `ElseValueRemoval` removes the `ELSE` branch; the result is then the initial value.
3. `VALUE #( itab[ … ] OPTIONAL )` is replaced by `itab[ … ]`: a missing line then raises `CX_SY_ITAB_LINE_NOT_FOUND`.
4. `COMMIT WORK`/`ROLLBACK WORK` in `do_commit`/`do_rollback` is mutated. The method body consists only of this statement, so the mutant appears as `BlockStatement.MethodBodyRemoval` (NoCoverage, see below). The call in `tx_commit`/`tx_rollback` is removed by `BlockStatement.MethodBodyRemoval`.
5. Not where another mutant already does the same: compared with the literal `0` (`lines( itab ) > 0` would become the constant `0 > 0`), and `itab[ lines( itab ) ]` (row 143).

## 3. Removed statements, Open SQL conditions and chained statements

The methods of this section are in a class of their own, `ZCL_STATEMENT_TARGETS` in `fixtures/statement-targets`; the test
methods have the same names again. `packages/cli/e2e/statement-targets.e2e.test.ts` checks that each mutation is killed by
the test of its method.

| # | Category | Mutation (original → mutated) | Origin | Method | Test class | Operator |
|---|---|---|---|---|---|---|
| 188 | Method call | Remove `obj->method( … ).` (a call statement whose result nobody uses) | ABAP | `call_functional` | ltc_statement_targets | `AbapCall.MethodCallRemoval` |
| 189 | Method call | Remove `CALL METHOD …` | ABAP | `call_method` | ltc_statement_targets | `AbapCall.MethodCallRemoval` |
| 190 | Method call | Remove a call with `IMPORTING … = DATA(x)`; `x` stays declared | ABAP | `call_inline` | ltc_statement_targets | `AbapCall.MethodCallRemoval` |
| 191 | Call | Remove `CALL FUNCTION …` | ABAP | – | – | `AbapCall.FunctionCallRemoval` ᵘ |
| 192 | Call | Remove `PERFORM …` | ABAP | – | – | `AbapCall.PerformRemoval` ᵘ |
| 193 | Call | Remove `RAISE EVENT …` | ABAP | – | – | `AbapCall.RaiseEventRemoval` ᵘ |
| 194 | Reset | Remove `CLEAR x` | ABAP | `clear_variable` | ltc_statement_targets | `AbapClear.ClearRemoval` |
| 195 | Reset | Remove `REFRESH itab` | ABAP | `refresh_table` | ltc_statement_targets | `AbapClear.RefreshRemoval` |
| 196 | Reset | Remove `FREE itab` | ABAP | `free_table` | ltc_statement_targets | `AbapClear.FreeRemoval` |
| 197 | Assignment | Remove `MOVE-CORRESPONDING a TO b` | ABAP | `move_corresponding` | ltc_statement_targets | `AbapAssignment.MoveCorrespondingRemoval` |
| 198 | Assignment | Remove `x = y` | ABAP | `assignment` | ltc_statement_targets | `AbapAssignment.AssignmentRemoval` |
| 199 | Tables: sorting | `SORT itab BY a` → `SORT itab BY a DESCENDING` (no direction given) | ABAP | `sort_default` | ltc_statement_targets | `AbapItabSort.DefaultToDescending` |
| 200 | Tables: changing | Remove `COLLECT x INTO itab` | ABAP | – | – | `AbapItabModify.CollectRemoval` ᵘ |
| 201 | Constructor | Remove `EXCEPT …` from `CORRESPONDING #( )`/`FILTER #( )` | ABAP | – | – | `AbapConstructor.ExceptRemoval` ᵘ |
| 202 | String | Remove `CONDENSE x` | ABAP | `condense_statement` | ltc_statement_targets | `AbapStringFunction.CondenseStatementRemoval` |
| 203 | String | `CONDENSE x NO-GAPS` → `CONDENSE x` | ABAP | `condense_no_gaps` | ltc_statement_targets | `AbapStringFunction.NoGapsRemoval` |
| 204 | Arithmetic | `abs( x )` → `x` | ABAP | `abs_value` | ltc_statement_targets | `AbapRounding.AbsRemoval` |
| 205 | Bit operator | `BIT-AND` → `BIT-OR` | ABAP | `bit_and` | ltc_statement_targets | `AbapIntegerArithmetic.BitAndToBitOr` |
| 206 | Bit operator | `BIT-OR` → `BIT-AND` | ABAP | `bit_or` | ltc_statement_targets | `AbapIntegerArithmetic.BitOrToBitAnd` |
| 207 | Bit operator | `BIT-XOR` → `BIT-AND` | ABAP | `bit_xor` | ltc_statement_targets | `AbapIntegerArithmetic.BitXorToBitAnd` |
| 208 | Reference | `IS INSTANCE OF` ↔ `IS NOT INSTANCE OF` | ABAP | `instance_of` | ltc_statement_targets | `AbapReferenceCheck.IsInstanceOfNegation`, `AbapReferenceCheck.IsNotInstanceOfNegation` ᵘ |
| 209 | Chained statement | `CLEAR: a, b.` → remove one part each | ABAP | `chain_clear` | ltc_statement_targets | `AbapClear.ClearRemoval` |
| 210 | Chained statement | Literals in the parts of a chain, one mutant each | ABAP | `chain_values` | ltc_statement_targets | `AbapNumericLiteral` (every group works in chains) |
| 211 | Open SQL: writing | Remove `INSERT` on the database | ABAP | `sql_insert` | ltc_statement_targets | `AbapSqlWrite.InsertRemoval` |
| 212 | Open SQL: writing | Remove `UPDATE` on the database; `WHERE` as in `SELECT` | ABAP | `sql_update` | ltc_statement_targets | `AbapSqlWrite.UpdateRemoval` ¹, `AbapSqlWhere.EqualityNegation` |
| 213 | Open SQL: writing | Remove `MODIFY` on the database | ABAP | `sql_modify` | ltc_statement_targets | `AbapSqlWrite.ModifyRemoval` |
| 214 | Open SQL: writing | Remove `DELETE` on the database; `WHERE` as in `SELECT` | ABAP | `sql_delete` | ltc_statement_targets | `AbapSqlWrite.DeleteRemoval` ¹, `AbapSqlWhere.EqualityNegation` |
| 215 | Open SQL: condition | `BETWEEN` ↔ `NOT BETWEEN` | ABAP | `sql_between` | ltc_statement_targets | `AbapSqlWhere.BetweenNegation`, `AbapSqlWhere.NotBetweenNegation` ᵘ |
| 216 | Open SQL: condition | `IN` ↔ `NOT IN` | ABAP | `sql_in` | ltc_statement_targets | `AbapSqlWhere.InNegation`, `AbapSqlWhere.NotInNegation` ᵘ |
| 217 | Open SQL: condition | `LIKE` ↔ `NOT LIKE` | ABAP | `sql_like` | ltc_statement_targets | `AbapSqlWhere.LikeNegation`, `AbapSqlWhere.NotLikeNegation` ᵘ |
| 218 | Open SQL: condition | `IS [NOT] NULL`, `IS [NOT] INITIAL`: remove or add `NOT` | ABAP | – | – | `AbapSqlWhere.IsNullNegation`, `AbapSqlWhere.NotIsNullNegation`, `AbapSqlWhere.IsInitialNegation`, `AbapSqlWhere.NotIsInitialNegation` ᵘ |
| 219 | Open SQL: condition | Comparisons in `HAVING` | ABAP | `sql_having` | ltc_statement_targets | `AbapSqlWhere.GreaterThanBoundary`, `AbapSqlWhere.GreaterThanNegation` |
| 220 | Open SQL: condition | Comparisons in the `ON` of a join | ABAP | `sql_join_on` | ltc_statement_targets | `AbapSqlWhere.EqualityNegation` |
| 221 | Open SQL: result | `ORDER BY a` → `ORDER BY a DESCENDING` (no direction given) | ABAP | `sql_order_default` | ltc_statement_targets | `AbapSqlResult.DefaultToDescending` |
| 222 | RAP (EML) | Remove `MODIFY ENTITIES …` | ABAP | – | – | `AbapSideEffect.ModifyEntitiesRemoval` ᵘ |
| 223 | RAP (EML) | Remove `COMMIT ENTITIES …` | ABAP | – | – | `AbapSideEffect.CommitEntitiesRemoval` ᵘ |

**Footnotes to section 3:**

- ᵘ Checked by unit tests of the engine only (`packages/engine/test/mutators/statement-groups.test.ts`), not in a run.
- ¹ As the only statement of the method, the removal appears as `BlockStatement.MethodBodyRemoval` (see note 1 of section 2).

## Notes for the mutation run

- ⚠️ **Endless loops:** #20 (empty the `WHILE` body) and #31 (`WHILE true`) create an endless loop. The mutation run therefore needs a time limit; a timeout counts as a "killed" mutant.
- ⓔ **Equivalent mutants:** removing `BINARY SEARCH` (#141) changes only the run time, not the result. `SELECT SINGLE` → `SELECT … UP TO 1 ROWS … ENDSELECT` (#170) returns the same row. No test can kill these mutants; both are off by default.
- **COMMIT/ROLLBACK:** `COMMIT WORK` and `ROLLBACK WORK` sit in the protected methods `do_commit` and `do_rollback`. The test double `ltd_mutation_targets` redefines them and counts the calls. The call in `tx_commit` or `tx_rollback` is mutated.
- **Open SQL:** the tests use `cl_osql_test_environment` with their own test data for SCARR, SPFLI and SFLIGHT. Contents in the system do not matter.
- **AUTHORITY-CHECK:** only the deterministic negative case is tested (non-existent user). The positive case depends on the roles of the test user.
- **Multiple assignment:** some methods cover several mutators (e.g. `cond_loop_where` for #34 and #129, `case_when` for #21 and #134). This is intended, because it is the same syntax position.
