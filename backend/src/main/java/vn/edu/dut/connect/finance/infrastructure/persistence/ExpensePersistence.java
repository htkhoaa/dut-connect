package vn.edu.dut.connect.finance.infrastructure.persistence;

import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.dut.connect.finance.application.ExpenseRepository;
import vn.edu.dut.connect.finance.domain.*;
import vn.edu.dut.connect.identity.application.Pagination;
import vn.edu.dut.connect.shared.application.BinaryMedia;
import vn.edu.dut.connect.shared.application.PageResult;

@Repository
public class ExpensePersistence implements ExpenseRepository {

    private final JpaExpenseRepository expenses;
    private final JdbcClient jdbc;

    public ExpensePersistence(JpaExpenseRepository expenses, JdbcClient jdbc) {
        this.expenses = expenses;
        this.jdbc = jdbc;
    }

    public Optional<Expense> find(UUID id) {
        return expenses.findById(id);
    }

    public Expense save(Expense e) {
        return expenses.saveAndFlush(e);
    }

    public PageResult<Expense> list(UUID campaign, ExpenseStatus status, Pagination p) {
        String where =
            " where 1=1" +
            (campaign == null ? "" : " and campaign_id=:campaign") +
            (status == null ? "" : " and status=:status");
        var params = new HashMap<String, Object>();
        if (campaign != null) params.put("campaign", campaign);
        if (status != null) params.put("status", status.name());
        long total = jdbc
            .sql("select count(*) from dut_connect.campaign_expenses" + where)
            .params(params)
            .query(Long.class)
            .single();
        params.put("size", p.size());
        params.put("offset", (long) p.page() * p.size());
        var ids = jdbc
            .sql(
                "select id from dut_connect.campaign_expenses" +
                    where +
                    " order by created_at desc,id limit :size offset :offset"
            )
            .params(params)
            .query(UUID.class)
            .list();
        var found = expenses
            .findAllById(ids)
            .stream()
            .collect(java.util.stream.Collectors.toMap(Expense::id, e -> e));
        int pages = (int) Math.min(Integer.MAX_VALUE, (total + p.size() - 1) / p.size());
        return new PageResult<>(
            ids.stream().map(found::get).toList(),
            p.page(),
            p.size(),
            total,
            pages,
            p.page() + 1L < pages,
            p.page() > 0
        );
    }

    public BigDecimal approvedAmount(UUID campaign) {
        return jdbc
            .sql(
                "select coalesce(sum(amount),0) from dut_connect.campaign_expenses where campaign_id=:campaign and status='APPROVED'"
            )
            .param("campaign", campaign)
            .query(BigDecimal.class)
            .single();
    }

    public Set<UUID> idsWithReceipt(Set<UUID> expenseIds) {
        if (expenseIds == null || expenseIds.isEmpty()) return Set.of();
        return new HashSet<>(
            jdbc
                .sql(
                    """
                    select id from dut_connect.campaign_expenses
                    where id in (:ids) and receipt_data is not null and octet_length(receipt_data) > 0
                    """
                )
                .param("ids", expenseIds)
                .query(UUID.class)
                .list()
        );
    }

    public Optional<BinaryMedia> findReceipt(UUID expenseId) {
        return jdbc
            .sql(
                "select receipt_data, receipt_content_type from dut_connect.campaign_expenses where id=:id"
            )
            .param("id", expenseId)
            .query((rs, row) -> new BinaryMedia(rs.getBytes(1), rs.getString(2)))
            .optional()
            .filter(media -> !media.isEmpty());
    }

    public void saveReceipt(UUID expenseId, byte[] data, String contentType) {
        jdbc.sql(
            "update dut_connect.campaign_expenses set receipt_data=:data, receipt_content_type=:ct where id=:id"
        )
            .param("data", data)
            .param("ct", contentType)
            .param("id", expenseId)
            .update();
    }

    public void clearReceipt(UUID expenseId) {
        jdbc.sql(
            "update dut_connect.campaign_expenses set receipt_data=null, receipt_content_type=null where id=:id"
        )
            .param("id", expenseId)
            .update();
    }
}
