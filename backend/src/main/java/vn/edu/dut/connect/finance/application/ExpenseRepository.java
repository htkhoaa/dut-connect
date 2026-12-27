package vn.edu.dut.connect.finance.application;

import java.math.BigDecimal;
import java.util.*;
import vn.edu.dut.connect.finance.domain.*;
import vn.edu.dut.connect.identity.application.Pagination;
import vn.edu.dut.connect.shared.application.BinaryMedia;
import vn.edu.dut.connect.shared.application.PageResult;

public interface ExpenseRepository {
    Optional<Expense> find(UUID id);

    default Optional<Expense> findById(UUID id) {
        return find(id);
    }

    Expense save(Expense expense);
    PageResult<Expense> list(UUID campaign, ExpenseStatus status, Pagination page);
    BigDecimal approvedAmount(UUID campaign);
    Set<UUID> idsWithReceipt(Set<UUID> expenseIds);
    Optional<BinaryMedia> findReceipt(UUID expenseId);
    void saveReceipt(UUID expenseId, byte[] data, String contentType);
    void clearReceipt(UUID expenseId);
}
